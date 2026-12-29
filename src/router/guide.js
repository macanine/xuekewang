import { getValue, injectStyle, setValue } from '../config/storage.js';
import { resolveMobileTargetUrl } from './url.js';

const GUIDE_STYLE_ID = 'xkw-pc-redirect-guide-style';
const GUIDE_CARD_ID = 'xkw-pc-redirect-guide-card';
const GUIDE_PILL_ID = 'xkw-pc-redirect-guide-pill';

const GUIDE_CSS = `
  #${GUIDE_CARD_ID} {
    position: fixed !important;
    right: 24px !important;
    bottom: 24px !important;
    width: min(390px, calc(100vw - 32px)) !important;
    background: #ffffff !important;
    color: #1f2937 !important;
    border: 1px solid #dbeafe !important;
    border-radius: 14px !important;
    box-shadow: 0 18px 42px rgba(15, 23, 42, 0.18) !important;
    padding: 18px 20px !important;
    z-index: 2147483000 !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    line-height: 1.5 !important;
    box-sizing: border-box !important;
  }
  #${GUIDE_CARD_ID} * { box-sizing: border-box !important; }
  .xkw-guide-header {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 10px !important;
    margin-bottom: 8px !important;
  }
  .xkw-guide-badge {
    display: inline-flex !important;
    align-items: center !important;
    gap: 6px !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    color: #1d4ed8 !important;
    background: #eff6ff !important;
    padding: 3px 10px !important;
    border-radius: 999px !important;
  }
  .xkw-guide-close {
    border: none !important;
    background: transparent !important;
    color: #9ca3af !important;
    font-size: 18px !important;
    line-height: 1 !important;
    cursor: pointer !important;
    padding: 2px 6px !important;
    border-radius: 6px !important;
  }
  .xkw-guide-close:hover { background: #f3f4f6 !important; color: #374151 !important; }
  .xkw-guide-title {
    font-size: 15px !important;
    font-weight: 700 !important;
    color: #111827 !important;
    margin: 0 0 12px !important;
  }
  .xkw-guide-check {
    display: flex !important;
    align-items: center !important;
    gap: 8px !important;
    font-size: 12px !important;
    color: #374151 !important;
    margin-bottom: 14px !important;
    cursor: pointer !important;
    user-select: none !important;
  }
  .xkw-guide-check input {
    width: 15px !important;
    height: 15px !important;
    accent-color: #2563eb !important;
    margin: 0 !important;
  }
  .xkw-guide-actions {
    display: flex !important;
    gap: 8px !important;
  }
  .xkw-guide-btn-primary {
    flex: 1 !important;
    background: #2563eb !important;
    color: #ffffff !important;
    border: none !important;
    border-radius: 8px !important;
    padding: 9px 14px !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    transition: background 0.15s ease !important;
  }
  .xkw-guide-btn-primary:hover { background: #1d4ed8 !important; }
  .xkw-guide-btn-secondary {
    background: #f3f4f6 !important;
    color: #374151 !important;
    border: 1px solid #e5e7eb !important;
    border-radius: 8px !important;
    padding: 9px 12px !important;
    font-size: 13px !important;
    cursor: pointer !important;
  }
  .xkw-guide-btn-secondary:hover { background: #e5e7eb !important; }
  #${GUIDE_PILL_ID} {
    position: fixed !important;
    right: 24px !important;
    bottom: 24px !important;
    z-index: 2147482999 !important;
    display: inline-flex !important;
    align-items: center !important;
    gap: 8px !important;
    background: #2563eb !important;
    color: #ffffff !important;
    border: none !important;
    border-radius: 999px !important;
    padding: 11px 18px !important;
    font-size: 14px !important;
    font-weight: 600 !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    box-shadow: 0 8px 24px rgba(37, 99, 235, 0.35) !important;
    cursor: pointer !important;
    transition: transform 0.15s ease, background 0.15s ease !important;
  }
  #${GUIDE_PILL_ID}:hover { background: #1d4ed8 !important; transform: translateY(-1px) !important; }
`;

function removeExistingGuide() {
  document.getElementById(GUIDE_CARD_ID)?.remove();
  document.getElementById(GUIDE_PILL_ID)?.remove();
}

function renderCompactPill(targetUrl, isPaper) {
  removeExistingGuide();
  const pill = document.createElement('button');
  pill.id = GUIDE_PILL_ID;
  pill.type = 'button';
  pill.textContent = isPaper ? '前往 mzujuan 排版导出' : '前往 mzujuan';
  pill.addEventListener('click', () => {
    window.location.href = targetUrl;
  });
  document.body.appendChild(pill);
}

function renderGuidanceCard(targetUrl, isPaper) {
  removeExistingGuide();
  const autoRedirect = Boolean(getValue('autoRedirectMobile', false));
  let redirectTimer = null;

  const card = document.createElement('div');
  card.id = GUIDE_CARD_ID;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', '切换至移动端抓取引导');

  const header = document.createElement('div');
  header.className = 'xkw-guide-header';

  const badge = document.createElement('span');
  badge.className = 'xkw-guide-badge';
  badge.textContent = isPaper ? 'mzujuan 移动端' : 'mzujuan';

  const closeBtn = document.createElement('button');
  closeBtn.className = 'xkw-guide-close';
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', '关闭引导');
  closeBtn.textContent = '×';

  header.append(badge, closeBtn);

  const title = document.createElement('div');
  title.className = 'xkw-guide-title';
  title.textContent = autoRedirect
    ? '正在跳转至 mzujuan…'
    : '切换至 mzujuan 移动端';

  const checkLabel = document.createElement('label');
  checkLabel.className = 'xkw-guide-check';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = autoRedirect;
  const checkText = document.createElement('span');
  checkText.textContent = '自动跳转';
  checkLabel.append(checkbox, checkText);

  const actions = document.createElement('div');
  actions.className = 'xkw-guide-actions';

  const goBtn = document.createElement('button');
  goBtn.className = 'xkw-guide-btn-primary';
  goBtn.type = 'button';
  goBtn.textContent = '立即前往';

  const laterBtn = document.createElement('button');
  laterBtn.className = 'xkw-guide-btn-secondary';
  laterBtn.type = 'button';
  laterBtn.textContent = autoRedirect ? '取消' : '暂不';

  actions.append(goBtn, laterBtn);
  card.append(header, title, checkLabel, actions);
  document.body.appendChild(card);

  const cancelTimer = () => {
    if (redirectTimer !== null) {
      clearTimeout(redirectTimer);
      redirectTimer = null;
    }
  };

  checkbox.addEventListener('change', () => {
    setValue('autoRedirectMobile', checkbox.checked);
    if (!checkbox.checked) cancelTimer();
  });

  goBtn.addEventListener('click', () => {
    cancelTimer();
    setValue('autoRedirectMobile', checkbox.checked);
    window.location.href = targetUrl;
  });

  const dismiss = () => {
    cancelTimer();
    if (autoRedirect) {
      checkbox.checked = false;
      setValue('autoRedirectMobile', false);
    }
    renderCompactPill(targetUrl, isPaper);
  };

  closeBtn.addEventListener('click', dismiss);
  laterBtn.addEventListener('click', dismiss);

  if (autoRedirect && isPaper) {
    redirectTimer = setTimeout(() => {
      window.location.replace(targetUrl);
    }, 900);
  }
}

export function initPcRedirectGuide() {
  injectStyle(GUIDE_CSS, GUIDE_STYLE_ID);

  let lastHref = '';
  const refresh = () => {
    if (window.location.href === lastHref) return;
    lastHref = window.location.href;
    const { targetUrl, isPaper } = resolveMobileTargetUrl(window.location.href, document);
    if (!targetUrl) return;
    if (isPaper) {
      renderGuidanceCard(targetUrl, true);
    } else {
      renderCompactPill(targetUrl, false);
    }
  };

  refresh();
  window.addEventListener('popstate', refresh);
  window.addEventListener('hashchange', refresh);
}
