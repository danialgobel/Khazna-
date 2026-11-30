const DEFAULT_ONESIGNAL_APP_ID = '76ac0f0b-1d33-49ba-9f35-4cd8b0adc821';
const DEFAULT_SAFARI_WEB_ID = 'web.onesignal.auto.1de7b938-6047-48aa-bcdd-0245aac21a82';

interface OneSignalV16Instance {
  init: (options: Record<string, unknown>) => Promise<void>;
  Notifications?: {
    permission?: boolean;
    requestPermission?: () => Promise<void>;
  };
  User?: {
    PushSubscription?: {
      id?: string | null;
      optedIn?: boolean;
      optIn?: () => Promise<void>;
    };
  };
}

declare global {
  interface Window {
    OneSignalDeferred?: Array<(oneSignal: OneSignalV16Instance) => void | Promise<void>>;
  }
}

let sdkLoadPromise: Promise<OneSignalV16Instance | null> | null = null;

export type PushPermissionState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported'
  | 'needs-ios-install';

export function getOneSignalAppId(): string {
  return import.meta.env.VITE_ONESIGNAL_APP_ID || DEFAULT_ONESIGNAL_APP_ID;
}

export function getOneSignalSafariWebId(): string {
  return import.meta.env.VITE_ONESIGNAL_SAFARI_WEB_ID || DEFAULT_SAFARI_WEB_ID;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|Instagram|Line|MicroMessenger|WhatsApp|TikTok|BytedanceWebview/i.test(
    navigator.userAgent,
  );
}

export function getPushPermissionState(): PushPermissionState {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIosDevice() && !isStandalonePwa()) {
    return 'needs-ios-install';
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'default';
}

export function initOneSignal(): Promise<OneSignalV16Instance | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const isSecure =
    window.isSecureContext ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecure || !navigator.onLine) {
    return Promise.resolve(null);
  }
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise<OneSignalV16Instance | null>((resolve) => {
    const timer = window.setTimeout(() => resolve(null), 6000);

    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (OneSignal) => {
      try {
        await OneSignal.init({
          appId: getOneSignalAppId(),
          safari_web_id: getOneSignalSafariWebId(),
          serviceWorkerPath: 'push/onesignal/OneSignalSDKWorker.js',
          serviceWorkerParam: { scope: '/push/onesignal/' },
          allowLocalhostAsSecureOrigin: true,
        });
        if (
          'Notification' in window &&
          Notification.permission === 'granted' &&
          OneSignal.User?.PushSubscription?.optIn &&
          !OneSignal.User.PushSubscription.optedIn
        ) {
          await OneSignal.User.PushSubscription.optIn().catch(() => {});
        }
        window.clearTimeout(timer);
        resolve(OneSignal);
      } catch {
        window.clearTimeout(timer);
        sdkLoadPromise = null;
        resolve(null);
      }
    });

    if (!document.getElementById('khazna-onesignal-sdk')) {
      const script = document.createElement('script');
      script.id = 'khazna-onesignal-sdk';
      script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
      script.defer = true;
      script.onerror = () => {
        window.clearTimeout(timer);
        sdkLoadPromise = null;
        resolve(null);
      };
      document.head.appendChild(script);
    }
  });

  return sdkLoadPromise;
}

export async function requestPushPermission(): Promise<PushPermissionState> {
  const preState = getPushPermissionState();
  if (preState === 'needs-ios-install' || preState === 'unsupported') {
    return preState;
  }

  try {
    const oneSignal = await initOneSignal();
    if (oneSignal?.Notifications?.requestPermission) {
      await oneSignal.Notifications.requestPermission();
    } else if ('Notification' in window) {
      await Notification.requestPermission();
    }
    if (
      'Notification' in window &&
      Notification.permission === 'granted' &&
      oneSignal?.User?.PushSubscription?.optIn
    ) {
      await oneSignal.User.PushSubscription.optIn();
    }
  } catch {
    if ('Notification' in window) {
      await Notification.requestPermission().catch(() => {});
    }
  }

  return getPushPermissionState();
}

export async function getOneSignalSubscriptionStatus(): Promise<{
  sdkLoaded: boolean;
  optedIn: boolean;
  subscriptionId: string | null;
}> {
  const oneSignal = await initOneSignal();
  if (!oneSignal) {
    return { sdkLoaded: false, optedIn: false, subscriptionId: null };
  }
  return {
    sdkLoaded: true,
    optedIn: Boolean(oneSignal.User?.PushSubscription?.optedIn),
    subscriptionId: oneSignal.User?.PushSubscription?.id ?? null,
  };
}

const SEEN_VERSION_KEY = 'khazna_seen_app_version_v1';

export async function notifyAppUpdatedIfNeeded(
  currentVersion: string,
  summary: string,
): Promise<{ updated: boolean; previousVersion: string | null }> {
  if (typeof window === 'undefined') return { updated: false, previousVersion: null };
  let previousVersion: string | null;
  try {
    previousVersion = window.localStorage.getItem(SEEN_VERSION_KEY);
    if (!previousVersion) {
      window.localStorage.setItem(SEEN_VERSION_KEY, currentVersion);
      return { updated: false, previousVersion: null };
    }
    if (previousVersion === currentVersion) {
      return { updated: false, previousVersion };
    }
    window.localStorage.setItem(SEEN_VERSION_KEY, currentVersion);
  } catch {
    return { updated: false, previousVersion: null };
  }

  if ('Notification' in window && Notification.permission === 'granted') {
    const title = `Khazna diperbarui ke v${currentVersion}`;
    const options: NotificationOptions = {
      body: summary,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: `khazna-update-${currentVersion}`,
    };
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg?.showNotification) {
        await reg.showNotification(title, options);
      } else {
        new Notification(title, options);
      }
    } catch {
      // Ignore notification display failures on restricted contexts
    }
  }

  return { updated: true, previousVersion };
}

export async function sendLocalTestNotification(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = 'Khazna (خزنة) - Tes Notifikasi';
  const options: NotificationOptions = {
    body: 'Sudah catat pengeluaran hari ini? Rekap Wrapped siap kapan saja.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'khazna-test-notif',
  };

  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.showNotification) {
      await reg.showNotification(title, options);
      return true;
    }
  } catch {
    // Fall back to direct Notification constructor below
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
