import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  startRecordingScreen as cmdStartRecording,
  stopRecordingScreen as cmdStopRecording,
} from '../../command.js';
import { resolveScreenshotDir } from '../../utils/paths.js';
import crypto from 'node:crypto';
import {
  resolveDriver,
  textResult,
  errorResult,
  toolErrorMessage,
} from '../tool-response.js';

async function saveRecording(base64Video: string): Promise<string> {
  const videoDir = resolveScreenshotDir();
  await mkdir(videoDir, { recursive: true });
  const filename = `recording_${Date.now()}_${crypto.randomUUID()}.mp4`;
  const filepath = join(videoDir, filename);
  await writeFile(filepath, Buffer.from(base64Video, 'base64'));
  return filepath;
}

const screenRecordingSchema = z.object({
  action: z
    .enum(['start', 'stop'])
    .describe(
      'Use start to begin recording the Windows screen. Use stop to end the current recording and save it to disk.'
    ),
  fps: z
    .number()
    .int()
    .min(1)
    .max(60)
    .optional()
    .describe(
      'Frames per second in the resulting video. Default: 15. Higher = larger file size.'
    ),
  preset: z
    .enum([
      'ultrafast',
      'superfast',
      'veryfast',
      'faster',
      'fast',
      'medium',
      'slow',
      'slower',
      'veryslow',
    ])
    .optional()
    .describe(
      'H264 encoding preset. Default: veryfast. Slower = better compression/quality.'
    ),
  videoFilter: z
    .string()
    .optional()
    .describe(
      'FFMPEG video filter spec. E.g. "scale=ifnot(gte(iw,1024),iw,1024):-2" to limit width to 1024px.'
    ),
  captureCursor: z
    .boolean()
    .optional()
    .describe('Whether to capture the mouse cursor. Default: false.'),
  captureClicks: z
    .boolean()
    .optional()
    .describe('Whether to capture mouse clicks. Default: false.'),
  timeLimit: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe(
      'Maximum recording duration in seconds. Default: 600 (10 minutes).'
    ),
  forceRestart: z
    .boolean()
    .optional()
    .describe(
      'If true, stop any active recording and start a new one. Default: true.'
    ),
  sessionId: z
    .string()
    .optional()
    .describe('Session ID to target. If omitted, uses the active session.'),
});

export default function screenRecording(server: FastMCP): void {
  server.addTool({
    name: 'appium_screen_recording',
    description:
      'Start or stop screen recording on Windows. Requires FFMPEG to be installed and in PATH on the Windows machine. ' +
      'action=start begins recording; action=stop stops and saves to MP4. Uses H264 codec.',
    parameters: screenRecordingSchema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (
      args: z.infer<typeof screenRecordingSchema>,
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
      const resolved = resolveDriver(args.sessionId);
      if (!resolved.ok) {
        return resolved.result;
      }
      const { driver } = resolved;

      try {
        if (args.action === 'stop') {
          const base64Video = await cmdStopRecording(driver);
          if (!base64Video) {
            return textResult('No active screen recording to stop.');
          }

          const filepath = await saveRecording(base64Video);
          return textResult(`Screen recording saved to: ${filepath}`);
        }

        // Build Windows-specific recording options
        const options: Record<string, any> = {};
        if (args.fps !== undefined) options.fps = args.fps;
        if (args.preset !== undefined) options.preset = args.preset;
        if (args.videoFilter !== undefined)
          options.videoFilter = args.videoFilter;
        if (args.captureCursor !== undefined)
          options.captureCursor = args.captureCursor;
        if (args.captureClicks !== undefined)
          options.captureClicks = args.captureClicks;
        if (args.timeLimit !== undefined) options.timeLimit = args.timeLimit;
        if (args.forceRestart !== undefined)
          options.forceRestart = args.forceRestart;

        await cmdStartRecording(driver, options);
        return textResult('Screen recording started.');
      } catch (err: unknown) {
        return errorResult(
          `Failed screen recording action ${args.action}. Error: ${toolErrorMessage(err)}`
        );
      }
    },
  });
}
