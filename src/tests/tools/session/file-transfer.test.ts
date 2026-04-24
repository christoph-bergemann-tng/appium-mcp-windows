import { describe, test, expect, jest, beforeEach } from '@jest/globals';

jest.unstable_mockModule('../../../session-store', () => ({
  getDriver: jest.fn(),
  getPlatformName: jest.fn(),
  PLATFORM: { windows: 'Windows' },
}));

jest.unstable_mockModule('../../../command', () => ({
  execute: jest.fn(),
}));

jest.unstable_mockModule('../../../logger', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

const { getDriver } = await import('../../../session-store.js');
const { execute } = await import('../../../command.js');

const mockGetDriver = getDriver as jest.MockedFunction<typeof getDriver>;
const mockExecute = execute as jest.MockedFunction<typeof execute>;

describe('appium_file tool', () => {
  const mockServer = { addTool: jest.fn() } as any;

  beforeEach(() => {
    (mockServer.addTool as jest.MockedFunction<any>).mockClear();
    mockExecute.mockReset();
  });

  async function registerTool() {
    const { default: fileTransfer } =
      await import('../../../tools/session/file-transfer.js');
    fileTransfer(mockServer);
    return (mockServer.addTool as jest.MockedFunction<any>).mock.calls.at(
      -1
    )?.[0];
  }

  test('returns error when no driver is active', async () => {
    const tool = await registerTool();
    mockGetDriver.mockReturnValue(null as any);

    const result = await tool.execute(
      { action: 'delete_file', remotePath: 'C:\\temp\\x.txt' },
      undefined
    );
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe(
      'No active driver session. Call create_session first or pass a valid sessionId.'
    );
  });

  test('delete_file: calls windows: deleteFile with remotePath', async () => {
    const tool = await registerTool();
    mockGetDriver.mockReturnValue({} as any);
    mockExecute.mockResolvedValue(undefined as any);

    const result = await tool.execute(
      { action: 'delete_file', remotePath: 'C:\\Users\\test\\a.txt' },
      undefined
    );

    expect(mockExecute).toHaveBeenCalledWith(
      expect.anything(),
      'windows: deleteFile',
      expect.objectContaining({
        remotePath: 'C:\\Users\\test\\a.txt',
      })
    );
    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain('Successfully deleted file');
  });

  test('delete_folder: calls windows: deleteFolder with remotePath', async () => {
    const tool = await registerTool();
    mockGetDriver.mockReturnValue({} as any);
    mockExecute.mockResolvedValue(undefined as any);

    const result = await tool.execute(
      { action: 'delete_folder', remotePath: 'C:\\Users\\test\\tmp' },
      undefined
    );

    expect(mockExecute).toHaveBeenCalledWith(
      expect.anything(),
      'windows: deleteFolder',
      expect.objectContaining({
        remotePath: 'C:\\Users\\test\\tmp',
      })
    );
    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain('Successfully deleted folder');
  });

  test('returns error when execute rejects', async () => {
    const tool = await registerTool();
    mockGetDriver.mockReturnValue({} as any);
    mockExecute.mockRejectedValue(new Error('permission denied') as never);

    const result = await tool.execute(
      { action: 'delete_file', remotePath: 'C:\\Windows\\system32\\foo.dll' },
      undefined
    );

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('Failed file action delete_file');
    expect(result.content[0].text).toContain('permission denied');
  });
});
