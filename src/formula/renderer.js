import {
  buildFormulaPngUrl,
  buildFormulaSvgUrl,
  decodeHtmlEntities,
  decodeMathMLBase64,
  escapeHtmlAttr,
  escapeXmlText,
  extractFormulaHash,
  normalizeLatex,
  resolveImageUrl,
  sanitizeNbspHtml,
} from './decoder.js';
import { normalizeMathML } from './mathml.js';
import { mathmlToOmml } from './mathml-to-omml.js';

const IMG_TAG_REGEX = /<img\b([^>]*)>/gi;

function parseHtmlAttributes(attrText = '') {
  const attrs = {};
  const regex = /([A-Za-z_][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = regex.exec(attrText)) !== null) {
    const name = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = decodeHtmlEntities(val);
  }
  return attrs;
}

function resolveFormulaMeta(attrs, registry) {
  const rawSrc = attrs.src || '';
  const hash = extractFormulaHash(rawSrc);
  const fromReg = hash && registry ? registry.get(hash) : null;

  const rawMathmlB64 = (attrs.mathml || '').trim();
  let mathml = '';
  if (rawMathmlB64) {
    mathml = decodeMathMLBase64(rawMathmlB64);
  } else if (fromReg?.mathml) {
    mathml = fromReg.mathml;
  }

  const rawLatex = (attrs.latex || '').trim();
  const latex = rawLatex ? normalizeLatex(rawLatex) : fromReg?.latex || '';

  const isFormula = Boolean(hash || mathml || latex);
  return {
    isFormula,
    hash,
    svgUrl: hash ? buildFormulaSvgUrl(hash) : resolveImageUrl(rawSrc, true),
    pngUrl: hash ? buildFormulaPngUrl(hash) : resolveImageUrl(rawSrc, false),
    mathml,
    latex,
  };
}

export function stripMarkerPrefix(html = '', markers = ['【题文】', '【答案】', '【解析】']) {
  let output = String(html || '');
  for (const marker of markers) {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    output = output.replace(new RegExp(`^\\s*(?:<br\\s*\\/?>\\s*)*${escaped}\\s*(?:<br\\s*\\/?>\\s*)*`, 'i'), '');
  }
  return output.trim();
}

export function transformFormulaHtml(html, options = {}) {
  const { mode = 'native', registry = new Map() } = options;
  if (!html) return '';

  return sanitizeNbspHtml(html).replace(IMG_TAG_REGEX, (fullMatch, attrText) => {
    const attrs = parseHtmlAttributes(attrText);
    const meta = resolveFormulaMeta(attrs, registry);

    if (!meta.isFormula) {
      const resolvedSrc = resolveImageUrl(attrs.src || '', false);
      const styleAttr = attrs.style ? ` style="${escapeHtmlAttr(attrs.style)}"` : '';
      const widthAttr = attrs.width ? ` width="${escapeHtmlAttr(attrs.width)}"` : '';
      const heightAttr = attrs.height ? ` height="${escapeHtmlAttr(attrs.height)}"` : '';
      const altAttr = attrs.alt ? ` alt="${escapeHtmlAttr(attrs.alt)}"` : ' alt=""';
      return `<img class="xkw-figure-img" src="${escapeHtmlAttr(resolvedSrc)}"${altAttr}${widthAttr}${heightAttr}${styleAttr} loading="eager">`;
    }

    if (mode === 'latex' && meta.latex) {
      return `<code class="xkw-formula-latex" data-formula-hash="${escapeHtmlAttr(meta.hash)}" data-latex="${escapeHtmlAttr(meta.latex)}">$${escapeXmlText(meta.latex)}$</code>`;
    }

    if (mode === 'native' && meta.mathml) {
      const mathTag = normalizeMathML(meta.mathml, {
        latex: meta.latex,
        hash: meta.hash,
      });
      if (mathTag) {
        return `<span class="xkw-formula xkw-formula-mathml" data-formula-hash="${escapeHtmlAttr(meta.hash)}" data-latex="${escapeHtmlAttr(meta.latex)}" data-svg-url="${escapeHtmlAttr(meta.svgUrl)}">${mathTag}</span>`;
      }
    }

    const widthAttr = attrs.width ? ` width="${escapeHtmlAttr(attrs.width)}"` : '';
    const heightAttr = attrs.height ? ` height="${escapeHtmlAttr(attrs.height)}"` : '';
    const latexAttr = meta.latex ? ` data-latex="${escapeHtmlAttr(meta.latex)}"` : '';
    const hashAttr = meta.hash ? ` data-formula-hash="${escapeHtmlAttr(meta.hash)}"` : '';
    return `<img class="xkw-formula-svg" src="${escapeHtmlAttr(meta.svgUrl)}" data-formula-baseline="14"${hashAttr}${latexAttr}${widthAttr}${heightAttr} alt="${escapeHtmlAttr(meta.latex || '')}" style="vertical-align:middle;" loading="eager">`;
  });
}

export function transformFormulaForWord(html, options = {}) {
  const { registry = new Map() } = options;
  if (!html) return '';

  return sanitizeNbspHtml(html).replace(IMG_TAG_REGEX, (fullMatch, attrText) => {
    const attrs = parseHtmlAttributes(attrText);
    const meta = resolveFormulaMeta(attrs, registry);

    if (!meta.isFormula) {
      const resolvedSrc = resolveImageUrl(attrs.src || '', false);
      return `<img src="${escapeHtmlAttr(resolvedSrc)}" style="max-width:100%;height:auto;vertical-align:middle;" />`;
    }

    if (meta.mathml) {
      const omml = mathmlToOmml(meta.mathml);
      if (omml) {
        return `<!--[if gte msEquation 12]>${omml}<![endif]--><!--[if !msEquation]--><img src="${escapeHtmlAttr(meta.pngUrl)}" style="vertical-align:middle;" /><!--<![endif]-->`;
      }
    }

    return `<img src="${escapeHtmlAttr(meta.pngUrl)}" style="vertical-align:middle;" />`;
  });
}

export function transformFormulaToMarkdown(html, options = {}) {
  const { registry = new Map() } = options;
  if (!html) return '';

  const withFormulas = String(html).replace(IMG_TAG_REGEX, (fullMatch, attrText) => {
    const attrs = parseHtmlAttributes(attrText);
    const meta = resolveFormulaMeta(attrs, registry);
    if (!meta.isFormula) {
      const resolvedSrc = resolveImageUrl(attrs.src || '', false);
      return `\n\n![插图](${resolvedSrc})\n\n`;
    }
    if (meta.latex) {
      return `$${meta.latex}$`;
    }
    return `![公式](${meta.svgUrl})`;
  });

  return decodeHtmlEntities(
    withFormulas
      .replace(/<\/tr>\s*<tr[^>]*>/gi, '\n')
      .replace(/<\/td>\s*<td[^>]*>/gi, '    ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<p[^>]*>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  ).replace(/\u00a0/g, ' ');
}
