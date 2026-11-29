export interface UpdateCheckResult {
  status: 'up-to-date' | 'available' | 'unavailable' | 'error';
  version?: string;
  body?: string;
  message?: string;
  install?: () => Promise<void>;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Checks GitHub Releases via Tauri's signed updater without ever forcing installation.
 * Returns a callback that downloads, installs, and relaunches only when explicitly invoked by the user.
 */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  if (!isTauriRuntime()) {
    return {
      status: 'unavailable',
      message: 'Update checks are available in the installed desktop app.',
    };
  }

  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const update = await check();
    if (!update) {
      return {
        status: 'up-to-date',
        message: 'LoadBench is up to date.',
      };
    }

    return {
      status: 'available',
      version: update.version,
      body: update.body ?? undefined,
      install: async () => {
        await update.downloadAndInstall();
        const { relaunch } = await import('@tauri-apps/plugin-process');
        await relaunch();
      },
    };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to reach GitHub Releases.',
    };
  }
}
