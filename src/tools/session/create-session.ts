import { access, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { URL } from 'node:url';
import { setSession, listSessions } from '../../session-store.js';
import log from '../../logger.js';
import {
  createUIResource,
  createSessionDashboardUI,
  addUIResourceToResponse,
} from '../../ui/mcp-ui-utils.js';
import { textResult, toolErrorMessage } from '../tool-response.js';
import WebDriver from 'webdriver';

// Define capabilities type
interface Capabilities {
  platformName: string;
  'appium:automationName': string;
  'appium:deviceName'?: string;
  [key: string]: any;
}

// Define capabilities config type
interface CapabilitiesConfig {
  windows: Record<string, any>;
  general: Record<string, any>;
}

/**
 * Load capabilities configuration from file if specified in environment
 */
async function loadCapabilitiesConfig(): Promise<CapabilitiesConfig> {
  const configPath = process.env.CAPABILITIES_CONFIG;
  if (!configPath) {
    return { windows: {}, general: {} };
  }

  try {
    await access(configPath, constants.F_OK);
    const configContent = await readFile(configPath, 'utf8');
    return JSON.parse(configContent);
  } catch (error: unknown) {
    log.warn(`Failed to parse capabilities config: ${toolErrorMessage(error)}`);
    return { windows: {}, general: {} };
  }
}

/**
 * Remove empty string values from capabilities object
 */
export function filterEmptyCapabilities(
  capabilities: Capabilities
): Capabilities {
  const filtered = { ...capabilities };
  Object.keys(filtered).forEach((key) => {
    if (filtered[key] === '') {
      delete filtered[key];
    }
  });
  return filtered;
}

/**
 * Build Windows capabilities by merging defaults, config, and custom capabilities.
 *
 * The Windows driver (appium-windows-driver) requires:
 * - platformName: 'windows'
 * - appium:automationName: 'windows'
 * - appium:app: path to executable or UWP app ID, or appium:appTopLevelWindow
 */
export function buildWindowsCapabilities(
  configCaps: Record<string, any>,
  customCaps: Record<string, any> | undefined
): Capabilities {
  const defaultCaps: Capabilities = {
    platformName: 'Windows',
    'appium:automationName': 'Windows',
  };

  const additionalCaps: Record<string, any> = {
    'appium:newCommandTimeout': 300,
  };

  const capabilities = {
    ...defaultCaps,
    ...additionalCaps,
    ...configCaps,
    ...customCaps,
  };

  return filterEmptyCapabilities(capabilities);
}

/**
 * Extract port number from a URL object, using protocol defaults (https/http) when not specified.
 */
export function getPortFromUrl(url: URL): number {
  return Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
}

/**
 * Validate the provided remote server URL.
 */
export function validateRemoteServerUrl(
  remoteServerUrl: string,
  regexRule?: string
): void {
  const regexPattern = regexRule ? new RegExp(regexRule) : /^https?:\/\/.+$/;
  if (!regexPattern.test(remoteServerUrl)) {
    throw new Error(`Invalid remoteServerUrl: ${remoteServerUrl}.`);
  }
}

/**
 * Create a new session with the Windows driver via a remote Appium server.
 *
 * Windows sessions always connect to a remote Appium server that has the
 * appium-windows-driver installed. The Appium server must be running on
 * the Windows machine where WinAppDriver is installed.
 */
export async function createSessionAction(args: {
  platform: 'windows' | 'general';
  capabilities?: Record<string, any>;
  remoteServerUrl?: string;
}): Promise<any> {
  try {
    const {
      platform,
      capabilities: customCapabilities,
      remoteServerUrl,
    } = args;

    if (!remoteServerUrl) {
      throw new Error(
        'remoteServerUrl is required for Windows sessions. ' +
          'Start an Appium server with the Windows driver installed ' +
          '(e.g. "appium --driver windows") and provide its URL ' +
          '(e.g. http://localhost:4723).'
      );
    }

    const configCapabilities = await loadCapabilitiesConfig();
    let finalCapabilities;
    if (platform === 'windows') {
      finalCapabilities = buildWindowsCapabilities(
        configCapabilities.windows,
        customCapabilities
      );
    } else {
      finalCapabilities = {
        ...configCapabilities.general,
        ...customCapabilities,
      };
    }

    log.info(
      `Creating new ${platform.toUpperCase()} session with capabilities:`,
      JSON.stringify(finalCapabilities, null, 2)
    );

    validateRemoteServerUrl(
      remoteServerUrl,
      process.env.REMOTE_SERVER_URL_ALLOW_REGEX
    );

    const remoteUrl = new URL(remoteServerUrl);
    const protocol = remoteUrl.protocol.replace(':', '');
    const port = getPortFromUrl(remoteUrl);
    const user = remoteUrl.username
      ? decodeURIComponent(remoteUrl.username)
      : undefined;
    const key = remoteUrl.password
      ? decodeURIComponent(remoteUrl.password)
      : undefined;
    log.info(
      `Sending capabilities to remote server: ${protocol}://${remoteUrl.hostname}:${port}${remoteUrl.pathname}`
    );
    const client = await WebDriver.newSession({
      protocol,
      hostname: remoteUrl.hostname,
      port,
      path: remoteUrl.pathname,
      ...(user && key ? { user, key } : {}),
      capabilities: finalCapabilities,
    });
    const sessionId = client.sessionId;
    setSession(client, client.sessionId, finalCapabilities);

    const sessionIdStr =
      typeof sessionId === 'string'
        ? sessionId
        : String(sessionId || 'Unknown');

    log.info(
      `${platform.toUpperCase()} session created successfully with ID: ${sessionIdStr}`
    );

    const totalSessions = listSessions().length;

    const textResponse = textResult(
      `${platform.toUpperCase()} session created successfully with ID: ${sessionIdStr}\nPlatform: ${finalCapabilities.platformName}\nAutomation: ${finalCapabilities['appium:automationName']}\nApp: ${finalCapabilities['appium:app'] ?? 'N/A'}\nActive sessions: ${totalSessions}`
    );

    const uiResource = createUIResource(
      `ui://appium-mcp/session-dashboard/${sessionIdStr}`,
      createSessionDashboardUI({
        sessionId: sessionIdStr,
        platform: finalCapabilities.platformName,
        automationName: finalCapabilities['appium:automationName'],
        deviceName: finalCapabilities['appium:deviceName'],
        platformVersion: finalCapabilities['appium:platformVersion'],
        udid: finalCapabilities['appium:udid'],
      })
    );

    return addUIResourceToResponse(textResponse, uiResource);
  } catch (error: any) {
    log.error('Error creating session:', error);
    throw new Error(`Failed to create session: ${error.message}`);
  }
}
