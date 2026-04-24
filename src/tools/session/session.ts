import type { FastMCP } from 'fastmcp';
import { z } from 'zod';
import { createSessionAction } from './create-session.js';
import { deleteSessionAction } from './delete-session.js';
import { listSessionsAction } from './list-sessions.js';
import { selectSessionAction } from './select-session.js';
import { errorResult, toolErrorMessage } from '../tool-response.js';

const SESSION_ACTIONS = ['create', 'delete', 'list', 'select'] as const;

const CREATE_SESSION_DESCRIPTION = `Create a new Appium session for Windows native application automation.
      WORKFLOW:
      - A remote Appium server with the Windows driver must be running (e.g. "appium --driver windows")
      - Call action=create with platform='windows' and remoteServerUrl pointing to the Appium server
      - Provide appium:app capability with the path to the executable or UWP app ID
      - Alternatively, provide appium:appTopLevelWindow with a hex window handle to attach to an existing app
      - Example: platform='windows', remoteServerUrl='http://localhost:4723', capabilities={ "appium:app": "C:\\\\Windows\\\\System32\\\\notepad.exe" }
      - For non-Windows drivers, use platform='general' with appropriate capabilities`;

const schema = z.object({
  action: z
    .enum(SESSION_ACTIONS)
    .describe(
      'Action to perform. ' +
        `create: ${CREATE_SESSION_DESCRIPTION}` +
        'delete: Delete a session and clean up resources. If sessionId is omitted, deletes the active session.' +
        'list: List all active Appium sessions managed by this MCP server, including active flag and current context.' +
        'select: Set an existing Appium session as the active session for subsequent tool calls (requires sessionId).'
    ),
  platform: z
    .enum(['windows', 'general'])
    .optional()
    .describe(
      'Required for create. ' +
        'Use "windows" for Windows native app automation (UWP, WinForms, WPF, Win32). ' +
        'Use "general" for other drivers with custom capabilities.'
    ),
  capabilities: z
    .record(z.string(), z.any())
    .optional()
    .describe(
      'Optional W3C capabilities for create. For Windows: appium:app (executable path or UWP app ID) ' +
        'or appium:appTopLevelWindow (hex window handle). ' +
        'Other useful caps: appium:appArguments, appium:appWorkingDir, appium:createSessionTimeout.'
    ),
  remoteServerUrl: z
    .string()
    .optional()
    .describe(
      'Remote Appium server URL for create (e.g. http://localhost:4723). ' +
        'Required for Windows sessions. The Appium server must have the Windows driver installed.'
    ),
  sessionId: z
    .string()
    .optional()
    .describe(
      'For delete: session to remove (defaults to active). For select: session to activate. Required for select.'
    ),
});

export default function session(server: FastMCP): void {
  server.addTool({
    name: 'appium_session_management',
    description:
      'Manage Appium sessions for Windows automation. Use action=create to start a session with a Windows app, delete to stop one, list to see all active sessions, or select to switch the active session.',
    parameters: schema,
    annotations: {
      destructiveHint: true,
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (args: z.infer<typeof schema>): Promise<any> => {
      try {
        if (args.action === 'create') {
          if (!args.platform) {
            return errorResult('platform is required for create action');
          }
          return createSessionAction({
            platform: args.platform,
            capabilities: args.capabilities,
            remoteServerUrl: args.remoteServerUrl,
          });
        }

        if (args.action === 'delete') {
          return deleteSessionAction(args.sessionId);
        }

        if (args.action === 'list') {
          return listSessionsAction();
        }

        if (args.action === 'select') {
          if (!args.sessionId) {
            return errorResult('sessionId is required for select action');
          }
          return selectSessionAction(args.sessionId);
        }

        return errorResult(`Unknown action: ${args.action}`);
      } catch (err: unknown) {
        return errorResult(
          `Session action '${args.action}' failed: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
