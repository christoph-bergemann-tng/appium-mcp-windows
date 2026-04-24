import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import type { DriverInstance } from '../../session-store.js';
import { execute } from '../../command.js';
import {
  resolveDriver,
  textResult,
  errorResult,
  toolErrorMessage,
} from '../tool-response.js';

const deviceControlSchema = z.object({
  action: z
    .enum(['launch_app', 'close_app'])
    .describe(
      'Action to perform. ' +
        'launch_app: (Re)launch the app under test using windows: launchApp. ' +
        'close_app: Close the active window of the app under test using windows: closeApp.'
    ),
  sessionId: z
    .string()
    .optional()
    .describe('Session ID to target. If omitted, uses the active session.'),
});

async function handleLaunchApp(driver: DriverInstance): Promise<ContentResult> {
  await execute(driver, 'windows: launchApp', {});
  return textResult('Application launched successfully.');
}

async function handleCloseApp(driver: DriverInstance): Promise<ContentResult> {
  await execute(driver, 'windows: closeApp', {});
  return textResult('Application window closed successfully.');
}

export default function deviceControl(server: FastMCP): void {
  server.addTool({
    name: 'appium_app_control',
    description:
      'Control the Windows application under test: launch_app to (re)launch it, or close_app to close the active window.',
    parameters: deviceControlSchema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (
      args: z.infer<typeof deviceControlSchema>,
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      try {
        switch (args.action) {
          case 'launch_app':
            return await handleLaunchApp(driver);
          case 'close_app':
            return await handleCloseApp(driver);
        }
      } catch (err: unknown) {
        return errorResult(
          `Failed app control action ${args.action}. err: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
