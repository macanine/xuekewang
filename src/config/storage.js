import { DEFAULT_SETTINGS, PERSISTABLE_SETTING_KEYS } from './constants.js';

const FALLBACK_PREFIX = 'xkw_mobile_studio_';

function hasGmGet() {
  return typeof globalThis.GM_getValue === 'function';
}

function hasGmSet() {
  return typeof globalThis.GM_setValue === 'function';
}

export function getValue(key, fallbackValue) {
  if (hasGmGet()) {
    return globalThis.GM_getValue(key, fallbackValue);
  }
  try {
    const raw = globalThis.localStorage?.getItem(`${FALLBACK_PREFIX}${key}`);
    if (raw === null || raw === undefined) return fallbackValue;
    return JSON.parse(raw);
  } catch {
    return fallbackValue;
  }
}

export function setValue(key, value) {
  if (hasGmSet()) {
    globalThis.GM_setValue(key, value);
    return;
  }
  try {
    globalThis.localStorage?.setItem(`${FALLBACK_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function injectStyle(cssText, styleId = '') {
  if (typeof globalThis.GM_addStyle === 'function' && !styleId) {
    return globalThis.GM_addStyle(cssText);
  }
  if (typeof document === 'undefined') return null;
  if (styleId) {
    const existing = document.getElementById(styleId);
    if (existing) {
      existing.textContent = cssText;
      return existing;
    }
  }
  const styleEl = document.createElement('style');
  if (styleId) styleEl.id = styleId;
  styleEl.textContent = cssText;
  (document.head || document.documentElement).appendChild(styleEl);
  return styleEl;
}

export function loadSettings(overrides = {}) {
  const result = { ...DEFAULT_SETTINGS };
  for (const key of PERSISTABLE_SETTING_KEYS) {
    const storageKey = key === 'mode' ? 'printMode' : key;
    const stored = getValue(storageKey, DEFAULT_SETTINGS[key]);
    if (stored !== undefined && stored !== null) {
      result[key] = stored;
    }
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) result[key] = value;
  }
  result.pageBold = String(result.pageBold) !== 'false';
  result.showPageNumber = result.showPageNumber !== false && String(result.showPageNumber) !== 'false';
  result.editorOpen = result.editorOpen !== false && String(result.editorOpen) !== 'false';
  result.includeParse = result.includeParse !== false && String(result.includeParse) !== 'false';
  result.autoRedirectMobile = result.autoRedirectMobile === true || String(result.autoRedirectMobile) === 'true';
  result.interceptNativeDownload =
    result.interceptNativeDownload !== false && String(result.interceptNativeDownload) !== 'false';
  result.interceptAction = result.interceptAction === 'docx' ? 'docx' : 'studio';
  return result;
}

export function saveSettings(partial = {}) {
  for (const key of PERSISTABLE_SETTING_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(partial, key)) continue;
    const storageKey = key === 'mode' ? 'printMode' : key;
    setValue(storageKey, partial[key]);
  }
}
