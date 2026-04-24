import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import type { DriverInstance } from '../../session-store.js';
import {
  resolveDriver,
  textResult,
  errorResult,
  toolErrorMessage,
} from '../tool-response.js';

/**
 * Handle Windows alerts/dialogs using W3C WebDriver alert API.
 * WinAppDriver supports the standard W3C alert commands.
 */
async function handleWindowsAlert(
  driver: DriverInstance,
  action: string,
  buttonLabel?: string
): Promise<void> {
  if (action === 'accept') {
    await driver.acceptAlert();
  } else if (action === 'dismiss') {
    await driver.dismissAlert();
  }
}

export default function alert(server: FastMCP): void {
  const appiumAlertSchema = z.object({
    action: z
      .enum(['accept', 'dismiss', 'get_text'])
      .describe('Action to perform on dialog: accept, dismiss, or get_text'),
    sessionId: z
      .string()
      .optional()
      .describe('Session ID to target. If omitted, uses the active session.'),
  });

  server.addTool({
    name: 'appium_alert',
    description:
      'Handle Windows system dialogs and alerts. action=accept to click OK/Yes, action=dismiss to click Cancel/No, action=get_text to read the dialog text.',
    parameters: appiumAlertSchema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (
      args: z.infer<typeof appiumAlertSchema>,
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      try {
        if (args.action === 'get_text') {
          const text = await driver.getAlertText();
          return textResult(
            text ? `Alert text: "${text}"` : 'Alert is present but has no text.'
          );
        }

        await handleWindowsAlert(driver, args.action);

        return textResult(`Successfully ${args.action}ed alert/dialog.`);
      } catch (err: unknown) {
        return errorResult(
          `Failed alert action (action=${args.action}). err: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
