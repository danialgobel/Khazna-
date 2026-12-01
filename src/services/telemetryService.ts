import { APP_VERSION } from '../lib/appVersion';
import { isIosDevice, isStandalonePwa } from './notifications/oneSignalService';

export type TelemetryEventName =
  | 'app_open'
  | 'pwa_install'
  | 'transaction_saved'
  | 'wrapped_opened'
  | 'share_card_used';

const DEVICE_ID_KEY = 'khazna_anon_device_id_v1';
const OPEN_SENT_SESSION_KEY = 'khazna_open_telemetry_sent_v1';

function getOrCreateAnonDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const created = `Khazna-${rand}`;
    window.localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return 'Khazna-Anon';
  }
}

function detectPlatformLabel(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const standalone = isStandalonePwa();
  if (isIosDevice()) {
    return standalone ? 'iPhone PWA' : 'iPhone Safari';
  }
  if (/android/i.test(navigator.userAgent)) {
    return standalone ? 'Android PWA' : 'Android Browser';
  }
  return standalone ? 'Desktop PWA' : 'Desktop Browser';
}

export function trackTelemetry(event: TelemetryEventName): void {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return;

  if (event === 'app_open') {
    try {
      if (window.sessionStorage.getItem(OPEN_SENT_SESSION_KEY) === '1') return;
      window.sessionStorage.setItem(OPEN_SENT_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  const payload = JSON.stringify({
    event,
    deviceId: getOrCreateAnonDeviceId(),
    platform: detectPlatformLabel(),
    version: APP_VERSION,
  });

  try {
    void fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Silent failure so offline/adblockers never affect app UX
  }
}
