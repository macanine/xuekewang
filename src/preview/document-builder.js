import { escapeHtmlAttr, escapeXmlText, stripMarkerPrefix, transformFormulaHtml } from '../formula/index.js';

function wrapBreakLines(html = '') {
  if (!/<br\s*\/?>/i.test(html)) return html;
  const segments = String(html)
    .split(/<br\s*\/?>/i)
    .map((seg) => seg.trim())
    .filter(Boolean);
  if (segments.length <= 1) return html;
  return segments.map((seg) => `<div class="xkw-line">${seg}</div>`).join('');
}

function buildAnswerHtml(question, options) {
  const { formulaMode, registry, includeParse } = options;
  const parts = [];

  const answerClean = stripMarkerPrefix(question.answerHtml, ['【答案】']);
  if (answerClean) {
    const rendered = wrapBreakLines(transformFormulaHtml(answerClean, { mode: formulaMode, registry }));
    parts.push(`<div class="xkw-answer-row"><span class="xkw-tag-label">【答案】</span><div class="xkw-answer-content">${rendered}</div></div>`);
  }

  if (includeParse) {
    const parseClean = stripMarkerPrefix(question.parseHtml, ['【解析】', '【详解】']);
    if (parseClean) {
      const rendered = wrapBreakLines(transformFormulaHtml(parseClean, { mode: formulaMode, registry }));
      parts.push(`<div class="xkw-parse-row"><span class="xkw-tag-label">【解析】</span><div class="xkw-parse-content">${rendered}</div></div>`);
    }
  }

  if (!parts.length) return '';
  return `<div class="xkw-answer-block">${parts.join('')}</div>`;
}

export function buildPreviewContentHtml(paper, settings = {}) {
  const mode = settings.mode || 'q';
  const formulaMode = settings.formulaMode || 'native';
  const includeQ = mode !== 'a';
  const includeInlineA = mode === 'qa' || mode === 'a';
  const answersAtEnd = mode === 'qe';
  const includeParse = settings.includeParse !== false;
  const title = settings.title !== undefined && settings.title !== '' ? settings.title : paper.title || '试卷';
  const registry = paper.formulaRegistry || new Map();

  const chunks = [];
  chunks.push(
    `<div class="xkw-print-title" data-document-title="true"${title ? '' : ' style="display:none;"'}>${escapeXmlText(title)}</div>`,
  );

  const endAnswers = [];

  for (const section of paper.sections || []) {
    if (includeQ) {
      chunks.push(`<div class="xkw-section-title">${escapeXmlText(section.title)}</div>`);
    }

    for (const question of section.questions || []) {
      const answerHtml = buildAnswerHtml(question, { formulaMode, registry, includeParse });

      if (includeQ) {
        const bodyClean = stripMarkerPrefix(question.bodyHtml, ['【题文】']);
        const bodyRendered = transformFormulaHtml(bodyClean, { mode: formulaMode, registry });
        const frontHtml = question.frontExplain
          ? `<div class="xkw-explain">${transformFormulaHtml(question.frontExplain, { mode: formulaMode, registry })}</div>`
          : '';
        const afterHtml = question.afterExplain
          ? `<div class="xkw-explain">${transformFormulaHtml(question.afterExplain, { mode: formulaMode, registry })}</div>`
          : '';
        const inlineAns = includeInlineA ? answerHtml : '';

        chunks.push(
          `<div class="q-wrapper" data-block-id="question-${question.index}" data-block-label="${escapeHtmlAttr(`第 ${question.index} 题`)}" tabindex="0" aria-label="${escapeHtmlAttr(`第 ${question.index} 题`)}">` +
            `<div class="xkw-question">` +
            `${frontHtml}` +
            `<div class="xkw-question-layout">` +
            `<span class="xkw-question-number">${question.index}.</span>` +
            `<div class="xkw-question-body">${bodyRendered}${afterHtml}${inlineAns}</div>` +
            `</div>` +
            `</div>` +
            `</div>`,
        );
      } else if (includeInlineA && answerHtml) {
        chunks.push(
          `<div class="q-wrapper" data-block-id="answer-${question.index}" data-block-label="${escapeHtmlAttr(`第 ${question.index} 题解析`)}" tabindex="0" aria-label="${escapeHtmlAttr(`第 ${question.index} 题解析`)}">` +
            `<div class="xkw-answer-item">` +
            `<div class="xkw-answer-title">第 ${question.index} 题解析</div>` +
            `${answerHtml}` +
            `</div>` +
            `</div>`,
        );
      }

      if (answersAtEnd && answerHtml) {
        endAnswers.push(
          `<div class="q-wrapper" data-block-id="answer-${question.index}" data-block-label="${escapeHtmlAttr(`第 ${question.index} 题解析`)}" tabindex="0" aria-label="${escapeHtmlAttr(`第 ${question.index} 题解析`)}">` +
            `<div class="xkw-answer-item">` +
            `<div class="xkw-answer-title">第 ${question.index} 题解析</div>` +
            `${answerHtml}` +
            `</div>` +
            `</div>`,
        );
      }
    }
  }

  if (answersAtEnd && endAnswers.length) {
    chunks.push(`<div class="xkw-section-title" data-answers-section="true">参考答案与解析</div>`);
    chunks.push(...endAnswers);
  }

  return chunks.join('\n');
}
