import { stripMarkerPrefix, transformFormulaToMarkdown } from '../formula/index.js';

function sanitizeFileName(name = '试卷') {
  return String(name || '试卷')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || '试卷';
}

export function buildMarkdownDocument(paper, settings = {}) {
  const mode = settings.mode || 'q';
  const includeQ = mode !== 'a';
  const includeInlineA = mode === 'qa' || mode === 'a';
  const answersAtEnd = mode === 'qe';
  const includeParse = settings.includeParse !== false;
  const registry = paper.formulaRegistry || new Map();
  const title = settings.title || paper.title || '试卷';

  const lines = [`# ${title}`, ''];
  const metaParts = [paper.grade, paper.area, paper.paperType, paper.year && `${paper.year}年`]
    .filter(Boolean);
  if (metaParts.length) {
    lines.push(`> ${metaParts.join(' · ')} · 共 ${paper.questionCount} 题`, '');
  }

  const endAnswers = [];

  for (const section of paper.sections || []) {
    if (includeQ) {
      lines.push(`## ${section.title}`, '');
    }
    for (const question of section.questions || []) {
      const bodyText = transformFormulaToMarkdown(stripMarkerPrefix(question.bodyHtml, ['【题文】']), { registry });
      const answerText = transformFormulaToMarkdown(stripMarkerPrefix(question.answerHtml, ['【答案】']), { registry });
      const parseText = includeParse
        ? transformFormulaToMarkdown(stripMarkerPrefix(question.parseHtml, ['【解析】']), { registry })
        : '';

      if (includeQ) {
        lines.push(`**${question.index}.** ${bodyText}`, '');
        if (includeInlineA) {
          if (answerText) lines.push(`> **答案**：${answerText}`, '');
          if (parseText) lines.push(`> **解析**：\n>\n> ${parseText.replace(/\n/g, '\n> ')}`, '');
        }
      } else if (includeInlineA) {
        lines.push(`### 第 ${question.index} 题`, '');
        if (answerText) lines.push(`**答案**：${answerText}`, '');
        if (parseText) lines.push(`**解析**：\n\n${parseText}`, '');
      }

      if (answersAtEnd && (answerText || parseText)) {
        const block = [`### 第 ${question.index} 题解析`, ''];
        if (answerText) block.push(`**答案**：${answerText}`, '');
        if (parseText) block.push(`**解析**：\n\n${parseText}`, '');
        endAnswers.push(block.join('\n'));
      }
    }
  }

  if (answersAtEnd && endAnswers.length) {
    lines.push('---', '', '## 参考答案与解析', '', ...endAnswers);
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function downloadMarkdownDocument(paper, settings = {}) {
  const content = buildMarkdownDocument(paper, settings);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitizeFileName(settings.title || paper.title)}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function copyMarkdownText(paper, settings = {}) {
  const content = buildMarkdownDocument(paper, settings);
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(content);
    return true;
  }
  return false;
}
