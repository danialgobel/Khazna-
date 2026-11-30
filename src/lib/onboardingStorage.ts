const SPLASH_SESSION_KEY = 'khazna_splash_shown_v1';
export const TOUR_STORAGE_KEY = 'khazna_tour_v1_done';
const NOTIF_PROMPT_KEY = 'khazna_notif_prompt_v1';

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
