import {
  DEFAULT_SETTINGS,
  ExtensionSettingsSchema,
  type ExtensionSettings,
} from '@/types/settings';

const SETTINGS_KEY = 'cf_game_review_settings_v1';

let memoryFallback: ExtensionSettings = { ...DEFAULT_SETTINGS };

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.storage !== 'undefined' &&
    typeof chrome.storage.local !== 'undefined'
  );
}

export async function getSettings(): Promise<ExtensionSettings> {
  if (!hasChromeStorage()) {
    return { ...memoryFallback };
  }
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  const raw = result[SETTINGS_KEY];
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const merged = { ...DEFAULT_SETTINGS, ...(raw as Record<string, unknown>) };
  const parsed = ExtensionSettingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
}

export async function saveSettings(
  next: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await getSettings();
  const merged = { ...current, ...next };
  const parsed = ExtensionSettingsSchema.safeParse(merged);
  const valid = parsed.success ? parsed.data : current;

  memoryFallback = { ...valid };
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: valid });
  }
  return valid;
}
