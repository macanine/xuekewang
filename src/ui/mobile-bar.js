import { MOBILE_AD_SELECTORS } from '../config/constants.js';
import { injectStyle } from '../config/storage.js';

const BAR_STYLE_ID = 'xkw-mobile-bar-style';
const BAR_ID = 'xkw-mobile-action-bar';

const BAR_CSS = `
  #${BAR_ID} {
    position: fixed !important;
    left: 10px !important;
    right: 10px !important;
    bottom: calc(58px + env(safe-area-inset-bottom, 0px)) !important;
    max-width: 460px !important;
    margin: 0 auto !important;
    z-index: 2147482000 !important;
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) auto auto auto 36px !important;
    align-items: center !important;
    gap: 6px !important;
    padding: 6px !important;
    border-radius: 16px !important;
    background: rgba(15, 23, 42, 0.92) !important;
    backdrop-filter: blur(20px) saturate(180%) !important;
    -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
    border: 1px solid rgba(255, 255, 255, 0.14) !important;
    box-shadow: 0 16px 40px rgba(2, 6, 23, 0.42), 0 2px 8px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    box-sizing: border-box !important;
    transition: transform 0.2s ease, opacity 0.2s ease !important;
  }
  #${BAR_ID} * { box-sizing: border-box !important; }
  #${BAR_ID}.xkw-dock-pc {
    grid-template-columns: auto auto auto auto auto 36px !important;
    max-width: none !important;
  }
  #${BAR_ID}.xkw-collapsed {
    display: flex !important;
    left: auto !important;
    right: 14px !important;
    width: 48px !important;
    height: 48px !important;
    padding: 0 !important;
    border-radius: 999px !important;
    align-items: center !important;
    justify-content: center !important;
    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
    border-color: rgba(147, 197, 253, 0.45) !important;
    box-shadow: 0 12px 28px rgba(37, 99, 235, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3) !important;
  }
  #${BAR_ID}.xkw-collapsed .xkw-dock-expanded { display: none !important; }
  #${BAR_ID}:not(.xkw-collapsed) .xkw-dock-expand-btn { display: none !important; }
  .xkw-dock-expand-btn {
    width: 48px !important;
    height: 48px !important;
    border: none !important;
    border-radius: 999px !important;
    background: transparent !important;
    color: #ffffff !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    cursor: pointer !important;
    padding: 0 !important;
    margin: 0 !important;
  }
  .xkw-dock-btn {
    min-width: 0 !important;
    height: 36px !important;
    padding: 0 11px !important;
    margin: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 6px !important;
    border: 1px solid rgba(255, 255, 255, 0.13) !important;
    border-radius: 10px !important;
    background: rgba(255, 255, 255, 0.08) !important;
    color: #f1f5f9 !important;
    font-size: 12.5px !important;
    font-weight: 600 !important;
    line-height: 1 !important;
    cursor: pointer !important;
    white-space: nowrap !important;
    font-variant-numeric: tabular-nums !important;
    transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease, filter 0.15s ease !important;
  }
  .xkw-dock-btn svg {
    width: 14px !important;
    height: 14px !important;
    flex-shrink: 0 !important;
    display: block !important;
  }
  .xkw-dock-btn:active { transform: scale(0.96) !important; }
  .xkw-dock-btn:hover { background: rgba(255, 255, 255, 0.16) !important; color: #ffffff !important; }
  .xkw-dock-btn.xkw-btn-primary {
    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
    border-color: rgba(147, 197, 253, 0.32) !important;
    color: #ffffff !important;
    box-shadow: 0 4px 14px rgba(37, 99, 235, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.2) !important;
  }
  .xkw-dock-btn.xkw-btn-primary:hover { filter: brightness(1.08) !important; }
  .xkw-dock-btn.xkw-btn-word {
    background: linear-gradient(135deg, #059669 0%, #0d9488 100%) !important;
    border-color: rgba(110, 231, 183, 0.32) !important;
    color: #ffffff !important;
    box-shadow: 0 4px 14px rgba(5, 150, 105, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.2) !important;
  }
  .xkw-dock-btn.xkw-btn-word:hover { filter: brightness(1.08) !important; }
  .xkw-dock-btn.xkw-btn-intercept.is-on {
    background: rgba(16, 185, 129, 0.16) !important;
    border-color: rgba(52, 211, 153, 0.38) !important;
    color: #a7f3d0 !important;
  }
  .xkw-dock-dot {
    width: 7px !important;
    height: 7px !important;
    border-radius: 999px !important;
    background: #64748b !important;
    flex-shrink: 0 !important;
  }
  .xkw-btn-intercept.is-on .xkw-dock-dot {
    background: #34d399 !important;
    box-shadow: 0 0 8px rgba(52, 211, 153, 0.85) !important;
  }
  .xkw-fab-badge {
    height: 18px !important;
    padding: 0 6px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    font-size: 10.5px !important;
    font-weight: 700 !important;
    line-height: 1 !important;
    background: rgba(255, 255, 255, 0.2) !important;
    border-radius: 999px !important;
  }
  .xkw-dock-collapse {
    width: 36px !important;
    padding: 0 !important;
    border-color: transparent !important;
    background: rgba(255, 255, 255, 0.05) !important;
    color: #cbd5e1 !important;
    font-size: 17px !important;
  }
  @media (min-width: 720px) {
    #${BAR_ID} {
      display: inline-flex !important;
      left: 50% !important;
      right: auto !important;
      bottom: 20px !important;
      transform: translateX(-50%) !important;
      max-width: none !important;
      padding: 6px !important;
      gap: 6px !important;
    }
    #${BAR_ID}.xkw-collapsed {
      left: auto !important;
      right: 76px !important;
      bottom: 20px !important;
      transform: none !important;
    }
    .xkw-dock-btn { padding: 0 13px !important; }
    .xkw-dock-collapse { width: 36px !important; padding: 0 !important; }
  }
  @media (max-width: 719px) {
    #${BAR_ID},
    #${BAR_ID}.xkw-dock-pc {
      grid-template-columns: minmax(0, 1fr) auto auto auto 36px !important;
      max-width: 460px !important;
    }
    .xkw-dock-btn { height: 38px !important; padding: 0 9px !important; font-size: 12px !important; }
    .xkw-dock-collapse { width: 36px !important; height: 38px !important; padding: 0 !important; }
    .xkw-btn-mobile-hide { display: none !important; }
  }
`;

const ICON_STUDIO =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 1a2 2 0 0 0-2 2v2h2V3h6v2h2V3a2 2 0 0 0-2-2H5Zm-1 9h8v5H4v-5Zm1 1v3h6v-3H5ZM2 5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1V9h10v4h1a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H2Z"/></svg>';
const ICON_DOCX =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.5L9.5 0H4Zm5 1.5L12.5 5H9.5a.5.5 0 0 1-.5-.5V1.5ZM4.6 7.5h1.2l.8 3.2.9-3.2h1l.9 3.2.8-3.2h1.2l-1.4 5h-1.1l-.9-3.1-.9 3.1H6l-1.4-5Z"/></svg>';
const ICON_MOBILE =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.5 1A1.5 1.5 0 0 0 3 2.5v11A1.5 1.5 0 0 0 4.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 11.5 1h-7ZM8 12.25a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5Z"/></svg>';

export function startMobileAdCleaner() {
  const clean = () => {
    for (const selector of MOBILE_AD_SELECTORS) {
      document.querySelectorAll(selector).forEach((el) => el.remove());
    }
  };
  clean();
  const observer = new MutationObserver(clean);
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
  return () => observer.disconnect();
}

export function mountMobileActionBar(options = {}, handlers = {}) {
  injectStyle(BAR_CSS, BAR_STYLE_ID);
  document.getElementById(BAR_ID)?.remove();

  const isLegacyPaper = typeof options?.questionCount === 'number' && !options.host;
  const config = isLegacyPaper ? { questionCount: options.questionCount, host: 'mobile' } : options;
  const questionCount = Number(config.questionCount) || 0;
  const isPc = config.host === 'pc';
  let interceptEnabled = config.interceptEnabled !== false;

  const root = document.createElement('div');
  root.id = BAR_ID;
  if (isPc) root.classList.add('xkw-dock-pc');

  const expandBtn = document.createElement('button');
  expandBtn.type = 'button';
  expandBtn.className = 'xkw-dock-expand-btn';
  expandBtn.setAttribute('aria-label', '展开工具栏');
  expandBtn.innerHTML = ICON_STUDIO;
  expandBtn.addEventListener('click', () => root.classList.remove('xkw-collapsed'));

  const mainBtn = document.createElement('button');
  mainBtn.type = 'button';
  mainBtn.className = 'xkw-dock-btn xkw-btn-primary xkw-dock-expanded';
  mainBtn.innerHTML = ICON_STUDIO;
  const labelSpan = document.createElement('span');
  labelSpan.textContent = '排版预览';
  mainBtn.append(labelSpan);
  if (questionCount > 0) {
    const badgeSpan = document.createElement('span');
    badgeSpan.className = 'xkw-fab-badge';
    badgeSpan.textContent = String(questionCount);
    mainBtn.append(badgeSpan);
  }
  mainBtn.addEventListener('click', () => handlers.onOpenStudio?.());

  const wordBtn = document.createElement('button');
  wordBtn.type = 'button';
  wordBtn.className = 'xkw-dock-btn xkw-btn-word xkw-dock-expanded';
  wordBtn.innerHTML = `${ICON_DOCX}<span>DOCX</span>`;
  wordBtn.title = '导出 Word (.docx)';
  wordBtn.addEventListener('click', () => handlers.onExportWord?.());

  const mdBtn = document.createElement('button');
  mdBtn.type = 'button';
  mdBtn.className = 'xkw-dock-btn xkw-dock-expanded';
  mdBtn.textContent = 'MD';
  mdBtn.title = '导出 Markdown';
  mdBtn.addEventListener('click', () => handlers.onExportMarkdown?.());

  const interceptBtn = document.createElement('button');
  interceptBtn.type = 'button';
  interceptBtn.className = `xkw-dock-btn xkw-btn-intercept xkw-dock-expanded${interceptEnabled ? ' is-on' : ''}`;
  const dot = document.createElement('span');
  dot.className = 'xkw-dock-dot';
  const interceptLabel = document.createElement('span');
  interceptLabel.textContent = '接管';
  interceptBtn.append(dot, interceptLabel);
  interceptBtn.title = '接管原生下载按钮';
  interceptBtn.addEventListener('click', () => {
    interceptEnabled = !interceptEnabled;
    interceptBtn.classList.toggle('is-on', interceptEnabled);
    handlers.onToggleIntercept?.(interceptEnabled);
  });

  const collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'xkw-dock-btn xkw-dock-collapse xkw-dock-expanded';
  collapseBtn.setAttribute('aria-label', '收起工具栏');
  collapseBtn.textContent = '−';
  collapseBtn.addEventListener('click', () => root.classList.add('xkw-collapsed'));

  const elements = [expandBtn, mainBtn, wordBtn, mdBtn, interceptBtn];
  if (isPc && handlers.onOpenMobile) {
    const mobileBtn = document.createElement('button');
    mobileBtn.type = 'button';
    mobileBtn.className = 'xkw-dock-btn xkw-btn-mobile-hide xkw-dock-expanded';
    mobileBtn.innerHTML = `${ICON_MOBILE}<span>移动版</span>`;
    mobileBtn.title = '前往 mzujuan';
    mobileBtn.addEventListener('click', () => handlers.onOpenMobile?.());
    elements.push(mobileBtn);
  }
  elements.push(collapseBtn);

  root.append(...elements);
  document.body.appendChild(root);
  return root;
}

export function unmountMobileActionBar() {
  document.getElementById(BAR_ID)?.remove();
}
