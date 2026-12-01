const SPLASH_SESSION_KEY = 'khazna_splash_shown_v1';
export const TOUR_STORAGE_KEY = 'khazna_tour_v1_done';
const NOTIF_PROMPT_KEY = 'khazna_notif_prompt_v1';
const DISMISSED_BANNERS_KEY = 'khazna_dismissed_banners_v1';
const INSTALL_BANNER_DISMISSED_KEY = 'khazna_install_banner_dismissed_v1';

export function hasSplashBeenShown(): boolean {
  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSplashShown(): void {
  try {
    window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function isTourCompleted(): boolean {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTourCompleted(): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function resetTourCompleted(): void {
  try {
    window.localStorage.removeItem(TOUR_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function isNotificationPromptDismissed(): boolean {
  try {
    return window.localStorage.getItem(NOTIF_PROMPT_KEY) === '1';
  } catch {
    return false;
  }
}

export function markNotificationPromptDismissed(): void {
  try {
    window.localStorage.setItem(NOTIF_PROMPT_KEY, '1');
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function getJakartaWeekKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const utc = new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day)));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function readDismissedBanners(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_BANNERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function isWrappedBannerDismissed(key: string): boolean {
  return readDismissedBanners().includes(key);
}

export function dismissWrappedBanner(key: string): void {
  try {
    const existing = readDismissedBanners().filter((item) => item !== key);
    const next = [key, ...existing].slice(0, 24);
    window.localStorage.setItem(DISMISSED_BANNERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function isInstallBannerDismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissInstallBanner(): void {
  try {
    window.localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}
