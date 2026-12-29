export function buildPreviewStyles(initialSettings) {
  const margins = String(initialSettings.pageMargins || '18,15,22,15')
    .split(',')
    .map((val) => Number(val));
  const [mTop, mRight, mBottom, mLeft] =
    margins.length === 4 && margins.every((val) => Number.isFinite(val))
      ? margins
      : [18, 15, 22, 15];

  return `
    :root {
      --doc-font: ${initialSettings.font};
      --doc-size: ${initialSettings.size};
      --doc-line-height: ${initialSettings.lineHeight};
      --title-size: ${initialSettings.titleSize};
      --margin-top: ${mTop}mm;
      --margin-right: ${mRight}mm;
      --margin-bottom: ${mBottom}mm;
      --margin-left: ${mLeft}mm;
      --question-spacing: ${Number(initialSettings.questionSpacing) || 10}px;
      --paragraph-spacing: ${Number(initialSettings.paragraphSpacing) || 8}px;
      --number-gap: ${Number(initialSettings.numberGap) || 0.55}em;
      --content-align: ${initialSettings.contentAlign === 'justify' ? 'justify' : 'left'};
      --answer-row-height: ${Number(initialSettings.answerRowHeight) || 1.8}em;
      --page-gap: ${Number(initialSettings.pageGap) || 20}px;
      --page-font: ${initialSettings.pageFont || initialSettings.font};
      --page-size: ${initialSettings.pageSize || '12px'};
      --page-weight: ${initialSettings.pageBold ? '700' : '400'};
      --editor-width: ${Number(initialSettings.editorPanelWidth) || 340}px;
      --toolbar-h: 52px;
    }

    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #1f242d;
      color: #1f2937;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      -webkit-tap-highlight-color: transparent;
    }

    /* Top Toolbar */
    .preview-toolbar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: var(--toolbar-h);
      background: rgba(15, 23, 42, 0.96);
      backdrop-filter: blur(16px) saturate(160%);
      -webkit-backdrop-filter: blur(16px) saturate(160%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      color: #f8fafc;
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 12px;
      padding: 0 16px;
      z-index: 1000;
      box-shadow: 0 4px 18px rgba(2, 6, 23, 0.32), inset 0 -1px 0 rgba(255, 255, 255, 0.06);
    }
    .toolbar-group {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .toolbar-group-left { justify-self: start; }
    .toolbar-group-zoom { justify-self: center; }
    .toolbar-group-right { justify-self: end; }
    .toolbar-segment {
      display: inline-flex;
      align-items: center;
      height: 34px;
      padding: 2px;
      gap: 2px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      border-radius: 10px;
    }
    .tb-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 34px;
      padding: 0 11px;
      margin: 0;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.07);
      color: #e2e8f0;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.12s ease, filter 0.15s ease;
    }
    .tb-btn:active { transform: scale(0.96); }
    .tb-btn svg { width: 14px; height: 14px; flex-shrink: 0; display: block; }
    .toolbar-segment .tb-btn {
      height: 28px;
      padding: 0 10px;
      border: none;
      border-radius: 7px;
      background: transparent;
    }
    .toolbar-segment .tb-btn[data-zoom="out"],
    .toolbar-segment .tb-btn[data-zoom="in"] {
      width: 28px;
      padding: 0;
      font-size: 15px;
    }
    .toolbar-segment .tb-btn[data-zoom="auto"] {
      min-width: 78px;
    }
    .tb-btn:hover { background: rgba(255, 255, 255, 0.14); color: #ffffff; }
    .tb-btn.active {
      background: #2563eb;
      color: #ffffff;
      border-color: rgba(147, 197, 253, 0.35);
      box-shadow: 0 2px 8px rgba(37, 99, 235, 0.35);
    }
    #editor-toggle.active {
      background: rgba(59, 130, 246, 0.22);
      color: #bfdbfe;
      border-color: rgba(96, 165, 250, 0.5);
      box-shadow: none;
    }
    #editor-toggle.active:hover {
      background: rgba(59, 130, 246, 0.3);
      color: #ffffff;
    }
    .tb-btn-primary {
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      border-color: rgba(147, 197, 253, 0.3);
      color: #ffffff;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
    }
    .tb-btn-primary:hover { filter: brightness(1.08); }
    .tb-btn-accent {
      background: linear-gradient(135deg, #059669 0%, #0d9488 100%);
      border-color: rgba(110, 231, 183, 0.3);
      color: #ffffff;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
    }
    .tb-btn-accent:hover { filter: brightness(1.08); }
    .tb-btn-close {
      width: 34px;
      padding: 0;
      font-size: 17px;
    }
    .tb-btn-close:hover { background: #dc2626; border-color: #dc2626; color: #ffffff; }
    .preview-page-count {
      height: 34px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 600;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      color: #cbd5e1;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 0 11px;
      border-radius: 9px;
      white-space: nowrap;
    }

    /* Hidden staging area for source blocks */
    #source-content {
      position: fixed;
      left: -99999px;
      top: 0;
      visibility: hidden;
      pointer-events: none;
      width: calc(210mm - var(--margin-left) - var(--margin-right));
    }

    /* Workspace */
    .preview-workspace {
      position: fixed;
      top: var(--toolbar-h);
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      overflow: hidden;
    }
    .page-viewport {
      flex: 1;
      min-width: 0;
      height: 100%;
      overflow: auto;
      padding: 22px 18px 72px;
      outline: none;
      -webkit-overflow-scrolling: touch;
    }
    .paper-container {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: flex-start;
      gap: var(--page-gap);
      margin: 0 auto;
    }
    .paper-container.layout-single {
      flex-direction: column;
      align-items: center;
      flex-wrap: nowrap;
    }
    .paper-shell {
      position: relative;
      flex-shrink: 0;
    }
    .paper {
      width: 210mm;
      height: 297mm;
      background: #ffffff;
      border-radius: 2px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.38), 0 2px 6px rgba(0, 0, 0, 0.2);
      position: relative;
      transform-origin: top left;
      overflow: hidden;
    }
    .paper-content {
      position: absolute;
      top: var(--margin-top);
      right: var(--margin-right);
      bottom: var(--margin-bottom);
      left: var(--margin-left);
      overflow: hidden;
      font-family: var(--doc-font);
      font-size: var(--doc-size);
      line-height: var(--doc-line-height);
      color: #000000;
      text-align: var(--content-align);
      word-break: break-word;
    }
    .paper-footer {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 7mm;
      text-align: center;
      font-family: var(--page-font);
      font-size: var(--page-size);
      font-weight: var(--page-weight);
      color: #222222;
      pointer-events: none;
    }
    body.hide-page-numbers .paper-footer { display: none; }

    /* Printable Paper Typography */
    .xkw-print-title {
      text-align: center;
      font-family: var(--doc-font);
      font-size: var(--title-size);
      font-weight: 700;
      line-height: 1.35;
      margin: 0 0 14px;
      color: #000000;
    }
    .xkw-section-title {
      font-family: var(--doc-font);
      font-size: 1.04em;
      font-weight: 700;
      margin: 12px 0 8px;
      color: #000000;
    }
    .q-wrapper {
      position: relative;
      margin: 0 0 var(--question-spacing);
      border-radius: 4px;
      outline: 2px solid transparent;
      outline-offset: 2px;
      transition: outline-color 0.14s ease, background-color 0.14s ease;
    }
    .q-wrapper:hover { outline-color: rgba(37, 99, 235, 0.35); }
    .q-wrapper.active-block {
      outline-color: #2563eb;
      background-color: rgba(37, 99, 235, 0.03);
    }
    .xkw-question-layout {
      display: flex;
      align-items: flex-start;
      gap: var(--number-gap);
    }
    .xkw-question-number {
      flex-shrink: 0;
      font-weight: 600;
    }
    .xkw-question-body {
      flex: 1;
      min-width: 0;
    }
    .xkw-question-body p,
    .xkw-answer-block p {
      margin: 0 0 var(--paragraph-spacing);
    }
    .xkw-question-body p:last-child,
    .xkw-answer-block p:last-child {
      margin-bottom: 0;
    }
    .xkw-question-body table[name="optionsTable"] {
      width: 100% !important;
      border-collapse: collapse;
      margin-top: 4px;
      table-layout: fixed;
    }
    .xkw-question-body table[name="optionsTable"] td {
      padding: 2px 8px 2px 0;
      vertical-align: top;
    }
    .xkw-figure-img {
      max-width: 100%;
      height: auto;
      vertical-align: middle;
    }
    .xkw-formula-svg {
      vertical-align: middle;
      display: inline-block;
    }
    .xkw-formula-mathml {
      display: inline;
      vertical-align: baseline;
    }
    math.xkw-mathml {
      font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", serif;
      font-size: 1.03em;
      line-height: 1;
    }
    .xkw-formula-latex {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.88em;
      background: #eff6ff;
      color: #1e40af;
      padding: 1px 4px;
      border-radius: 4px;
    }
    .zh-latin-gap {
      display: inline-block;
      width: 0.16em;
    }
    .xkw-answer-block {
      margin-top: 6px;
      padding-top: 4px;
      border-top: 1px dashed #d1d5db;
    }
    .xkw-answer-row, .xkw-parse-row {
      display: flex;
      align-items: flex-start;
      gap: 4px;
      margin-top: 4px;
    }
    .xkw-tag-label {
      flex-shrink: 0;
      font-weight: 700;
      color: #111827;
    }
    .xkw-answer-content, .xkw-parse-content {
      flex: 1;
      min-width: 0;
    }
    .xkw-line {
      margin: 0 0 3px;
    }
    .xkw-line:last-child {
      margin-bottom: 0;
    }
    .q-wrapper-continued {
      padding-left: 1.4em;
    }
    .xkw-answer-title {
      font-weight: 700;
      margin-bottom: 4px;
    }
    .xkw-answer-space {
      display: block;
      width: 100%;
      height: calc(var(--answer-lines, 0) * var(--answer-row-height));
      border: 1px dashed rgba(37, 99, 235, 0.25);
      border-radius: 4px;
      margin-top: 4px;
      background: repeating-linear-gradient(
        to bottom,
        transparent 0,
        transparent calc(var(--answer-row-height) - 1px),
        rgba(37, 99, 235, 0.1) calc(var(--answer-row-height) - 1px),
        rgba(37, 99, 235, 0.1) var(--answer-row-height)
      );
    }
    .manual-break-badge {
      font-size: 11px;
      color: #dc2626;
      border-top: 1.5px dashed #ef4444;
      text-align: center;
      padding-top: 2px;
      margin: 4px 0;
      user-select: none;
    }

    /* Right Editor Drawer */
    .editor-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(3px);
      -webkit-backdrop-filter: blur(3px);
      z-index: 940;
    }
    .editor-sheet-grabber {
      display: none;
      width: 38px;
      height: 4px;
      border-radius: 999px;
      background: #cbd5e1;
      margin: 8px auto 2px;
      flex-shrink: 0;
    }
    .editor-panel {
      position: relative;
      width: var(--editor-width);
      flex-shrink: 0;
      height: 100%;
      background: #ffffff;
      border-left: 1px solid #d1d5db;
      display: flex;
      flex-direction: column;
      box-shadow: -4px 0 18px rgba(0, 0, 0, 0.12);
      z-index: 50;
    }
    body:not(.editor-open) .editor-panel { display: none; }
    .editor-resize-handle {
      position: absolute;
      top: 0;
      bottom: 0;
      left: -4px;
      width: 8px;
      cursor: col-resize;
      z-index: 60;
    }
    .editor-resize-handle:hover { background: rgba(37, 99, 235, 0.2); }
    .editor-header {
      height: var(--toolbar-h);
      flex-shrink: 0;
      padding: 0 14px;
      border-bottom: 1px solid #e5e7eb;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .editor-title {
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .editor-close-btn {
      width: 32px;
      height: 32px;
      padding: 0;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
      color: #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 17px;
      line-height: 1;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .editor-close-btn:hover { background: #e2e8f0; color: #0f172a; }
    .editor-tabs {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
      padding: 4px;
      margin: 10px 14px 0;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 11px;
      flex-shrink: 0;
    }
    .editor-tab-btn {
      height: 32px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: #475569;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .editor-tab-btn.active {
      background: #ffffff;
      color: #1d4ed8;
      border-color: #dbeafe;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
    }
    .editor-body {
      flex: 1;
      overflow-y: auto;
      padding: 14px 14px 20px;
      -webkit-overflow-scrolling: touch;
    }
    .editor-section {
      margin-bottom: 16px;
      padding-bottom: 14px;
      border-bottom: 1px solid #f1f5f9;
    }
    .editor-section:last-child { border-bottom: none; margin-bottom: 0; }
    .editor-section-title {
      font-size: 11.5px;
      font-weight: 700;
      color: #64748b;
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .editor-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .editor-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      font-weight: 500;
      color: #475569;
    }
    .editor-field.wide { grid-column: 1 / -1; }
    .editor-input, .editor-select {
      height: 36px;
      padding: 0 10px;
      border: 1px solid #cbd5e1;
      border-radius: 9px;
      font-size: 12.5px;
      color: #0f172a;
      background: #ffffff;
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    .editor-select {
      appearance: none;
      -webkit-appearance: none;
      padding-right: 30px;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2364748b' d='M2.22 4.22a.75.75 0 0 1 1.06 0L6 6.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L2.22 5.28a.75.75 0 0 1 0-1.06Z'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 10px center;
      background-size: 12px 12px;
    }
    .editor-input:focus, .editor-select:focus {
      outline: none;
      border-color: #2563eb;
      box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
    }
    .editor-check {
      height: 36px;
      padding: 0 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12.5px;
      font-weight: 500;
      color: #1e293b;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 9px;
      cursor: pointer;
      user-select: none;
    }
    .editor-check.wide { grid-column: 1 / -1; }
    .editor-check input[type="checkbox"] {
      appearance: none;
      -webkit-appearance: none;
      position: relative;
      width: 34px;
      height: 20px;
      border-radius: 999px;
      background: #cbd5e1;
      cursor: pointer;
      flex-shrink: 0;
      margin: 0;
      transition: background 0.16s ease;
    }
    .editor-check input[type="checkbox"]::after {
      content: "";
      position: absolute;
      top: 2px;
      left: 2px;
      width: 16px;
      height: 16px;
      border-radius: 999px;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
      transition: transform 0.16s ease;
    }
    .editor-check input[type="checkbox"]:checked { background: #2563eb; }
    .editor-check input[type="checkbox"]:checked::after { transform: translateX(14px); }
    .editor-presets {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .preset-btn {
      height: 38px;
      text-align: center;
      padding: 0 10px;
      border: 1px solid #e2e8f0;
      border-radius: 9px;
      background: #f8fafc;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      color: #1e293b;
      transition: all 0.14s ease;
    }
    .preset-btn:hover { background: #f1f5f9; border-color: #cbd5e1; }
    .preset-btn.active { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.16); }
    .editor-footer {
      padding: 12px 14px;
      border-top: 1px solid #e5e7eb;
      background: #f8fafc;
    }
    .editor-action-btn {
      width: 100%;
      height: 40px;
      padding: 0 14px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
      color: #0f172a;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
      margin-bottom: 8px;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 7px;
      transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease, filter 0.14s ease;
    }
    .editor-action-btn svg { width: 15px; height: 15px; flex-shrink: 0; display: block; }
    .editor-action-btn:last-child { margin-bottom: 0; }
    .editor-action-btn:active { transform: scale(0.98); }
    .editor-action-btn:hover { background: #f1f5f9; border-color: #94a3b8; }
    .editor-action-btn.primary {
      background: linear-gradient(135deg, #059669 0%, #0d9488 100%);
      border-color: #0f766e;
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(5, 150, 105, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.2);
    }
    .editor-action-btn.primary:hover { filter: brightness(1.06); }
    .formula-stat-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 8px;
      font-size: 11.5px;
      color: #64748b;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
      text-align: center;
      margin-bottom: 12px;
      font-variant-numeric: tabular-nums;
    }
    .formula-stat-card strong {
      display: block;
      font-size: 17px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }

    /* Per-question Floating Toolbar */
    .question-float-toolbar {
      position: fixed;
      z-index: 900;
      display: none;
      align-items: center;
      gap: 5px;
      height: 40px;
      background: rgba(15, 23, 42, 0.94);
      backdrop-filter: blur(16px) saturate(160%);
      -webkit-backdrop-filter: blur(16px) saturate(160%);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #f8fafc;
      padding: 0 8px;
      border-radius: 12px;
      box-shadow: 0 12px 30px rgba(2, 6, 23, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.12);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }
    .question-float-toolbar.visible { display: inline-flex; }
    .qtb-btn {
      height: 28px;
      padding: 0 9px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.06);
      color: #f8fafc;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.14s ease, border-color 0.14s ease;
    }
    .qtb-btn:hover { background: rgba(255, 255, 255, 0.16); }
    .qtb-btn.active { background: #2563eb; border-color: #2563eb; }
    .qtb-btn.danger:hover { background: #dc2626; border-color: #dc2626; }
    .qtb-label {
      height: 28px;
      display: inline-flex;
      align-items: center;
      font-weight: 700;
      color: #93c5fd;
      padding: 0 5px;
      line-height: 1;
    }
    .qtb-count {
      height: 28px;
      min-width: 34px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      color: #e2e8f0;
      line-height: 1;
    }

    @keyframes xkwSheetUp {
      from { transform: translateY(24px); opacity: 0.7; }
      to { transform: translateY(0); opacity: 1; }
    }

    @media screen and (max-width: 820px) {
      .preview-toolbar {
        display: flex;
        justify-content: space-between;
        padding: 0 10px;
        gap: 6px;
      }
      .tb-btn { height: 34px; padding: 0 10px; font-size: 12px; }
      .toolbar-group-layout, .toolbar-group-zoom { display: none; }
      .page-viewport { padding: 12px 10px 76px; }
      body.editor-open .editor-backdrop { display: block; }
      .editor-sheet-grabber { display: block; }
      .editor-resize-handle { display: none; }
      .editor-panel {
        position: fixed;
        top: auto;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100% !important;
        height: auto;
        max-height: 78vh;
        border-left: none;
        border-radius: 20px 20px 0 0;
        box-shadow: 0 -12px 36px rgba(15, 23, 42, 0.35);
        z-index: 950;
        padding-bottom: env(safe-area-inset-bottom, 0px);
        animation: xkwSheetUp 0.18s ease-out;
      }
      .editor-input, .editor-select { height: 38px; font-size: 13px; }
      .editor-tab-btn { height: 34px; font-size: 12.5px; }
      .editor-action-btn { height: 42px; font-size: 13px; }
      .question-float-toolbar.visible {
        top: auto !important;
        left: 10px !important;
        right: 10px !important;
        bottom: calc(12px + env(safe-area-inset-bottom, 0px)) !important;
        height: 40px;
        justify-content: flex-start;
        flex-wrap: nowrap;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        gap: 4px;
        padding: 0 6px;
        border-radius: 14px;
      }
      .question-float-toolbar .qft-label { padding: 0 5px; font-size: 11px; flex-shrink: 0; }
      .question-float-toolbar .qft-btn { padding: 0 7px; font-size: 11.5px; flex-shrink: 0; }
      .question-float-toolbar .qft-count { min-width: 28px; font-size: 11.5px; flex-shrink: 0; }
    }
    @media screen and (max-width: 560px) {
      .tb-btn-md-quick { display: none; }
      .tb-label-desktop { display: none; }
      .preview-page-count { height: 34px; font-size: 11.5px; padding: 0 9px; }
      .tb-btn { padding: 0 9px; height: 34px; font-size: 12px; gap: 4px; }
      .tb-btn-close { width: 34px; padding: 0; }
    }

    @media print {
      html, body {
        width: 210mm !important;
        height: auto !important;
        overflow: visible !important;
        background: #ffffff !important;
      }
      .preview-toolbar,
      .editor-panel,
      .question-float-toolbar,
      .manual-break-badge,
      #source-content {
        display: none !important;
      }
      .preview-workspace {
        position: static !important;
        display: block !important;
        overflow: visible !important;
      }
      .page-viewport {
        overflow: visible !important;
        padding: 0 !important;
      }
      .paper-container {
        display: block !important;
        gap: 0 !important;
      }
      .paper-shell {
        width: 210mm !important;
        height: 297mm !important;
        margin: 0 !important;
        break-after: page;
        page-break-after: always;
      }
      .paper-shell:last-child {
        break-after: auto;
        page-break-after: auto;
      }
      .paper {
        transform: none !important;
        box-shadow: none !important;
      }
      .q-wrapper { outline: none !important; background: transparent !important; }
      .xkw-answer-space { border: none !important; background: transparent !important; }
    }
  `;
}
