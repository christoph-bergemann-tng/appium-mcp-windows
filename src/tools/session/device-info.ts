import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import {
  resolveDriver,
  textResult,
  errorResult,
  toolErrorMessage,
} from '../tool-response.js';

export default function deviceInfo(server: FastMCP): void {
  const schema = z.object({
    action: z
      .enum(['info', 'windows'])
      .describe(
        'Action to perform: "info" returns available session information, ' +
          '"windows" lists all window handles available in the current session.'
      ),
    sessionId: z
      .string()
      .optional()
      .describe('Session ID to target. If omitted, uses the active session.'),
  });

  server.addTool({
    name: 'appium_device_info',
    description:
      'Get information about the current session or list available windows. ' +
      'Use action=info to get session details, action=windows to list window handles.',
    parameters: schema,
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    execute: async (args: z.infer<typeof schema>): Promise<ContentResult> => {
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      if (args.action === 'info') {
        try {
          // Return session capabilities and status
          const capabilities = await driver.getSession();
          return textResult(JSON.stringify(capabilities, null, 2));
        } catch (err: unknown) {
          return errorResult(
            `Failed to get session info: ${toolErrorMessage(err)}`
          );
        }
      }

      if (args.action === 'windows') {
        try {
          const handles = await driver.getWindowHandles();
          const current = await driver.getWindowHandle();
          return textResult(
            JSON.stringify(
              {
                currentWindow: current,
                allWindows: handles,
                totalWindows: handles.length,
              },
              null,
              2
            )
          );
        } catch (err: unknown) {
          return errorResult(
            `Failed to list windows: ${toolErrorMessage(err)}`
          );
        }
      }

      return errorResult(`Unknown action: ${args.action}`);
    },
  });
}
