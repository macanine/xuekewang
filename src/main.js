import { loadSettings, saveSettings } from './config/storage.js';
import {
  crawlCurrentMobilePaper,
  installDownloadInterceptor,
  observeSpaNavigation,
  resolveCurrentPaperMultiStrategy,
} from './crawler/index.js';
import { downloadDocxDocument, downloadMarkdownDocument } from './exporter/index.js';
import { PreviewOverlayController } from './preview/overlay.js';
import {
  initPcRedirectGuide,
  installMobileAntiPcRedirectHook,
  isMobileHost,
  isPcHost,
  resolveMobileTargetUrl,
} from './router/index.js';
import { hideToast, mountMobileActionBar, showToast, startMobileAdCleaner, unmountMobileActionBar } from './ui/index.js';

/* global __STUDIO_CLIENT_CODE__ */
const STUDIO_CLIENT_CODE = typeof __STUDIO_CLIENT_CODE__ === 'string' ? __STUDIO_CLIENT_CODE__ : '';

function bootstrapStudioApp(hostMode) {
  const isMobile = hostMode === 'mobile';
  const stopAdCleaner = isMobile ? startMobileAdCleaner() : () => {};
  const previewController = new PreviewOverlayController(STUDIO_CLIENT_CODE);
  let isExportingDocx = false;
  let isResolvingPaper = false;

  const resolvePaper = async () => {
    if (isResolvingPaper) {
      showToast('正在加载试卷数据…');
      return null;
    }
    const quick = isMobile ? crawlCurrentMobilePaper(window, document) : null;
    if (quick && quick.questionCount > 0 && quick.source !== 'dom-fallback') {
      return quick;
    }
    isResolvingPaper = true;
    showToast('正在通过协议获取完整试卷…', 10000);
    try {
      const resolved = await resolveCurrentPaperMultiStrategy(window, document);
      if (!resolved || !resolved.questionCount) {
        showToast('未检测到试卷数据');
        return null;
      }
      if (resolved.protocolWarning === 'WAF_SLIDER_REQUIRED') {
        showToast('协议暂需验证，点「移动版」可稳定获取完整原生公式与解析', 4000);
      } else {
        hideToast();
      }
      return resolved;
    } catch (err) {
      showToast(err?.message || '加载试卷失败', 3600);
      return null;
    } finally {
      isResolvingPaper = false;
    }
  };

  const openStudio = async () => {
    const paper = await resolvePaper();
    if (!paper) return;
    previewController.open(paper);
  };

  const exportWord = async () => {
    if (isExportingDocx) {
      showToast('正在生成 .docx…');
      return;
    }
    const paper = await resolvePaper();
    if (!paper) return;
    isExportingDocx = true;
    const settings = loadSettings({ title: paper.title });
    showToast('正在生成 .docx…', 15000);
    try {
      const stats = await downloadDocxDocument(paper, settings, {
        onProgress({ completed, total }) {
          if (total > 0 && (completed === total || completed % 5 === 0)) {
            showToast(`正在生成 .docx ${completed}/${total}`, 15000);
          }
        },
      });
      const sizeKb = (stats.sizeBytes / 1024).toFixed(1);
      showToast(`已导出 .docx · ${sizeKb} KB`, 3200);
    } catch (err) {
      showToast(`导出失败：${err?.message || '请重试'}`, 4000);
    } finally {
      isExportingDocx = false;
    }
  };

  const exportMarkdown = async () => {
    const paper = await resolvePaper();
    if (!paper) return;
    const settings = loadSettings({ title: paper.title });
    downloadMarkdownDocument(paper, settings);
    showToast('已导出 Markdown');
  };

  const stopInterceptor = installDownloadInterceptor({
    isEnabled: () => loadSettings().interceptNativeDownload !== false,
    onIntercept() {
      const currentSettings = loadSettings();
      showToast('已接管试卷下载');
      if (currentSettings.interceptAction === 'docx') {
        exportWord();
      } else {
        openStudio();
      }
    },
  });

  const mountForCurrentPaper = () => {
    const currentSettings = loadSettings();
    const { targetUrl, isPaper } = resolveMobileTargetUrl(window.location.href, document);

    if (!isMobile && !isPaper) {
      unmountMobileActionBar();
      initPcRedirectGuide();
      return;
    }

    if (!isMobile && isPaper && currentSettings.autoRedirectMobile && targetUrl) {
      window.location.replace(targetUrl);
      return;
    }

    const localPaper = isMobile ? crawlCurrentMobilePaper(window, document) : null;
    if (isMobile && (!localPaper || localPaper.questionCount === 0) && !isPaper) {
      unmountMobileActionBar();
      return;
    }

    const questionCount =
      localPaper?.questionCount || document.querySelectorAll('.exam-item__cnt').length || 0;

    mountMobileActionBar(
      {
        host: hostMode,
        questionCount,
        interceptEnabled: currentSettings.interceptNativeDownload !== false,
      },
      {
        onOpenStudio: openStudio,
        onExportWord: exportWord,
        onExportMarkdown: exportMarkdown,
        onToggleIntercept(nextEnabled) {
          saveSettings({ interceptNativeDownload: nextEnabled });
          showToast(nextEnabled ? '已开启下载接管' : '已关闭下载接管');
        },
        onOpenMobile: !isMobile && targetUrl ? () => { window.location.href = targetUrl; } : null,
      },
    );
  };

  mountForCurrentPaper();
  setTimeout(mountForCurrentPaper, 600);
  const stopSpa = observeSpaNavigation(() => {
    mountForCurrentPaper();
    setTimeout(mountForCurrentPaper, 500);
  });

  return () => {
    stopAdCleaner();
    stopInterceptor();
    stopSpa();
    previewController.destroy();
    unmountMobileActionBar();
  };
}

function bootstrap() {
  if (typeof window.__XKW_STUDIO_CLEANUP__ === 'function') {
    try {
      window.__XKW_STUDIO_CLEANUP__();
    } catch {
      // ignore cleanup error
    }
  }
  const hostname = window.location.hostname;
  if (isPcHost(hostname)) {
    window.__XKW_STUDIO_CLEANUP__ = bootstrapStudioApp('pc');
    return;
  }
  if (isMobileHost(hostname)) {
    window.__XKW_STUDIO_CLEANUP__ = bootstrapStudioApp('mobile');
  }
}

if (document.readyState === 'loading') {
  if (isMobileHost(window.location.hostname)) {
    installMobileAntiPcRedirectHook();
  }
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  if (isMobileHost(window.location.hostname)) {
    installMobileAntiPcRedirectHook();
  }
  bootstrap();
}
