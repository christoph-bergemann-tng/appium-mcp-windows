/**
 * Tool to get page source and generate locators for Windows applications.
 */
import { z } from 'zod';
import { generateAllElementLocators } from '../../locators/generate-all-locators.js';
import {
  createUIResource,
  createLocatorGeneratorUI,
  addUIResourceToResponse,
} from '../../ui/mcp-ui-utils.js';
import { getPageSource } from '../../command.js';
import {
  resolveDriver,
  textResult,
  errorResult,
  toolErrorMessage,
} from '../tool-response.js';

export default function generateLocators(server: any): void {
  server.addTool({
    name: 'generate_locators',
    description: `Generate locators for all interactable elements on the current Windows application screen. [PRIORITY 3: Use this for debugging/inspection or when you need comprehensive element info with locator suggestions]`,
    parameters: z.object({
      sessionId: z
        .string()
        .optional()
        .describe('Session ID to target. If omitted, uses the active session.'),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    execute: async (
      args: { sessionId?: string },
      { log }: any
    ): Promise<any> => {
      log.info('Getting page source');
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      try {
        const pageSource = await getPageSource(driver);
        if (!pageSource) {
          return errorResult('Page source is empty or null.');
        }

        // For Windows, the automation name is 'windows'
        const driverName =
          driver.capabilities?.['appium:automationName']?.toLowerCase() ??
          'windows';

        const interactableElements = generateAllElementLocators(
          pageSource,
          true,
          driverName,
          { fetchableOnly: true }
        );

        const textResponse = textResult(
          JSON.stringify({
            interactableElements,
            message: 'Page source retrieved successfully',
            instruction: `These are the locators for the current Windows application screen. Use this to generate code for the current page.
                     Using the template provided by generate://code-with-locators resource.`,
          })
        );

        const uiResource = createUIResource(
          `ui://appium-mcp/locator-generator/${Date.now()}`,
          createLocatorGeneratorUI(interactableElements)
        );

        return addUIResourceToResponse(textResponse, uiResource);
      } catch (err: unknown) {
        log.error('Error getting page source:', err);
        return errorResult(
          `Failed to get page source: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
