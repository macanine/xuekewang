import {
  escapeXmlText,
  stripMarkerPrefix,
  transformFormulaForWord,
  transformFormulaHtml,
} from '../formula/index.js';

function parseMargins(pageMargins = '18,15,22,15') {
  const parts = String(pageMargins)
    .split(',')
    .map((val) => Number(val));
  if (parts.length === 4 && parts.every((val) => Number.isFinite(val) && val >= 8 && val <= 55)) {
    return parts;
  }
  return [18, 15, 22, 15];
}

function sanitizeFileName(name = '试卷') {
  return String(name || '试卷')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || '试卷';
}

function renderAnswerBlock(question, transformFn, registry, includeParse) {
  const parts = [];
  const answerClean = stripMarkerPrefix(question.answerHtml, ['【答案】']);
  if (answerClean) {
    parts.push(`<div class="xkw-word-answer"><strong>【答案】</strong>${transformFn(answerClean, { mode: 'native', registry })}</div>`);
  }
  if (includeParse) {
    const parseClean = stripMarkerPrefix(question.parseHtml, ['【解析】']);
    if (parseClean) {
      parts.push(`<div class="xkw-word-parse"><strong>【解析】</strong>${transformFn(parseClean, { mode: 'native', registry })}</div>`);
    }
  }
  return parts.join('\n');
}

function buildBodyFragments(paper, settings, transformFn) {
  const mode = settings.mode || 'q';
  const includeQ = mode !== 'a';
  const includeInlineA = mode === 'qa' || mode === 'a';
  const answersAtEnd = mode === 'qe';
  const includeParse = settings.includeParse !== false;
  const registry = paper.formulaRegistry || new Map();
  const title = settings.title || paper.title || '试卷';

  const chunks = [];
  if (title) {
    chunks.push(`<h1 class="xkw-word-title">${escapeXmlText(title)}</h1>`);
  }

  const endAnswers = [];

  for (const section of paper.sections || []) {
    if (includeQ) {
      chunks.push(`<h2 class="xkw-word-section">${escapeXmlText(section.title)}</h2>`);
    }
    for (const question of section.questions || []) {
      const bodyClean = stripMarkerPrefix(question.bodyHtml, ['【题文】']);
      const answerHtml = renderAnswerBlock(question, transformFn, registry, includeParse);

      if (includeQ) {
        const front = question.frontExplain
          ? `<div class="xkw-word-explain">${transformFn(question.frontExplain, { mode: 'native', registry })}</div>`
          : '';
        const stem = transformFn(bodyClean, { mode: 'native', registry });
        const after = question.afterExplain
          ? `<div class="xkw-word-explain">${transformFn(question.afterExplain, { mode: 'native', registry })}</div>`
          : '';
        const inlineAns = includeInlineA ? answerHtml : '';
        chunks.push(
          `<div class="xkw-word-question">${front}<p class="xkw-word-stem"><strong>${question.index}.</strong> ${stem}</p>${after}${inlineAns}</div>`,
        );
      } else if (includeInlineA && answerHtml) {
        chunks.push(
          `<div class="xkw-word-question"><p class="xkw-word-ans-head"><strong>第 ${question.index} 题</strong></p>${answerHtml}</div>`,
        );
      }

      if (answersAtEnd && answerHtml) {
        endAnswers.push(
          `<div class="xkw-word-question"><p class="xkw-word-ans-head"><strong>第 ${question.index} 题解析</strong></p>${answerHtml}</div>`,
        );
      }
    }
  }

  if (answersAtEnd && endAnswers.length > 0) {
    chunks.push('<br clear="all" style="page-break-before:always;" />');
    chunks.push('<h2 class="xkw-word-section">参考答案与解析</h2>');
    chunks.push(...endAnswers);
  }

  return chunks.join('\n');
}

export function buildWordHtmlDocument(paper, settings = {}) {
  const [top, right, bottom, left] = parseMargins(settings.pageMargins);
  const font = settings.font || '"Times New Roman", "宋体", SimSun, "Songti SC", serif';
  const size = settings.size || '16px';
  const lineHeight = settings.lineHeight || '1.5';
  const title = settings.title || paper.title || '试卷';
  const bodyHtml = buildBodyFragments(paper, settings, transformFormulaForWord);

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8" />
<title>${escapeXmlText(title)}</title>
<!--[if gte mso 9]>
<xml>
  <w:WordDocument>
    <w:View>Print</w:View>
    <w:Zoom>100</w:Zoom>
    <w:DoNotOptimizeForBrowser/>
  </w:WordDocument>
</xml>
<![endif]-->
<style>
  @page WordSection1 {
    size: 210mm 297mm;
    margin: ${top}mm ${right}mm ${bottom}mm ${left}mm;
  }
  div.WordSection1 {
    page: WordSection1;
    font-family: ${font};
    font-size: ${size};
    line-height: ${lineHeight};
    color: #000000;
  }
  .xkw-word-title {
    text-align: center;
    font-size: ${settings.titleSize || '24px'};
    font-weight: bold;
    margin: 0 0 14pt 0;
  }
  .xkw-word-section {
    font-size: 1.05em;
    font-weight: bold;
    margin: 12pt 0 6pt 0;
  }
  .xkw-word-question {
    margin: 0 0 ${Number(settings.questionSpacing) || 10}pt 0;
  }
  .xkw-word-stem {
    margin: 0 0 4pt 0;
  }
  .xkw-word-answer, .xkw-word-parse {
    margin: 4pt 0 0 0;
  }
  table[name="optionsTable"] {
    width: 100%;
    border-collapse: collapse;
    margin-top: 4pt;
  }
  table[name="optionsTable"] td {
    padding: 2pt 6pt 2pt 0;
    vertical-align: top;
  }
  img {
    max-width: 100%;
    vertical-align: middle;
  }
</style>
</head>
<body>
<div class="WordSection1">
${bodyHtml}
</div>
</body>
</html>`;
}

export function buildWordClipboardHtml(paper, settings = {}) {
  const font = settings.font || '"Times New Roman", "宋体", SimSun, "Songti SC", serif';
  const size = settings.size || '16px';
  const lineHeight = settings.lineHeight || '1.5';
  const bodyHtml = buildBodyFragments(paper, settings, transformFormulaHtml);
  return `<div style="font-family:${font};font-size:${size};line-height:${lineHeight};color:#000;">${bodyHtml}</div>`;
}

export function downloadWordDocument(paper, settings = {}) {
  const html = buildWordHtmlDocument(paper, settings);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitizeFileName(settings.title || paper.title)}.doc`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function copyWordRichText(paper, settings = {}) {
  const html = buildWordClipboardHtml(paper, settings);
  const temp = document.createElement('div');
  temp.innerHTML = html;
  const plain = temp.textContent || '';

  if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
    const item = new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob([plain], { type: 'text/plain' }),
    });
    await navigator.clipboard.write([item]);
    return true;
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(plain);
    return true;
  }
  return false;
}
