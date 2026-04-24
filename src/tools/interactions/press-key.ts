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
 * Windows Virtual Key Code map for common keys.
 * See: https://learn.microsoft.com/en-us/windows/win32/inputdev/virtual-key-codes
 */
const WINDOWS_KEY_MAP: Record<string, number> = {
  ENTER: 0x0d,
  TAB: 0x09,
  ESCAPE: 0x1b,
  BACKSPACE: 0x08,
  DELETE: 0x2e,
  SPACE: 0x20,
  UP: 0x26,
  DOWN: 0x28,
  LEFT: 0x25,
  RIGHT: 0x27,
  HOME: 0x24,
  END: 0x23,
  PAGE_UP: 0x21,
  PAGE_DOWN: 0x22,
  F1: 0x70,
  F2: 0x71,
  F3: 0x72,
  F4: 0x73,
  F5: 0x74,
  F6: 0x75,
  F7: 0x76,
  F8: 0x77,
  F9: 0x78,
  F10: 0x79,
  F11: 0x7a,
  F12: 0x7b,
  INSERT: 0x2d,
  PRINT_SCREEN: 0x2c,
  SCROLL_LOCK: 0x91,
  PAUSE: 0x13,
  CAPS_LOCK: 0x14,
  NUM_LOCK: 0x90,
  WIN: 0x5b,
  APPS: 0x5d, // Context menu key
  ALT: 0x12,
  CTRL: 0x11,
  SHIFT: 0x10,
};

const WINDOWS_KEYS_DESCRIPTION = Object.keys(WINDOWS_KEY_MAP).join(', ');

export default function pressKey(server: FastMCP): void {
  const pressKeySchema = z
    .object({
      sessionId: z
        .string()
        .optional()
        .describe('Session ID to target. If omitted, uses the active session.'),
      key: z
        .enum(Object.keys(WINDOWS_KEY_MAP) as [string, ...string[]])
        .optional()
        .describe(
          `Logical key to press. Available keys: ${WINDOWS_KEYS_DESCRIPTION}.`
        ),
      virtualKeyCode: z
        .number()
        .int()
        .optional()
        .describe(
          'Windows virtual key code (hex integer). See https://learn.microsoft.com/en-us/windows/win32/inputdev/virtual-key-codes. Takes precedence over key.'
        ),
      text: z
        .string()
        .optional()
        .describe(
          'Text to type using the windows: keys command. Use this for typing text strings.'
        ),
      modifiers: z
        .array(z.enum(['Shift', 'Ctrl', 'Alt', 'Win']))
        .optional()
        .describe(
          'Modifier keys to hold while pressing the key. Example: ["Ctrl", "Shift"] for Ctrl+Shift+key.'
        ),
    })
    .refine(
      (value) =>
        value.key !== undefined ||
        value.virtualKeyCode !== undefined ||
        value.text !== undefined,
      {
        message: 'Either key, virtualKeyCode, or text must be provided',
        path: ['key'],
      }
    );

  server.addTool({
    name: 'appium_press_key',
    description:
      'Press keyboard keys on Windows. Supports named keys (ENTER, TAB, F1-F12, arrows, etc.), ' +
      'virtual key codes, text input, and modifier key combinations (Ctrl+C, Alt+F4, etc.). ' +
      'Uses the Windows driver\'s "windows: keys" command.',
    parameters: pressKeySchema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (
      args: z.infer<typeof pressKeySchema>,
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      const { key, virtualKeyCode, text, modifiers } = args;

      try {
        const actions: any[] = [];

        // Press modifier keys down
        if (modifiers && modifiers.length > 0) {
          for (const mod of modifiers) {
            const modCode = WINDOWS_KEY_MAP[mod.toUpperCase()];
            if (modCode) {
              actions.push({ virtualKeyCode: modCode, down: true });
            }
          }
        }

        // Handle the main key action
        if (text) {
          actions.push({ text });
        } else {
          const resolvedKeyCode =
            virtualKeyCode ?? (key && WINDOWS_KEY_MAP[key]) ?? undefined;

          if (resolvedKeyCode == null) {
            throw new Error(
              `Provide either key (one of: ${WINDOWS_KEYS_DESCRIPTION}), virtualKeyCode, or text.`
            );
          }

          actions.push({ virtualKeyCode: resolvedKeyCode });
        }

        // Release modifier keys
        if (modifiers && modifiers.length > 0) {
          for (const mod of [...modifiers].reverse()) {
            const modCode = WINDOWS_KEY_MAP[mod.toUpperCase()];
            if (modCode) {
              actions.push({ virtualKeyCode: modCode, down: false });
            }
          }
        }

        await execute(driver, 'windows: keys', { actions });

        const keyDesc = text
          ? `text "${text}"`
          : key
            ? `"${key}"`
            : `keyCode 0x${virtualKeyCode!.toString(16)}`;
        const modDesc =
          modifiers && modifiers.length > 0
            ? ` with modifiers [${modifiers.join('+')}]`
            : '';

        return textResult(
          `Successfully pressed ${keyDesc}${modDesc} on Windows.`
        );
      } catch (err: unknown) {
        return errorResult(
          `Failed to press key. err: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
