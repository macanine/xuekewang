import { LAYOUT_PRESETS } from '../config/constants.js';
import { applyCjkLatinSpacing, paginateDocument, scaleFormulaSvgs } from './pagination.js';

const PAPER_WIDTH_PX = 210 * (96 / 25.4);
const PAPER_HEIGHT_PX = 297 * (96 / 25.4);
const ZOOM_STEPS = [0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];

function bootstrapStudio() {
  const stateNode = document.getElementById('xkw-studio-state');
  if (!stateNode) return;

  const initialState = JSON.parse(stateNode.textContent || '{}');
  const settings = { ...(initialState.settings || {}) };
  const blockEdits = { ...(settings.documentEdits || {}) };

  const sourceContent = document.getElementById('source-content');
  const paperContainer = document.getElementById('paper-container');
  const pageViewport = document.getElementById('page-viewport');
  const pageCountEl = document.getElementById('preview-page-count');
  const zoomValueEl = document.getElementById('zoom-value');
  const editorToggleBtn = document.getElementById('editor-toggle');
  const editorResizeHandle = document.getElementById('editor-resize-handle');
  const questionToolbar = document.getElementById('question-float-toolbar');
  const questionLabelEl = document.getElementById('question-toolbar-label');
  const questionLineCountEl = document.getElementById('question-line-count');

  let activeBlockId = '';
  let currentScale = 1;
  let saveTimer = 0;
  let renderFrame = 0;

  function notifyHost(payload) {
    window.parent.postMessage(payload, '*');
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      notifyHost({
        type: 'xkw:saveSettings',
        settings: { ...settings, documentEdits: blockEdits },
      });
    }, 220);
  }

  function requestRebuild() {
    notifyHost({
      type: 'xkw:rebuild',
      settings: { ...settings, documentEdits: blockEdits },
    });
  }

  function applyCssVars() {
    const root = document.documentElement.style;
    const [top, right, bottom, left] = String(settings.pageMargins || '18,15,22,15')
      .split(',')
      .map((val) => Math.max(8, Math.min(55, Number(val) || 15)));

    root.setProperty('--doc-font', settings.font);
    root.setProperty('--doc-size', settings.size);
    root.setProperty('--doc-line-height', String(settings.lineHeight));
    root.setProperty('--title-size', settings.titleSize);
    root.setProperty('--margin-top', `${top}mm`);
    root.setProperty('--margin-right', `${right}mm`);
    root.setProperty('--margin-bottom', `${bottom}mm`);
    root.setProperty('--margin-left', `${left}mm`);
    root.setProperty('--question-spacing', `${Number(settings.questionSpacing) || 10}px`);
    root.setProperty('--paragraph-spacing', `${Number(settings.paragraphSpacing) || 8}px`);
    root.setProperty('--number-gap', `${Number(settings.numberGap) || 0.55}em`);
    root.setProperty('--content-align', settings.contentAlign === 'justify' ? 'justify' : 'left');
    root.setProperty('--answer-row-height', `${Number(settings.answerRowHeight) || 1.8}em`);
    root.setProperty('--page-gap', `${Number(settings.pageGap) || 20}px`);
    root.setProperty('--page-font', settings.pageFont || settings.font);
    root.setProperty('--page-size', settings.pageSize || '12px');
    root.setProperty('--page-weight', settings.pageBold ? '700' : '400');
    root.setProperty('--editor-width', `${Math.max(280, Math.min(520, Number(settings.editorPanelWidth) || 340))}px`);

    document.body.classList.toggle('hide-page-numbers', !settings.showPageNumber);

    const titleNode = sourceContent.querySelector('[data-document-title="true"]');
    if (titleNode) {
      titleNode.textContent = settings.title || '';
      titleNode.style.display = settings.title ? '' : 'none';
    }

    scaleFormulaSvgs(sourceContent, parseFloat(settings.size) || 16);
  }

  function computeAutoScale() {
    const isNarrow = window.innerWidth <= 820;
    const horizontalPad = isNarrow ? 20 : 48;
    const viewportWidth = Math.max(260, pageViewport.clientWidth - horizontalPad);
    const gap = Number(settings.pageGap) || 20;
    const columns = settings.previewLayout === 'double' && viewportWidth > 760 ? 2 : 1;
    const needed = columns * PAPER_WIDTH_PX + (columns - 1) * gap;
    return Math.max(0.28, Math.min(1.25, viewportWidth / needed));
  }

  function applyViewScale() {
    const isSingle = settings.previewLayout === 'single';
    paperContainer.classList.toggle('layout-single', isSingle);

    document.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.layout === settings.previewLayout);
    });

    currentScale = settings.previewZoom === 'auto'
      ? computeAutoScale()
      : Math.max(0.3, Math.min(2, Number(settings.previewZoom) || 1));

    if (zoomValueEl) {
      zoomValueEl.textContent = settings.previewZoom === 'auto'
        ? `自动 ${Math.round(currentScale * 100)}%`
        : `${Math.round(currentScale * 100)}%`;
    }

    const scaledW = `${(PAPER_WIDTH_PX * currentScale).toFixed(1)}px`;
    const scaledH = `${(PAPER_HEIGHT_PX * currentScale).toFixed(1)}px`;

    paperContainer.querySelectorAll('.paper-shell').forEach((shell) => {
      shell.style.width = scaledW;
      shell.style.height = scaledH;
      const paper = shell.querySelector('.paper');
      if (paper) {
        paper.style.transform = `scale(${currentScale})`;
      }
    });

    positionQuestionToolbar();
  }

  function renderPages() {
    applyCssVars();
    paginateDocument({
      sourceRoot: sourceContent,
      paperContainer,
      blockEdits,
      onPageCount(total) {
        if (pageCountEl) pageCountEl.textContent = `共 ${total} 页`;
      },
    });
    scaleFormulaSvgs(paperContainer, parseFloat(settings.size) || 16);
    bindQuestionInteractions();
    applyViewScale();
  }

  function scheduleRender() {
    cancelAnimationFrame(renderFrame);
    renderFrame = requestAnimationFrame(renderPages);
  }

  function hideQuestionToolbar() {
    activeBlockId = '';
    questionToolbar.classList.remove('visible');
    paperContainer.querySelectorAll('.q-wrapper.active-block').forEach((el) => el.classList.remove('active-block'));
  }

  function updateQuestionToolbarState() {
    if (!activeBlockId) {
      questionToolbar.classList.remove('visible');
      return;
    }
    const edit = blockEdits[activeBlockId] || { lines: 0, breakBefore: false, breakAfter: false };
    const block = paperContainer.querySelector(`.q-wrapper[data-block-id="${CSS.escape(activeBlockId)}"]`);
    if (!block) {
      hideQuestionToolbar();
      return;
    }
    questionLabelEl.textContent = block.dataset.blockLabel || activeBlockId;
    questionLineCountEl.textContent = `${edit.lines || 0} 行`;
    questionToolbar.querySelector('[data-qaction="break-before"]')?.classList.toggle('active', Boolean(edit.breakBefore));
    questionToolbar.querySelector('[data-qaction="break-after"]')?.classList.toggle('active', Boolean(edit.breakAfter));
    questionToolbar.classList.add('visible');
    positionQuestionToolbar();
  }

  function positionQuestionToolbar() {
    if (!activeBlockId || !questionToolbar.classList.contains('visible')) return;
    const block = paperContainer.querySelector(`.q-wrapper[data-block-id="${CSS.escape(activeBlockId)}"]`);
    if (!block) return;
    const rect = block.getBoundingClientRect();
    const tbRect = questionToolbar.getBoundingClientRect();
    const top = Math.max(58, rect.top - tbRect.height - 8);
    const left = Math.max(12, Math.min(window.innerWidth - tbRect.width - 12, rect.left));
    questionToolbar.style.top = `${top}px`;
    questionToolbar.style.left = `${left}px`;
  }

  function bindQuestionInteractions() {
    paperContainer.querySelectorAll('.q-wrapper').forEach((wrapper) => {
      const id = wrapper.dataset.blockId || '';
      if (id && id === activeBlockId) wrapper.classList.add('active-block');
      wrapper.addEventListener('click', (event) => {
        event.stopPropagation();
        paperContainer.querySelectorAll('.q-wrapper.active-block').forEach((el) => el.classList.remove('active-block'));
        activeBlockId = id;
        paperContainer
          .querySelectorAll(`.q-wrapper[data-block-id="${CSS.escape(id)}"]`)
          .forEach((el) => el.classList.add('active-block'));
        updateQuestionToolbarState();
      });
    });
  }

  function mutateActiveBlock(action) {
    if (!activeBlockId) return;
    const edit = {
      lines: 0,
      breakBefore: false,
      breakAfter: false,
      ...(blockEdits[activeBlockId] || {}),
    };
    if (action === 'add-line') edit.lines = Math.min(24, edit.lines + 1);
    if (action === 'add-4') edit.lines = Math.min(24, edit.lines + 4);
    if (action === 'remove-line') edit.lines = Math.max(0, edit.lines - 1);
    if (action === 'break-before') edit.breakBefore = !edit.breakBefore;
    if (action === 'break-after') edit.breakAfter = !edit.breakAfter;
    if (action === 'clear') {
      delete blockEdits[activeBlockId];
    } else {
      blockEdits[activeBlockId] = edit;
    }
    scheduleSave();
    renderPages();
    updateQuestionToolbarState();
  }

  function setEditorTab(tab) {
    settings.editorPanelTab = tab;
    document.querySelectorAll('[data-editor-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.editorTab === tab);
    });
    document.querySelectorAll('[data-editor-pane]').forEach((pane) => {
      pane.hidden = pane.dataset.editorPane !== tab;
    });
    scheduleSave();
  }

  function setEditorOpen(open) {
    settings.editorOpen = Boolean(open);
    document.body.classList.toggle('editor-open', settings.editorOpen);
    editorToggleBtn?.classList.toggle('active', settings.editorOpen);
    applyViewScale();
    scheduleSave();
  }

  function syncControlsFromSettings() {
    const [top, right, bottom, left] = String(settings.pageMargins || '18,15,22,15').split(',');
    const map = {
      'setting-mode': settings.mode,
      'setting-formula-mode': settings.formulaMode,
      'setting-title': settings.title,
      'setting-title-size': settings.titleSize,
      'setting-spacing': settings.questionSpacing,
      'setting-font': settings.font,
      'setting-size': settings.size,
      'setting-line-height': settings.lineHeight,
      'setting-paragraph-spacing': settings.paragraphSpacing,
      'setting-align': settings.contentAlign,
      'setting-number-gap': settings.numberGap,
      'setting-margin-top': top || '18',
      'setting-margin-right': right || '15',
      'setting-margin-bottom': bottom || '22',
      'setting-margin-left': left || '15',
      'setting-answer-row-height': settings.answerRowHeight,
      'setting-page-gap': settings.pageGap,
      'setting-page-font': settings.pageFont,
      'setting-page-size': settings.pageSize,
      'setting-intercept-action': settings.interceptAction || 'studio',
    };
    for (const [id, val] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) el.value = String(val ?? '');
    }
    const chkParse = document.getElementById('setting-include-parse');
    if (chkParse) chkParse.checked = settings.includeParse !== false;
    const chkPageNum = document.getElementById('setting-page-number');
    if (chkPageNum) chkPageNum.checked = settings.showPageNumber !== false;
    const chkPageBold = document.getElementById('setting-page-bold');
    if (chkPageBold) chkPageBold.checked = Boolean(settings.pageBold);
    const chkIntercept = document.getElementById('setting-intercept-download');
    if (chkIntercept) chkIntercept.checked = settings.interceptNativeDownload !== false;

    document.querySelectorAll('[data-layout-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.layoutPreset === settings.layoutPreset);
    });
  }

  function bindControls() {
    document.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.previewLayout = btn.dataset.layout;
        applyViewScale();
        scheduleSave();
      });
    });

    document.querySelectorAll('[data-zoom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.zoom;
        if (action === 'auto') {
          settings.previewZoom = 'auto';
        } else {
          const idx = ZOOM_STEPS.findIndex((step) => step >= currentScale - 0.01);
          const nextIdx = action === 'in'
            ? Math.min(ZOOM_STEPS.length - 1, (idx === -1 ? ZOOM_STEPS.length - 1 : idx) + 1)
            : Math.max(0, (idx === -1 ? ZOOM_STEPS.length - 1 : idx) - 1);
          settings.previewZoom = String(ZOOM_STEPS[nextIdx]);
        }
        applyViewScale();
        scheduleSave();
      });
    });

    pageViewport.addEventListener(
      'wheel',
      (event) => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        const delta = event.deltaY < 0 ? 0.08 : -0.08;
        const next = Math.max(0.35, Math.min(2, currentScale + delta));
        settings.previewZoom = next.toFixed(2);
        applyViewScale();
        scheduleSave();
      },
      { passive: false },
    );

    pageViewport.addEventListener('scroll', positionQuestionToolbar);
    pageViewport.addEventListener('click', () => hideQuestionToolbar());
    window.addEventListener('resize', applyViewScale);

    editorToggleBtn?.addEventListener('click', () => setEditorOpen(!settings.editorOpen));
    document.getElementById('editor-close')?.addEventListener('click', () => setEditorOpen(false));
    document.getElementById('editor-backdrop')?.addEventListener('click', () => setEditorOpen(false));
    document.getElementById('btn-print')?.addEventListener('click', () => window.print());
    document.getElementById('btn-close')?.addEventListener('click', () => notifyHost({ type: 'xkw:close' }));

    const exportActions = [
      ['btn-export-word', 'xkw:exportWord'],
      ['panel-export-word', 'xkw:exportWord'],
      ['panel-copy-word', 'xkw:copyWord'],
      ['btn-export-md', 'xkw:exportMarkdown'],
      ['panel-export-md', 'xkw:exportMarkdown'],
      ['panel-copy-md', 'xkw:copyMarkdown'],
    ];
    exportActions.forEach(([id, msgType]) => {
      document.getElementById(id)?.addEventListener('click', () => {
        notifyHost({ type: msgType, settings: { ...settings, documentEdits: blockEdits } });
      });
    });

    document.querySelectorAll('[data-editor-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setEditorTab(btn.dataset.editorTab));
    });

    questionToolbar.querySelectorAll('[data-qaction]').forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        mutateActiveBlock(btn.dataset.qaction);
      });
    });

    const rebuildIds = ['setting-mode', 'setting-formula-mode', 'setting-include-parse'];
    rebuildIds.forEach((id) => {
      document.getElementById(id)?.addEventListener('change', (event) => {
        const el = event.target;
        if (id === 'setting-mode') settings.mode = el.value;
        if (id === 'setting-formula-mode') settings.formulaMode = el.value;
        if (id === 'setting-include-parse') settings.includeParse = el.checked;
        requestRebuild();
      });
    });

    const liveBindings = [
      ['setting-title', 'title', 'input'],
      ['setting-title-size', 'titleSize', 'change'],
      ['setting-spacing', 'questionSpacing', 'input'],
      ['setting-font', 'font', 'change'],
      ['setting-size', 'size', 'change'],
      ['setting-line-height', 'lineHeight', 'change'],
      ['setting-paragraph-spacing', 'paragraphSpacing', 'input'],
      ['setting-align', 'contentAlign', 'change'],
      ['setting-number-gap', 'numberGap', 'input'],
      ['setting-answer-row-height', 'answerRowHeight', 'input'],
      ['setting-page-gap', 'pageGap', 'input'],
      ['setting-page-font', 'pageFont', 'change'],
      ['setting-page-size', 'pageSize', 'change'],
    ];
    liveBindings.forEach(([id, key, eventName]) => {
      document.getElementById(id)?.addEventListener(eventName, (event) => {
        settings[key] = event.target.value;
        scheduleSave();
        scheduleRender();
      });
    });

    const marginIds = ['setting-margin-top', 'setting-margin-right', 'setting-margin-bottom', 'setting-margin-left'];
    marginIds.forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => {
        settings.pageMargins = marginIds
          .map((mId) => document.getElementById(mId)?.value || '15')
          .join(',');
        settings.layoutPreset = 'custom';
        scheduleSave();
        scheduleRender();
      });
    });

    document.getElementById('setting-page-number')?.addEventListener('change', (event) => {
      settings.showPageNumber = event.target.checked;
      applyCssVars();
      scheduleSave();
    });
    document.getElementById('setting-page-bold')?.addEventListener('change', (event) => {
      settings.pageBold = event.target.checked;
      applyCssVars();
      scheduleSave();
    });
    document.getElementById('setting-intercept-download')?.addEventListener('change', (event) => {
      settings.interceptNativeDownload = event.target.checked;
      scheduleSave();
    });
    document.getElementById('setting-intercept-action')?.addEventListener('change', (event) => {
      settings.interceptAction = event.target.value === 'docx' ? 'docx' : 'studio';
      scheduleSave();
    });

    document.querySelectorAll('[data-layout-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.layoutPreset;
        const preset = LAYOUT_PRESETS[key];
        if (!preset) return;
        Object.assign(settings, preset.settings, { layoutPreset: key });
        syncControlsFromSettings();
        scheduleSave();
        scheduleRender();
      });
    });

    document.getElementById('editor-reset')?.addEventListener('click', () => {
      Object.assign(settings, LAYOUT_PRESETS.exam.settings, { layoutPreset: 'exam' });
      syncControlsFromSettings();
      scheduleSave();
      scheduleRender();
    });

    // Resizable drawer
    let dragging = false;
    editorResizeHandle?.addEventListener('mousedown', (event) => {
      event.preventDefault();
      dragging = true;
    });
    window.addEventListener('mousemove', (event) => {
      if (!dragging) return;
      const width = Math.max(280, Math.min(520, window.innerWidth - event.clientX));
      settings.editorPanelWidth = String(Math.round(width));
      document.documentElement.style.setProperty('--editor-width', `${Math.round(width)}px`);
      applyViewScale();
    });
    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      scheduleSave();
    });
  }

  applyCjkLatinSpacing(sourceContent);
  syncControlsFromSettings();
  bindControls();
  setEditorTab(settings.editorPanelTab || 'document');
  setEditorOpen(window.innerWidth > 900 && settings.editorOpen !== false);
  renderPages();

  // Re-run pagination after images settle
  const imgs = Array.from(sourceContent.querySelectorAll('img'));
  let pending = imgs.filter((img) => !img.complete).length;
  if (pending > 0) {
    const onSettled = () => {
      pending -= 1;
      if (pending <= 0) scheduleRender();
    };
    imgs.forEach((img) => {
      if (!img.complete) {
        img.addEventListener('load', onSettled, { once: true });
        img.addEventListener('error', onSettled, { once: true });
      }
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapStudio);
} else {
  bootstrapStudio();
}
