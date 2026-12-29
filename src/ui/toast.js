import { injectStyle } from '../config/storage.js';

const TOAST_STYLE_ID = 'xkw-toast-style';
const TOAST_ID = 'xkw-toast-banner';

const TOAST_CSS = `
  #${TOAST_ID} {
    position: fixed !important;
    top: calc(68px + env(safe-area-inset-top, 0px)) !important;
    left: 50% !important;
    transform: translateX(-50%) !important;
    z-index: 2147483640 !important;
    max-width: min(420px, calc(100vw - 28px)) !important;
    background: rgba(15, 23, 42, 0.92) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    color: #f8fafc !important;
    border: 1px solid rgba(255, 255, 255, 0.12) !important;
    padding: 9px 16px !important;
    border-radius: 14px !important;
    font-size: 12.5px !important;
    font-weight: 500 !important;
    line-height: 1.45 !important;
    text-align: center !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.28) !important;
    pointer-events: none !important;
    transition: opacity 0.2s ease !important;
  }
`;

let hideTimer = null;

export function showToast(message, durationMs = 2600) {
  injectStyle(TOAST_CSS, TOAST_STYLE_ID);
  let toast = document.getElementById(TOAST_ID);
  if (!toast) {
    toast = document.createElement('div');
    toast.id = TOAST_ID;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (toast) toast.style.opacity = '0';
    setTimeout(() => toast?.remove(), 220);
  }, durationMs);
}

export function hideToast() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  const toast = document.getElementById(TOAST_ID);
  if (toast) {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 180);
  }
}
