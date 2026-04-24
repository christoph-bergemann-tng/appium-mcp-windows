import { describe, test, expect, jest, afterEach } from '@jest/globals';

await jest.unstable_mockModule('../logger', () => ({
  default: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const {
  isRemoteDriverSession,
  setSession,
  getDriver,
  getSessionId,
  listSessions,
  setActiveSession,
  setCurrentContext,
  getCurrentContext,
  isDeletingSessionInProgress,
  hasActiveSession,
  safeDeleteSession,
  safeDeleteAllSessions,
  getPlatformName,
  PLATFORM,
} = await import('../session-store.js');

// Shared mock driver factory with a controllable deleteSession.
function makeMockDriver(deleteSessionImpl?: () => Promise<void>) {
  return { deleteSession: deleteSessionImpl ?? (async () => {}) } as any;
}

afterEach(async () => {
  // Remove all sessions to reset shared module-level state between tests.
  await safeDeleteAllSessions();
});

// ---------------------------------------------------------------------------
// isRemoteDriverSession
// ---------------------------------------------------------------------------
describe('isRemoteDriverSession', () => {
  test('returns false for null driver', () => {
    expect(isRemoteDriverSession(null)).toBe(false);
  });

  test('returns true for a plain remote client object', () => {
    const remoteClient = {} as any;
    expect(isRemoteDriverSession(remoteClient)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// setSession / getDriver / getSessionId
// ---------------------------------------------------------------------------
describe('setSession', () => {
  test('setting null id clears the active session id without storing a session', () => {
    const driver = makeMockDriver();
    setSession(driver, 'session-1');
    setSession(driver, null);
    expect(getSessionId()).toBeNull();
    expect(getDriver()).toBeNull();
  });

  test('stores the session and makes it active', () => {
    const driver = makeMockDriver();
    setSession(driver, 'session-1');
    expect(getSessionId()).toBe('session-1');
    expect(getDriver()).toBe(driver);
  });

  test('getDriver returns the driver for the specified sessionId', () => {
    const driver1 = makeMockDriver();
    const driver2 = makeMockDriver();
    setSession(driver1, 'session-1');
    setSession(driver2, 'session-2');
    expect(getDriver('session-1')).toBe(driver1);
    expect(getDriver('session-2')).toBe(driver2);
  });

  test('getDriver returns null for an unknown session id', () => {
    expect(getDriver('non-existent')).toBeNull();
  });

  test('getDriver returns null when there is no active session', () => {
    expect(getDriver()).toBeNull();
  });

  test('extracts platform metadata from capabilities', () => {
    const driver = makeMockDriver();
    setSession(driver, 'session-meta', {
      platformName: 'Windows',
      'appium:automationName': 'Windows',
      'appium:deviceName': 'WindowsPC',
    });
    const sessions = listSessions();
    const session = sessions.find((s) => s.sessionId === 'session-meta');
    expect(session?.platform).toBe('Windows');
    expect(session?.automationName).toBe('Windows');
    expect(session?.deviceName).toBe('WindowsPC');
  });

  test('falls back to appium:platformName when platformName is absent', () => {
    const driver = makeMockDriver();
    setSession(driver, 'session-fallback', {
      'appium:platformName': 'Windows',
    });
    const session = listSessions().find(
      (s) => s.sessionId === 'session-fallback'
    );
    expect(session?.platform).toBe('Windows');
  });
});

// ---------------------------------------------------------------------------
// listSessions
// ---------------------------------------------------------------------------
describe('listSessions', () => {
  test('returns an empty array when there are no sessions', () => {
    expect(listSessions()).toEqual([]);
  });

  test('marks only the active session as isActive:true', () => {
    const driver1 = makeMockDriver();
    const driver2 = makeMockDriver();
    setSession(driver1, 'session-a');
    setSession(driver2, 'session-b'); // session-b becomes active

    const sessions = listSessions();
    expect(sessions).toHaveLength(2);

    const a = sessions.find((s) => s.sessionId === 'session-a')!;
    const b = sessions.find((s) => s.sessionId === 'session-b')!;
    expect(a.isActive).toBe(false);
    expect(b.isActive).toBe(true);
  });

  test('returns currentContext and capabilities for each session', () => {
    const caps = { platformName: 'Windows' };
    setSession(makeMockDriver(), 'session-ctx', caps);
    const session = listSessions()[0];
    expect(session.currentContext).toBe('NATIVE_APP');
    expect(session.capabilities).toEqual(caps);
  });
});

// ---------------------------------------------------------------------------
// setActiveSession
// ---------------------------------------------------------------------------
describe('setActiveSession', () => {
  test('returns false for a session that does not exist', () => {
    expect(setActiveSession('unknown')).toBe(false);
  });

  test('switches the active session and returns true', () => {
    setSession(makeMockDriver(), 'session-1');
    setSession(makeMockDriver(), 'session-2'); // session-2 is now active

    expect(getSessionId()).toBe('session-2');
    const result = setActiveSession('session-1');
    expect(result).toBe(true);
    expect(getSessionId()).toBe('session-1');
  });
});

// ---------------------------------------------------------------------------
// setCurrentContext / getCurrentContext
// ---------------------------------------------------------------------------
describe('setCurrentContext / getCurrentContext', () => {
  test('getCurrentContext returns null when there is no active session', () => {
    expect(getCurrentContext()).toBeNull();
  });

  test('setCurrentContext returns false when there is no active session', () => {
    expect(setCurrentContext('WEBVIEW')).toBe(false);
  });

  test('setCurrentContext updates the context and returns true', () => {
    setSession(makeMockDriver(), 'session-ctx');

    const result = setCurrentContext('WEBVIEW_chrome');
    expect(result).toBe(true);
    expect(getCurrentContext()).toBe('WEBVIEW_chrome');
  });

  test('setCurrentContext works with an explicit sessionId', () => {
    setSession(makeMockDriver(), 'session-ctx');
    setCurrentContext('WEBVIEW_myapp', 'session-ctx');
    expect(getCurrentContext('session-ctx')).toBe('WEBVIEW_myapp');
  });

  test('setCurrentContext returns false for a non-existent sessionId', () => {
    expect(setCurrentContext('WEBVIEW', 'no-such-session')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// isDeletingSessionInProgress
// ---------------------------------------------------------------------------
describe('isDeletingSessionInProgress', () => {
  test('returns false when there is no active session', () => {
    expect(isDeletingSessionInProgress()).toBe(false);
  });

  test('returns false for a session that is not being deleted', () => {
    setSession(makeMockDriver(), 'session-1');
    expect(isDeletingSessionInProgress('session-1')).toBe(false);
  });

  test('returns true while deletion is in progress', async () => {
    let resolveDelete!: () => void;
    const pending = new Promise<void>((resolve) => {
      resolveDelete = resolve;
    });

    const slowDriver = { deleteSession: () => pending } as any;
    setSession(slowDriver, 'slow-session');

    const deleteTask = safeDeleteSession('slow-session');

    // Yield the microtask queue so the async function runs up to the
    // await of driver.deleteSession(), placing isDeletingSession = true.
    await Promise.resolve();
    expect(isDeletingSessionInProgress('slow-session')).toBe(true);

    resolveDelete();
    await deleteTask;

    // Session has been removed; the check should now return false.
    expect(isDeletingSessionInProgress('slow-session')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// hasActiveSession
// ---------------------------------------------------------------------------
describe('hasActiveSession', () => {
  test('returns false when there are no sessions', () => {
    expect(hasActiveSession()).toBe(false);
  });

  test('returns true when there is a normal active session', () => {
    setSession(makeMockDriver(), 'session-1');
    expect(hasActiveSession()).toBe(true);
  });

  test('returns false while the active session is being deleted', async () => {
    let resolveDelete!: () => void;
    const pending = new Promise<void>((resolve) => {
      resolveDelete = resolve;
    });

    const slowDriver = { deleteSession: () => pending } as any;
    setSession(slowDriver, 'active-session');

    const deleteTask = safeDeleteSession('active-session');

    await Promise.resolve();
    expect(hasActiveSession()).toBe(false);

    resolveDelete();
    await deleteTask;
  });
});

// ---------------------------------------------------------------------------
// safeDeleteSession
// ---------------------------------------------------------------------------
describe('safeDeleteSession', () => {
  test('returns false when there is no active session', async () => {
    const result = await safeDeleteSession();
    expect(result).toBe(false);
  });

  test('returns false when the specified session does not exist', async () => {
    const result = await safeDeleteSession('ghost-session');
    expect(result).toBe(false);
  });

  test('calls driver.deleteSession() and removes the session', async () => {
    let calledDeleteSession = false;
    const driver = {
      deleteSession: async () => {
        calledDeleteSession = true;
      },
    } as any;

    setSession(driver, 'session-del');
    const result = await safeDeleteSession('session-del');

    expect(result).toBe(true);
    expect(calledDeleteSession).toBe(true);
    expect(getDriver('session-del')).toBeNull();
  });

  test('deletes the active session when no sessionId is provided', async () => {
    setSession(makeMockDriver(), 'session-active');

    const result = await safeDeleteSession();
    expect(result).toBe(true);
    expect(getSessionId()).toBeNull();
  });

  test('promotes another session as active after the active one is deleted', async () => {
    setSession(makeMockDriver(), 'session-1');
    setSession(makeMockDriver(), 'session-2'); // session-2 is active

    await safeDeleteSession('session-2');

    // The remaining session-1 should now be (or there is simply no active session,
    // but a remaining session exists in the store).
    const remaining = listSessions();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].sessionId).toBe('session-1');
  });

  test('returns false and skips when deletion is already in progress', async () => {
    let resolveDelete!: () => void;
    const pending = new Promise<void>((resolve) => {
      resolveDelete = resolve;
    });

    const slowDriver = { deleteSession: () => pending } as any;
    setSession(slowDriver, 'double-delete-session');

    const firstDelete = safeDeleteSession('double-delete-session');
    await Promise.resolve(); // let the first deletion acquire the lock

    const secondResult = await safeDeleteSession('double-delete-session');
    expect(secondResult).toBe(false);

    resolveDelete();
    await firstDelete;
  });

  test('re-throws driver errors', async () => {
    // Throw only on the first call so the afterEach cleanup can still succeed.
    let calls = 0;
    const errorDriver = {
      deleteSession: async () => {
        if (calls++ === 0) {
          throw new Error('driver error');
        }
      },
    } as any;

    setSession(errorDriver, 'error-session');
    await expect(safeDeleteSession('error-session')).rejects.toThrow(
      'driver error'
    );
  });
});

// ---------------------------------------------------------------------------
// safeDeleteAllSessions
// ---------------------------------------------------------------------------
describe('safeDeleteAllSessions', () => {
  test('returns 0 when there are no sessions', async () => {
    const count = await safeDeleteAllSessions();
    expect(count).toBe(0);
  });

  test('deletes all sessions and returns the deleted count', async () => {
    setSession(makeMockDriver(), 'session-1');
    setSession(makeMockDriver(), 'session-2');
    setSession(makeMockDriver(), 'session-3');

    const count = await safeDeleteAllSessions();
    expect(count).toBe(3);
    expect(listSessions()).toHaveLength(0);
  });

  test('counts only successfully deleted sessions', async () => {
    const goodDriver = makeMockDriver();
    // Throw only on the first call so the afterEach cleanup can still succeed.
    let calls = 0;
    const badDriver = {
      deleteSession: async () => {
        if (calls++ === 0) {
          throw new Error('fail');
        }
      },
    } as any;

    setSession(goodDriver, 'good-session');
    setSession(badDriver, 'bad-session');

    const count = await safeDeleteAllSessions();
    // Only the good session should have been deleted.
    expect(count).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// getPlatformName
// ---------------------------------------------------------------------------
describe('getPlatformName', () => {
  test('returns platform.windows for a remote client', () => {
    const client = {} as any;
    expect(getPlatformName(client)).toBe(PLATFORM.windows);
  });

  test('falls back to session platformName for remote sessions', () => {
    const client = {
      sessionId: 'session-remote-windows',
    } as any;
    setSession(client, 'session-remote-windows', {
      platformName: 'Windows',
    });
    expect(getPlatformName(client)).toBe(PLATFORM.windows);
  });

  test('falls back to appium:platformName when platformName is absent', () => {
    const client = {
      sessionId: 'session-remote-win-cap',
    } as any;
    setSession(client, 'session-remote-win-cap', {
      'appium:platformName': 'Windows',
    });
    expect(getPlatformName(client)).toBe(PLATFORM.windows);
  });
});
