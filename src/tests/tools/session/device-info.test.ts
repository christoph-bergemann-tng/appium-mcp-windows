import { describe, test, expect, jest } from '@jest/globals';

jest.unstable_mockModule('../../../session-store', () => ({
  getDriver: jest.fn(),
  getPlatformName: jest.fn(),
  PLATFORM: { windows: 'Windows' },
}));

jest.unstable_mockModule('../../../logger', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

const { getDriver } = await import('../../../session-store.js');
const mockGetDriver = getDriver as jest.MockedFunction<typeof getDriver>;

describe('appium_device_info tool', () => {
  const mockServer = { addTool: jest.fn() } as any;

  async function getToolExecute() {
    const { default: deviceInfo } =
      await import('../../../tools/session/device-info.js');
    deviceInfo(mockServer);
    return (mockServer.addTool as jest.MockedFunction<any>).mock.calls.at(
      -1
    )?.[0];
  }

  describe('info action', () => {
    test('returns error when no driver is active', async () => {
      const tool = await getToolExecute();
      mockGetDriver.mockReturnValue(null as any);
      const result = await tool.execute({ action: 'info' }, undefined);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toBe(
        'No active driver session. Call create_session first or pass a valid sessionId.'
      );
    });

    test('returns session info as formatted JSON', async () => {
      const tool = await getToolExecute();
      const sessionData = {
        platformName: 'Windows',
        'appium:automationName': 'Windows',
        'appium:app': 'C:\\Windows\\System32\\notepad.exe',
      };
      mockGetDriver.mockReturnValue({
        getSession: jest.fn<any>().mockResolvedValue(sessionData),
      } as any);

      const result = await tool.execute({ action: 'info' }, undefined);

      expect(result.isError).toBeUndefined();
      const parsed = JSON.parse(result.content[0].text);
      expect(parsed).toEqual(sessionData);
    });

    test('returns error when getSession rejects', async () => {
      const tool = await getToolExecute();
      mockGetDriver.mockReturnValue({
        getSession: jest
          .fn<any>()
          .mockRejectedValue(new Error('session error')),
      } as any);

      const result = await tool.execute({ action: 'info' }, undefined);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Failed to get session info');
    });
  });

  describe('windows action', () => {
    test('returns error when no driver is active', async () => {
      const tool = await getToolExecute();
      mockGetDriver.mockReturnValue(null as any);
      const result = await tool.execute({ action: 'windows' }, undefined);
      expect(result.isError).toBe(true);
    });

    test('returns window handles', async () => {
      const tool = await getToolExecute();
      mockGetDriver.mockReturnValue({
        getWindowHandles: jest.fn<any>().mockResolvedValue(['0x123', '0x456']),
        getWindowHandle: jest.fn<any>().mockResolvedValue('0x123'),
      } as any);

      const result = await tool.execute({ action: 'windows' }, undefined);

      expect(result.isError).toBeUndefined();
      const parsed = JSON.parse(result.content[0].text);
      expect(parsed.currentWindow).toBe('0x123');
      expect(parsed.allWindows).toEqual(['0x123', '0x456']);
      expect(parsed.totalWindows).toBe(2);
    });
  });
});
