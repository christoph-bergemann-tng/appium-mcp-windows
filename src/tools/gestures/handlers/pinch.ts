import type { ContentResult } from 'fastmcp';
import type { DriverInstance } from '../../../session-store.js';
import {
  getElementRect,
  getWindowRect,
  performActions,
} from '../../../command.js';
import {
  errorResult,
  textResult,
  toolErrorMessage,
} from '../../tool-response.js';
import type { GestureArgs } from '../schema.js';

const DEFAULT_VELOCITY = 2.2;

export async function handlePinchZoom(
  driver: DriverInstance,
  args: GestureArgs
): Promise<ContentResult> {
  if (args.scale === undefined) {
    return errorResult(
      'pinch_zoom requires a scale value (e.g. 0.5 to zoom out, 2.0 to zoom in).'
    );
  }
  const scale = args.scale;
  const velocity = args.velocity ?? DEFAULT_VELOCITY;

  try {
    let cx: number;
    let cy: number;
    let spread: number;

    if (args.elementUUID) {
      const rect = await getElementRect(driver, args.elementUUID);
      cx = Math.floor(rect.x + rect.width / 2);
      cy = Math.floor(rect.y + rect.height / 2);
      spread = Math.floor(Math.min(rect.width, rect.height) * 0.3);
    } else {
      const windowRect = await getWindowRect(driver);
      cx = Math.floor(windowRect.width / 2);
      cy = Math.floor(windowRect.height / 2);
      spread = Math.floor(Math.min(windowRect.width, windowRect.height) * 0.3);
    }

    const duration = Math.floor((1 / Math.abs(velocity)) * 1000);

    if (scale < 1) {
      // Zoom out: two fingers move from spread apart to close together.
      const startSpread = spread;
      const endSpread = Math.max(1, Math.floor(spread * scale));

      await performActions(driver, [
        {
          type: 'pointer',
          id: 'finger1',
          parameters: { pointerType: 'touch' },
          actions: [
            { type: 'pointerMove', duration: 0, x: cx - startSpread, y: cy },
            { type: 'pointerDown', button: 0 },
            { type: 'pointerMove', duration, x: cx - endSpread, y: cy },
            { type: 'pointerUp', button: 0 },
          ],
        },
        {
          type: 'pointer',
          id: 'finger2',
          parameters: { pointerType: 'touch' },
          actions: [
            { type: 'pointerMove', duration: 0, x: cx + startSpread, y: cy },
            { type: 'pointerDown', button: 0 },
            { type: 'pointerMove', duration, x: cx + endSpread, y: cy },
            { type: 'pointerUp', button: 0 },
          ],
        },
      ]);
    } else {
      // Zoom in: two fingers move from close together to spread apart.
      const startSpread = Math.max(1, Math.floor(spread / scale));
      const endSpread = spread;

      await performActions(driver, [
        {
          type: 'pointer',
          id: 'finger1',
          parameters: { pointerType: 'touch' },
          actions: [
            { type: 'pointerMove', duration: 0, x: cx - startSpread, y: cy },
            { type: 'pointerDown', button: 0 },
            { type: 'pointerMove', duration, x: cx - endSpread, y: cy },
            { type: 'pointerUp', button: 0 },
          ],
        },
        {
          type: 'pointer',
          id: 'finger2',
          parameters: { pointerType: 'touch' },
          actions: [
            { type: 'pointerMove', duration: 0, x: cx + startSpread, y: cy },
            { type: 'pointerDown', button: 0 },
            { type: 'pointerMove', duration, x: cx + endSpread, y: cy },
            { type: 'pointerUp', button: 0 },
          ],
        },
      ]);
    }

    const direction = scale < 1 ? 'out' : 'in';
    const target = args.elementUUID ? `element ${args.elementUUID}` : 'screen';
    return textResult(
      `Successfully pinched ${direction} (scale=${scale}) on ${target}.`
    );
  } catch (err) {
    return errorResult(
      `Failed to perform pinch_zoom. ${toolErrorMessage(err)}`
    );
  }
}
