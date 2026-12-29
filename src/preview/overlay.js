import { loadSettings, saveSettings } from '../config/storage.js';
import { downloadDocxDocument } from '../exporter/docx.js';
import { copyMarkdownText, downloadMarkdownDocument } from '../exporter/markdown.js';
import { copyWordRichText } from '../exporter/word.js';
import { showToast } from '../ui/toast.js';
import { buildPreviewDocumentHtml } from './template.js';

const OVERLAY_ID = 'xkw-preview-overlay';

export class PreviewOverlayController {
  constructor(studioScriptCode = '') {
    this.studioScriptCode = studioScriptCode;
    this.currentPaper = null;
    this.isExportingDocx = false;
    this.boundMessageHandler = (event) => this.handleMessage(event);
    window.addEventListener('message', this.boundMessageHandler);
  }

  open(paper, overrides = {}) {
    if (!paper || !paper.questionCount) {
      showToast('未检测到试卷数据');
      return;
    }
    this.currentPaper = paper;
    const settings = loadSettings({
      title: paper.title,
      ...overrides,
    });
    saveSettings(settings);

    const htmlContent = buildPreviewDocumentHtml(paper, settings, this.studioScriptCode);
    this.mountIframe(htmlContent);
  }

  mountIframe(htmlContent) {
    document.getElementById(OVERLAY_ID)?.remove();

    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;background:rgba(0,0,0,0.85);z-index:2147483600;';

    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width:100%;height:100%;border:none;display:block;background:#3f444c;';
    iframe.srcdoc = htmlContent;

    overlay.appendChild(iframe);
    document.body.appendChild(overlay);
  }

  close() {
    document.getElementById(OVERLAY_ID)?.remove();
  }

  destroy() {
    this.close();
    window.removeEventListener('message', this.boundMessageHandler);
  }

  async handleMessage(event) {
    const data = event?.data;
    if (!data || typeof data.type !== 'string' || !data.type.startsWith('xkw:')) return;

    if (data.type === 'xkw:close') {
      this.close();
      return;
    }

    if (data.type === 'xkw:saveSettings') {
      saveSettings(data.settings || {});
      return;
    }

    if (data.type === 'xkw:rebuild' && this.currentPaper) {
      this.open(this.currentPaper, data.settings || {});
      return;
    }

    if (!this.currentPaper) return;
    const mergedSettings = loadSettings({ title: this.currentPaper.title, ...(data.settings || {}) });

    if (data.type === 'xkw:exportWord') {
      if (this.isExportingDocx) {
        showToast('正在生成 .docx…');
        return;
      }
      this.isExportingDocx = true;
      showToast('正在生成 .docx…', 15000);
      try {
        const stats = await downloadDocxDocument(this.currentPaper, mergedSettings, {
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
        this.isExportingDocx = false;
      }
    } else if (data.type === 'xkw:copyWord') {
      const ok = await copyWordRichText(this.currentPaper, mergedSettings);
      showToast(ok ? '已复制 Word 富文本' : '复制失败');
    } else if (data.type === 'xkw:exportMarkdown') {
      downloadMarkdownDocument(this.currentPaper, mergedSettings);
      showToast('已导出 Markdown');
    } else if (data.type === 'xkw:copyMarkdown') {
      const ok = await copyMarkdownText(this.currentPaper, mergedSettings);
      showToast(ok ? '已复制 Markdown' : '复制失败');
    }
  }
}
