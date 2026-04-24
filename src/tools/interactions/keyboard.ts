import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import { execute } from '../../command.js';
import {
  resolveDriver,
  textResult,
  errorResult,
  toolErrorMessage,
} from '../tool-response.js';

/**
 * Keyboard tools for Windows automation.
 *
 * For Windows, the soft keyboard concepts (hide/show) don't apply the same way.
 * The Windows driver provides "windows: keys" for keyboard input.
 * These tools are kept for compatibility and use the W3C keyboard actions API.
 */
export default function keyboard(server: FastMCP): void {
  server.addTool({
    name: 'appium_type_text',
    description:
      'Type text using the Windows keyboard. Uses the Windows driver\'s "windows: keys" command. ' +
      'This types the text as if using a physical keyboard.',
    parameters: z.object({
      text: z.string().describe('The text to type using the keyboard.'),
      sessionId: z
        .string()
        .optional()
        .describe('Session ID to target. If omitted, uses the active session.'),
    }),
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (
      args: { text: string; sessionId?: string },
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      try {
        await execute(driver, 'windows: keys', {
          actions: [{ text: args.text }],
        });
        return textResult(`Successfully typed: "${args.text}"`);
      } catch (err: unknown) {
        return errorResult(
          `Failed to type text. Error: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
