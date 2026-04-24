/**
 * Tool to select/verify device for Windows automation.
 *
 * Windows desktop automation does not require device discovery like mobile
 * platforms. This tool is kept for API compatibility but simply confirms
 * the Windows platform is ready for session creation.
 */
import { z } from 'zod';
import log from '../../logger.js';
import { textResult } from '../tool-response.js';

// Store selected device globally (kept for compatibility)
let selectedDeviceUdid: string | null = null;
let selectedDeviceType: string | null = null;
let selectedDeviceInfo: any = null;

export function getSelectedDevice(): string | null {
  return selectedDeviceUdid;
}

export function getSelectedDeviceType(): string | null {
  return selectedDeviceType;
}

export function getSelectedDeviceInfo(): any {
  return selectedDeviceInfo;
}

export function clearSelectedDevice(): void {
  selectedDeviceUdid = null;
  selectedDeviceType = null;
  selectedDeviceInfo = null;
}

export default function selectDevice(server: any): void {
  server.addTool({
    name: 'select_device',
    description: `For Windows automation, device selection is not required.
      Simply proceed to create a session using appium_session_management with:
      - platform='windows'
      - remoteServerUrl pointing to your Appium server (e.g. http://localhost:4723)
      - capabilities with appium:app set to the application path or UWP app ID

      This tool is available for compatibility but is not needed for Windows automation.`,
    parameters: z.object({
      platform: z
        .enum(['windows'])
        .describe('The platform (only "windows" is supported)'),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    execute: async (args: any, _context: any): Promise<any> => {
      try {
        log.info(
          'Windows platform selected. No device discovery needed for Windows desktop automation.'
        );
        return textResult(
          JSON.stringify(
            {
              message:
                'Windows platform ready. No device selection is needed for desktop automation.',
              instructions:
                'Create a session using appium_session_management with platform="windows" and remoteServerUrl.',
              platform: 'windows',
              example: {
                action: 'create',
                platform: 'windows',
                remoteServerUrl: 'http://localhost:4723',
                capabilities: {
                  'appium:app': 'C:\\Windows\\System32\\notepad.exe',
                },
              },
            },
            null,
            2
          )
        );
      } catch (error: any) {
        log.error('Error:', error);
        throw new Error(`Failed: ${error.message}`);
      }
    },
  });
}
