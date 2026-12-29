const PC_DOWNLOAD_SELECTOR = '[data-btn-type="paperDownload"], .btnTestDown, a[title="试卷下载"]';
const MOBILE_DOWNLOAD_TEXT_REGEX = /^(?:下载试卷|试卷下载|立即下载|导出试卷)$/;

function isInsideStudioUi(element) {
  return Boolean(element?.closest?.('[id^="xkw-"], .xkw-dock, #xkw-preview-overlay'));
}

export function matchNativeDownloadTrigger(target, hostname = '') {
  if (!target || typeof target.closest !== 'function' || isInsideStudioUi(target)) {
    return null;
  }

  const pcMatch = target.closest(PC_DOWNLOAD_SELECTOR);
  if (pcMatch && !isInsideStudioUi(pcMatch)) {
    return pcMatch;
  }

  const linkMatch = target.closest('a[href*="/downloadsetting/"], a[href*="/dialog/downloadword"]');
  if (linkMatch && !isInsideStudioUi(linkMatch)) {
    return linkMatch;
  }

  if (String(hostname).toLowerCase().includes('mzujuan')) {
    const clickable = target.closest('button, a, [role="button"], .btn, .van-button, .download-btn, .footer-btn, div');
    if (clickable && !isInsideStudioUi(clickable)) {
      const text = (clickable.textContent || '').replace(/\s+/g, '').trim();
      if (text.length > 0 && text.length <= 8 && MOBILE_DOWNLOAD_TEXT_REGEX.test(text)) {
        return clickable;
      }
    }
  }

  return null;
}

export function installDownloadInterceptor({ isEnabled, onIntercept, doc = globalThis.document, win = globalThis.window } = {}) {
  if (!doc) return () => {};

  const handleClick = (event) => {
    if (typeof isEnabled === 'function' && !isEnabled()) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const trigger = matchNativeDownloadTrigger(event.target, win?.location?.hostname || '');
    if (!trigger) return;

    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === 'function') {
      event.stopImmediatePropagation();
    }
    onIntercept?.({ trigger, event });
  };

  doc.addEventListener('click', handleClick, true);
  return () => {
    doc.removeEventListener('click', handleClick, true);
  };
}
