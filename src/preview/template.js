import {
  FONT_OPTIONS,
  FORMULA_MODES,
  LAYOUT_PRESETS,
  LINE_HEIGHT_OPTIONS,
  PRINT_MODES,
  SIZE_OPTIONS,
} from '../config/constants.js';
import { escapeHtmlAttr, escapeXmlText } from '../formula/decoder.js';
import { buildPreviewContentHtml } from './document-builder.js';
import { buildPreviewStyles } from './styles.js';

function renderOptions(list, valueKey = 'value', labelKey = 'label') {
  return list
    .map((item) => {
      const val = typeof item === 'string' ? item : item[valueKey];
      const label = typeof item === 'string' ? item : item[labelKey];
      return `<option value="${escapeHtmlAttr(val)}">${escapeXmlText(label)}</option>`;
    })
    .join('');
}

export function buildPreviewDocumentHtml(paper, settings, studioScriptCode = '') {
  const contentHtml = buildPreviewContentHtml(paper, settings);
  const stylesCss = buildPreviewStyles(settings);
  const stateJson = JSON.stringify({
    settings,
    paperMeta: {
      paperId: paper.paperId,
      bankId: paper.bankId,
      title: paper.title,
      questionCount: paper.questionCount,
      formulaStats: paper.formulaStats,
    },
  }).replace(/</g, '\\u003c');

  const presetButtons = Object.entries(LAYOUT_PRESETS)
    .map(
      ([key, preset]) =>
        `<button type="button" class="preset-btn" data-layout-preset="${escapeHtmlAttr(key)}">` +
        `<span>${escapeXmlText(preset.label)}</span>` +
        `</button>`,
    )
    .join('');

  const safeScript = String(studioScriptCode).replace(/<\/script/gi, '<\\/script');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeXmlText(settings.title || paper.title || 'A4 试卷排版预览')}</title>
  <style>${stylesCss}</style>
</head>
<body>
  <div class="preview-toolbar" role="toolbar" aria-label="试卷排版工具栏">
    <div class="toolbar-group toolbar-group-left">
      <div class="toolbar-segment toolbar-group-layout" role="group" aria-label="页面排布">
        <button type="button" class="tb-btn" data-layout="single">单页</button>
        <button type="button" class="tb-btn" data-layout="double">双页</button>
      </div>
      <span class="preview-page-count" id="preview-page-count">排版中…</span>
    </div>
    <div class="toolbar-group toolbar-group-zoom">
      <div class="toolbar-segment" role="group" aria-label="缩放">
        <button type="button" class="tb-btn" data-zoom="out" title="缩小">−</button>
        <button type="button" class="tb-btn" id="zoom-value" data-zoom="auto" title="自动适应">自动</button>
        <button type="button" class="tb-btn" data-zoom="in" title="放大">+</button>
      </div>
    </div>
    <div class="toolbar-group toolbar-group-right">
      <button type="button" class="tb-btn tb-btn-accent" id="btn-export-word" title="导出 Word">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.5L9.5 0H4Zm5 1.5L12.5 5H9.5a.5.5 0 0 1-.5-.5V1.5ZM4.6 7.5h1.2l.8 3.2.9-3.2h1l.9 3.2.8-3.2h1.2l-1.4 5h-1.1l-.9-3.1-.9 3.1H6l-1.4-5Z"/></svg>
        <span>DOCX</span>
      </button>
      <button type="button" class="tb-btn tb-btn-md-quick" id="btn-export-md" title="导出 Markdown">MD</button>
      <button type="button" class="tb-btn" id="editor-toggle" title="排版工具">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M11.5 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM9.05 3a2.5 2.5 0 0 1 4.9 0H16v1h-2.05a2.5 2.5 0 0 1-4.9 0H0V3h9.05ZM4.5 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM2.05 8a2.5 2.5 0 0 1 4.9 0H16v1H6.95a2.5 2.5 0 0 1-4.9 0H0V8h2.05Zm9.45 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm-2.45 1a2.5 2.5 0 0 1 4.9 0H16v1h-2.05a2.5 2.5 0 0 1-4.9 0H0v-1h9.05Z"/></svg>
        <span>排版<span class="tb-label-desktop">工具</span></span>
      </button>
      <button type="button" class="tb-btn tb-btn-primary" id="btn-print" title="打印">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 1a2 2 0 0 0-2 2v2h2V3h6v2h2V3a2 2 0 0 0-2-2H5Zm-1 9h8v5H4v-5Zm1 1v3h6v-3H5ZM2 5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1V9h10v4h1a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H2Z"/></svg>
        <span>打印</span>
      </button>
      <button type="button" class="tb-btn tb-btn-close" id="btn-close" title="关闭">×</button>
    </div>
  </div>

  <div id="source-content">${contentHtml}</div>

  <div class="preview-workspace">
    <main class="page-viewport" id="page-viewport" tabindex="0">
      <div class="paper-container" id="paper-container"></div>
    </main>

    <div class="editor-backdrop" id="editor-backdrop" aria-hidden="true"></div>
    <aside class="editor-panel" id="editor-panel" aria-label="排版与公式工具">
      <div class="editor-sheet-grabber" aria-hidden="true"></div>
      <div class="editor-resize-handle" id="editor-resize-handle"></div>
      <div class="editor-header">
        <div class="editor-title">
          <span>排版工具</span>
        </div>
        <button type="button" class="editor-close-btn" id="editor-close" aria-label="关闭面板">×</button>
      </div>
      <div class="editor-tabs" role="tablist">
        <button type="button" class="editor-tab-btn" data-editor-tab="document">文档</button>
        <button type="button" class="editor-tab-btn" data-editor-tab="page">页面</button>
        <button type="button" class="editor-tab-btn" data-editor-tab="formula">导出</button>
      </div>
      <div class="editor-body">
        <div data-editor-pane="document">
          <section class="editor-section">
            <div class="editor-section-title">内容与解析</div>
            <div class="editor-grid">
              <label class="editor-field wide">打印内容
                <select class="editor-select" id="setting-mode">${renderOptions(PRINT_MODES)}</select>
              </label>
              <label class="editor-check wide">
                <span>包含详细解析</span>
                <input type="checkbox" id="setting-include-parse">
              </label>
              <label class="editor-field wide">试卷标题
                <input class="editor-input" id="setting-title" type="text">
              </label>
              <label class="editor-field">标题字号
                <select class="editor-select" id="setting-title-size">
                  <option value="20px">20px</option>
                  <option value="24px">24px</option>
                  <option value="28px">28px</option>
                  <option value="32px">32px</option>
                </select>
              </label>
              <label class="editor-field">题间距 (px)
                <input class="editor-input" id="setting-spacing" type="number" min="0" max="32" step="1">
              </label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">正文字体与排布</div>
            <div class="editor-grid">
              <label class="editor-field wide">字体
                <select class="editor-select" id="setting-font">${renderOptions(FONT_OPTIONS)}</select>
              </label>
              <label class="editor-field">字号
                <select class="editor-select" id="setting-size">${renderOptions(SIZE_OPTIONS)}</select>
              </label>
              <label class="editor-field">行距
                <select class="editor-select" id="setting-line-height">${renderOptions(LINE_HEIGHT_OPTIONS)}</select>
              </label>
              <label class="editor-field">段间距 (px)
                <input class="editor-input" id="setting-paragraph-spacing" type="number" min="0" max="24" step="1">
              </label>
              <label class="editor-field">对齐
                <select class="editor-select" id="setting-align">
                  <option value="left">左对齐</option>
                  <option value="justify">两端对齐</option>
                </select>
              </label>
              <label class="editor-field wide">题号间距 (em)
                <input class="editor-input" id="setting-number-gap" type="number" min="0.2" max="2" step="0.05">
              </label>
            </div>
          </section>
        </div>

        <div data-editor-pane="page" hidden>
          <section class="editor-section">
            <div class="editor-section-title">常用版式预设</div>
            <div class="editor-presets">${presetButtons}</div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">页边距 (mm)</div>
            <div class="editor-grid">
              <label class="editor-field">上<input class="editor-input" id="setting-margin-top" type="number" min="8" max="55" step="0.5"></label>
              <label class="editor-field">右<input class="editor-input" id="setting-margin-right" type="number" min="8" max="55" step="0.5"></label>
              <label class="editor-field">下<input class="editor-input" id="setting-margin-bottom" type="number" min="8" max="55" step="0.5"></label>
              <label class="editor-field">左<input class="editor-input" id="setting-margin-left" type="number" min="8" max="55" step="0.5"></label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">页码与答题区</div>
            <div class="editor-grid">
              <label class="editor-field">答题行高 (em)<input class="editor-input" id="setting-answer-row-height" type="number" min="1" max="6" step="0.1"></label>
              <label class="editor-field">页面间距 (px)<input class="editor-input" id="setting-page-gap" type="number" min="8" max="48" step="1"></label>
              <label class="editor-check wide"><span>显示页码</span><input type="checkbox" id="setting-page-number"></label>
              <label class="editor-field wide">页码字体<select class="editor-select" id="setting-page-font">${renderOptions(FONT_OPTIONS)}</select></label>
              <label class="editor-field">页码字号
                <select class="editor-select" id="setting-page-size">
                  <option value="10px">10px</option>
                  <option value="12px">12px</option>
                  <option value="14px">14px</option>
                  <option value="16px">16px</option>
                </select>
              </label>
              <label class="editor-check"><span>页码加粗</span><input type="checkbox" id="setting-page-bold"></label>
            </div>
          </section>
        </div>

        <div data-editor-pane="formula" hidden>
          <section class="editor-section">
            <div class="editor-section-title">试卷统计与公式</div>
            <div class="formula-stat-card">
              <div><strong>${paper.questionCount}</strong>总题数</div>
              <div><strong>${paper.formulaStats.mathmlCount}</strong>MathML</div>
              <div><strong>${paper.formulaStats.latexCount}</strong>LaTeX</div>
            </div>
            <div class="editor-grid">
              <label class="editor-field wide">公式渲染引擎
                <select class="editor-select" id="setting-formula-mode">${renderOptions(FORMULA_MODES)}</select>
              </label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">下载接管</div>
            <div class="editor-grid">
              <label class="editor-check wide"><span>接管原生下载按钮</span><input type="checkbox" id="setting-intercept-download"></label>
              <label class="editor-field wide">接管动作
                <select class="editor-select" id="setting-intercept-action">
                  <option value="studio">打开排版预览</option>
                  <option value="docx">直接导出 Word (.docx)</option>
                </select>
              </label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">文档导出</div>
            <button type="button" class="editor-action-btn primary" id="panel-export-word">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.5L9.5 0H4Zm5 1.5L12.5 5H9.5a.5.5 0 0 1-.5-.5V1.5ZM4.6 7.5h1.2l.8 3.2.9-3.2h1l.9 3.2.8-3.2h1.2l-1.4 5h-1.1l-.9-3.1-.9 3.1H6l-1.4-5Z"/></svg>
              <span>下载原生 Word (.docx)</span>
            </button>
            <button type="button" class="editor-action-btn" id="panel-copy-word">复制 Word 富文本</button>
            <button type="button" class="editor-action-btn" id="panel-export-md">下载 Markdown (.md)</button>
            <button type="button" class="editor-action-btn" id="panel-copy-md">复制 Markdown</button>
          </section>
        </div>
      </div>
      <div class="editor-footer">
        <button type="button" class="editor-action-btn" id="editor-reset">恢复默认</button>
      </div>
    </aside>
  </div>

  <div class="question-float-toolbar" id="question-float-toolbar" role="toolbar" aria-label="当前题目排版工具">
    <span class="qtb-label" id="question-toolbar-label">第 1 题</span>
    <button type="button" class="qtb-btn" data-qaction="remove-line" title="减少一行答题空间">−</button>
    <span class="qtb-count" id="question-line-count">0 行</span>
    <button type="button" class="qtb-btn" data-qaction="add-line" title="增加一行答题空间">+</button>
    <button type="button" class="qtb-btn" data-qaction="add-4" title="增加四行答题空间">+4行</button>
    <button type="button" class="qtb-btn" data-qaction="break-before">前分页</button>
    <button type="button" class="qtb-btn" data-qaction="break-after">后分页</button>
    <button type="button" class="qtb-btn danger" data-qaction="clear" title="清除本题排版标记">清除</button>
  </div>

  <script type="application/json" id="xkw-studio-state">${stateJson}</script>
  <script>${safeScript}</script>
</body>
</html>`;
}
