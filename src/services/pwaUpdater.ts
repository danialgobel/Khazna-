const UPDATE_CHECK_INTERVAL_MS = 25_000;

export interface PwaUpdaterController {
  flushPendingReload: () => void;
  cleanup: () => void;
}

export function initRealtimePwaUpdater(options: {
  isBusy: () => boolean;
}): PwaUpdaterController {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  ) {
    return {
      flushPendingReload: () => {},
      cleanup: () => {},
    };
  }

  let reloading = false;
  let pendingReload = false;
  let lastCheckAt = 0;

  const triggerReloadIfIdle = () => {
    if (reloading) return;
    if (options.isBusy()) {
      pendingReload = true;
      return;
    }
    reloading = true;
    window.location.reload();
  };

  const checkForUpdate = () => {
    const now = Date.now();
    if (now - lastCheckAt < UPDATE_CHECK_INTERVAL_MS) return;
    lastCheckAt = now;

    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!reg) return;
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        return reg.update();
      })
      .catch(() => {});
  };

  const onControllerChange = () => {
    triggerReloadIfIdle();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      checkForUpdate();
    }
  };

  const onFocus = () => {
    checkForUpdate();
  };

  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('focus', onFocus);

  // Check once on initial boot
  checkForUpdate();

  return {
    flushPendingReload: () => {
      if (pendingReload && !options.isBusy() && !reloading) {
        reloading = true;
        window.location.reload();
      }
    },
    cleanup: () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    },
  };
}
