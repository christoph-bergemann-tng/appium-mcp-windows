import { describe, test, expect, jest } from '@jest/globals';

// ── module mocks ──────────────────────────────────────────────────────────────

jest.unstable_mockModule('../../../logger', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

jest.unstable_mockModule('webdriver', () => ({
  default: { newSession: async () => ({ sessionId: 'remote-session-id' }) },
}));

jest.unstable_mockModule('../../../session-store', () => ({
  getDriver: jest.fn(),
  getSessionId: jest.fn(),
  listSessions: jest.fn(),
  setActiveSession: jest.fn(),
  safeDeleteSession: jest.fn(),
  setSession: jest.fn(),
  getPlatformName: jest.fn(),
  PLATFORM: { windows: 'Windows' },
}));

jest.unstable_mockModule('../../../ui/mcp-ui-utils', () => ({
  createUIResource: jest.fn(() => ({})),
  createSessionDashboardUI: jest.fn(() => ''),
  addUIResourceToResponse: jest.fn((_result: any, _ui: any) => _result),
}));

// ── imports ───────────────────────────────────────────────────────────────────

const {
  getDriver,
  getSessionId,
  listSessions,
  setActiveSession,
  safeDeleteSession,
} = await import('../../../session-store.js');

const mockGetDriver = getDriver as jest.MockedFunction<typeof getDriver>;
const mockGetSessionId = getSessionId as jest.MockedFunction<
  typeof getSessionId
>;
const mockListSessions = listSessions as jest.MockedFunction<
  typeof listSessions
>;
const mockSetActiveSession = setActiveSession as jest.MockedFunction<
  typeof setActiveSession
>;
const mockSafeDeleteSession = safeDeleteSession as jest.MockedFunction<
  typeof safeDeleteSession
>;

const { buildWindowsCapabilities, getPortFromUrl, validateRemoteServerUrl } =
  await import('../../../tools/session/create-session.js');

// ── tool helper ───────────────────────────────────────────────────────────────

const mockServer = { addTool: jest.fn() } as any;

async function getToolExecute() {
  const { default: session } =
    await import('../../../tools/session/session.js');
  session(mockServer);
  return (mockServer.addTool as jest.MockedFunction<any>).mock.calls.at(
    -1
  )?.[0];
}

// ── appium_session_management tool tests ─────────────────────────────────────────────────

describe('appium_session_management tool', () => {
  describe('action: list', () => {
    test('returns "no sessions" when none exist', async () => {
      const tool = await getToolExecute();
      mockListSessions.mockReturnValue([]);

      const result = await tool.execute({ action: 'list' }, undefined);
      expect(result.content[0].text).toBe('No active sessions found.');
    });

    test('returns session summary when sessions exist', async () => {
      const tool = await getToolExecute();
      mockListSessions.mockReturnValue([
        {
          sessionId: 'abc123',
          isActive: true,
          platform: 'Windows',
          automationName: 'Windows',
          deviceName: 'WindowsPC',
          currentContext: 'NATIVE_APP',
        },
      ] as any);
      mockGetSessionId.mockReturnValue('abc123');
      mockGetDriver.mockReturnValue({
        constructor: { name: 'Client' },
      } as any);

      const result = await tool.execute({ action: 'list' }, undefined);
      expect(result.content[0].text).toContain('abc123');
      expect(result.content[0].text).toContain('active');
    });
  });

  describe('action: select', () => {
    test('returns error when sessionId is missing', async () => {
      const tool = await getToolExecute();
      const result = await tool.execute({ action: 'select' }, undefined);
      expect(result.content[0].text).toBe(
        'sessionId is required for select action'
      );
    });

    test('returns error when session is not found', async () => {
      const tool = await getToolExecute();
      mockSetActiveSession.mockReturnValue(false);

      const result = await tool.execute(
        { action: 'select', sessionId: 'bad-id' },
        undefined
      );
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('bad-id');
      expect(result.content[0].text).toContain('not found');
    });

    test('returns success when session is activated', async () => {
      const tool = await getToolExecute();
      mockSetActiveSession.mockReturnValue(true);

      const result = await tool.execute(
        { action: 'select', sessionId: 'abc123' },
        undefined
      );
      expect(result.content[0].text).toContain('abc123');
      expect(result.content[0].text).toContain('now active');
    });
  });

  describe('action: delete', () => {
    test('deletes active session when no sessionId given', async () => {
      const tool = await getToolExecute();
      mockSafeDeleteSession.mockResolvedValue(true as any);

      const result = await tool.execute({ action: 'delete' }, undefined);
      expect(result.content[0].text).toContain('deleted successfully');
    });

    test('reports not found when session does not exist', async () => {
      const tool = await getToolExecute();
      mockSafeDeleteSession.mockResolvedValue(false as any);

      const result = await tool.execute(
        { action: 'delete', sessionId: 'ghost' },
        undefined
      );
      expect(result.content[0].text).toContain('ghost');
      expect(result.content[0].text).toContain('not found');
    });
  });

  describe('action: create', () => {
    test('returns error when platform is missing', async () => {
      const tool = await getToolExecute();
      const result = await tool.execute({ action: 'create' }, undefined);
      expect(result.content[0].text).toBe(
        'platform is required for create action'
      );
    });
  });
});

// ── capability builder tests ──────────────────────────────────────────────────

describe('buildWindowsCapabilities', () => {
  test('includes default Windows caps and merges config caps', () => {
    const caps = buildWindowsCapabilities(
      { 'appium:app': 'C:\\Program Files\\MyApp\\app.exe' },
      undefined
    );
    expect(caps.platformName).toBe('Windows');
    expect(caps['appium:automationName']).toBe('Windows');
    expect(caps['appium:app']).toBe('C:\\Program Files\\MyApp\\app.exe');
  });

  test('merges custom caps and removes empty values', () => {
    const caps = buildWindowsCapabilities(
      { 'appium:app': 'Root' },
      { 'appium:deviceName': '', 'appium:appTopLevelWindow': '0x12345' }
    );
    expect(caps.platformName).toBe('Windows');
    expect(caps['appium:appTopLevelWindow']).toBe('0x12345');
    expect(caps).not.toHaveProperty('appium:deviceName');
  });
});

// ── URL helpers ───────────────────────────────────────────────────────────────

describe('getPortFromUrl', () => {
  test.each([
    ['https://hub.browserstack.com/wd/hub', 443],
    ['http://localhost/wd/hub', 80],
    ['http://localhost:4723/wd/hub', 4723],
    ['https://example.com:8443/path', 8443],
  ])('%s → %i', (url, expected) => {
    expect(getPortFromUrl(new URL(url))).toBe(expected);
  });
});

describe('validateRemoteServerUrl', () => {
  test.each(['http://localhost:4723', 'https://example.com'])(
    'accepts valid URL: %s',
    (url) => expect(() => validateRemoteServerUrl(url)).not.toThrow()
  );

  test.each(['invalid-url', 'ftp://example.com'])(
    'rejects invalid URL: %s',
    (url) =>
      expect(() => validateRemoteServerUrl(url)).toThrow(
        `Invalid remoteServerUrl: ${url}.`
      )
  );

  test('accepts URL matching custom regex', () => {
    expect(() =>
      validateRemoteServerUrl(
        'ftp://localhost:4723',
        '^.+//localhost:4723(/.*)?$'
      )
    ).not.toThrow();
  });

  test('rejects URL not matching custom regex', () => {
    expect(() =>
      validateRemoteServerUrl(
        'http://localhost:5000',
        '^https?://localhost:4723(/.*)?$'
      )
    ).toThrow('Invalid remoteServerUrl: http://localhost:5000.');
  });
});
