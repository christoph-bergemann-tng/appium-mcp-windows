import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import { execute } from '../../command.js';
import {
  resolveDriver,
  textResult,
  errorResult,
  toolErrorMessage,
} from '../tool-response.js';

const remotePathDescription =
  'Path to the file on the Windows system. ' +
  'Use absolute paths (e.g. C:\\Users\\user\\Documents\\file.txt). ' +
  'Environment variables like %USERPROFILE%, %APPDATA%, %TEMP% may be expanded by the driver. ' +
  'Note: File operations require the "modify_fs" insecure feature to be enabled on the Appium server.';

export default function fileTransfer(server: FastMCP): void {
  const schema = z.object({
    action: z
      .enum(['delete_file', 'delete_folder'])
      .describe(
        'delete_file: Delete a file from the Windows filesystem. ' +
          'delete_folder: Delete a folder from the Windows filesystem. ' +
          'Note: These operations require the Appium server to have "modify_fs" in its insecure features list.'
      ),
    remotePath: z.string().min(1).describe(remotePathDescription),
    sessionId: z
      .string()
      .optional()
      .describe('Session ID to target. If omitted, uses the active session.'),
  });

  server.addTool({
    name: 'appium_file',
    description:
      'Manage files on the Windows filesystem via the Appium Windows driver. ' +
      'Supports deleting files and folders. Requires "modify_fs" insecure feature on the server.',
    parameters: schema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (
      args: z.infer<typeof schema>,
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      try {
        if (args.action === 'delete_file') {
          await execute(driver, 'windows: deleteFile', {
            remotePath: args.remotePath,
          });
          return textResult(`Successfully deleted file: ${args.remotePath}`);
        }

        if (args.action === 'delete_folder') {
          await execute(driver, 'windows: deleteFolder', {
            remotePath: args.remotePath,
          });
          return textResult(`Successfully deleted folder: ${args.remotePath}`);
        }

        return errorResult(`Unknown action: ${args.action}`);
      } catch (err: unknown) {
        return errorResult(
          `Failed file action ${args.action}. err: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
