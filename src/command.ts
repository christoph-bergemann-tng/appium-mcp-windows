import type { Client } from 'webdriver';
import type { DriverInstance } from './session-store.js';
import type { StringRecord } from '@appium/types';

/**
 * Execute a driver command.
 *
 * In Windows-only mode all sessions are remote WebDriver Client instances.
 *
 * @param driver - The driver instance to execute the command on.
 * @param cmd - The command or script name (e.g. 'windows: click').
 * @param params - Parameters for the command.
 * @returns The result of the executed command.
 */
export async function execute(
  driver: DriverInstance,
  cmd: string,
  params: any
): Promise<any> {
  return await (driver as Client).executeScript(cmd, [params]);
}

/**
 * Read current Appium driver session settings.
 */
export async function getSessionDriverSettings(
  driver: DriverInstance
): Promise<StringRecord<unknown>> {
  return await (driver as Client).getSettings();
}

/**
 * Update Appium driver session settings.
 */
export async function updateSessionDriverSettings(
  driver: DriverInstance,
  settings: StringRecord<unknown>
): Promise<void> {
  await (driver as Client).updateSettings(settings);
}

/**
 * Activate an application by its identifier.
 * Note: On Windows this may not be directly supported by WinAppDriver.
 * Use windows: launchApp instead for Windows applications.
 */
export async function activateApp(
  driver: DriverInstance,
  appId: string
): Promise<void> {
  return await (driver as Client).activateApp(appId);
}

/**
 * Retrieve the current context (for hybrid apps).
 */
export async function getCurrentContext(
  driver: DriverInstance
): Promise<string> {
  return String(await (driver as Client).getAppiumContext());
}

/**
 * List available contexts for the current session.
 */
export async function getContexts(driver: DriverInstance): Promise<string[]> {
  const contexts = await (driver as Client).getAppiumContexts();
  return contexts.map((c) => (typeof c === 'string' ? c : String(c)));
}

/**
 * Switch the driver's context to the supplied context name.
 */
export async function setContext(
  driver: DriverInstance,
  name?: string
): Promise<void> {
  if (name == null || name === '') {
    throw new Error('Context name is required');
  }
  return await (driver as Client).switchAppiumContext(name);
}

/**
 * Build a W3C Actions API key sequence for the given text.
 * Each character is emitted as a keyDown+keyUp pair.
 */
export function buildW3cKeyActions(text: string): StringRecord<any> {
  const actions = text.split('').flatMap((char) => [
    { type: 'keyDown', value: char },
    { type: 'keyUp', value: char },
  ]);

  return {
    type: 'key',
    id: 'keyboard',
    actions,
  };
}

/**
 * Set the value of an element.
 */
export async function setValue(
  driver: DriverInstance,
  elementUUID: string,
  text: string,
  w3cActions = false
) {
  if (w3cActions) {
    return await performActions(driver, [buildW3cKeyActions(text)]);
  }
  return await (driver as Client).elementSendKeys(elementUUID, text);
}

/**
 * Click an element identified by UUID.
 */
export async function elementClick(
  driver: DriverInstance,
  elementUUID: string
): Promise<void> {
  return await (driver as Client).elementClick(elementUUID);
}

/**
 * Get the bounding rectangle for an element.
 */
export async function getElementRect(
  driver: DriverInstance,
  elementUUID: string
): Promise<import('@appium/types').Rect> {
  return await (driver as Client).getElementRect(elementUUID);
}

/**
 * Get the window rectangle for the current session.
 */
export async function getWindowRect(
  driver: DriverInstance
): Promise<import('@appium/types').Rect> {
  return await (driver as Client).getWindowRect();
}

/**
 * Perform low-level input actions (W3C Actions API).
 */
export async function performActions(
  driver: DriverInstance,
  operation: StringRecord<any>[]
): Promise<void> {
  return await (driver as Client).performActions(operation);
}

/**
 * Retrieve the current page/source (XML for Windows native apps).
 */
export async function getPageSource(driver: DriverInstance): Promise<string> {
  return await (driver as Client).getPageSource();
}

/**
 * Capture a screenshot from the session.
 */
export async function getScreenshot(
  driver: DriverInstance,
  elementId?: string
): Promise<string> {
  if (elementId) {
    return await (driver as Client).takeElementScreenshot(elementId);
  }
  return await (driver as Client).takeScreenshot();
}

/**
 * Get the visible text from an element.
 */
export async function getElementText(
  driver: DriverInstance,
  elementUUID: string
): Promise<string> {
  return await (driver as Client).getElementText(elementUUID);
}

/**
 * Get the value of an element's attribute.
 */
export async function getElementAttribute(
  driver: DriverInstance,
  elementUUID: string,
  attribute: string
): Promise<string | null> {
  return await (driver as Client).getElementAttribute(elementUUID, attribute);
}

export async function getActiveElement(
  driver: DriverInstance
): Promise<import('@appium/types').Element> {
  const result = await (driver as Client).getActiveElement();
  return result as unknown as import('@appium/types').Element;
}

/**
 * Get the current window size.
 */
export async function getWindowSize(
  driver: DriverInstance
): Promise<{ width: number; height: number }> {
  const { width, height } = await (driver as Client).getWindowRect();
  return { width, height };
}

/**
 * Get the current clipboard content as plain text.
 * Uses the Windows driver's windows: getClipboard command.
 */
export async function getClipboard(driver: DriverInstance): Promise<string> {
  const result = await execute(driver, 'windows: getClipboard', {
    contentType: 'plaintext',
  });
  if (!result) {
    return '';
  }
  return Buffer.from(String(result), 'base64').toString('utf-8');
}

/**
 * Set the clipboard content to the provided plain text.
 * Uses the Windows driver's windows: setClipboard command.
 */
export async function setClipboard(
  driver: DriverInstance,
  content: string
): Promise<void> {
  const base64Content = Buffer.from(content, 'utf-8').toString('base64');
  await execute(driver, 'windows: setClipboard', {
    b64Content: base64Content,
    contentType: 'plaintext',
  });
}

/**
 * Start recording the screen using Windows driver's windows: startRecordingScreen.
 * Requires FFMPEG to be installed and in PATH on the Windows machine.
 */
export async function startRecordingScreen(
  driver: DriverInstance,
  options: Record<string, any> = {}
): Promise<string> {
  return await execute(driver, 'windows: startRecordingScreen', options);
}

/**
 * Stop an active screen recording.
 */
export async function stopRecordingScreen(
  driver: DriverInstance
): Promise<string> {
  return await execute(driver, 'windows: stopRecordingScreen', {});
}
