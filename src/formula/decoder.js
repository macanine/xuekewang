import { FORMULA_CDN_BASE, MOBILE_ORIGIN } from '../config/constants.js';

const FORMULA_HASH_REGEX = /Upload\/formula\/([a-f0-9]+)\.(svg|png)(?:[?#]|$)/i;
const IMG_TAG_REGEX = /<img\b[^>]*>/gi;

const NAMED_HTML_ENTITIES = Object.freeze({
  nbsp: ' ',
  ensp: ' ',
  emsp: '　',
  thinsp: ' ',
  zwnj: '',
  zwj: '',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  amp: '&',
  times: '×',
  divide: '÷',
  plusmn: '±',
  minus: '−',
  deg: '°',
  middot: '·',
  bull: '•',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  laquo: '«',
  raquo: '»',
  le: '≤',
  ge: '≥',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  infin: '∞',
  radic: '√',
  prop: '∝',
  sim: '∼',
  cong: '≅',
  ang: '∠',
  perp: '⊥',
  rarr: '→',
  larr: '←',
  uarr: '↑',
  darr: '↓',
  harr: '↔',
  rArr: '⇒',
  hArr: '⇔',
  sup1: '¹',
  sup2: '²',
  sup3: '³',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
});

const HTML_ENTITY_REGEX = /&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-zA-Z][a-zA-Z0-9]+));/g;
const NBSP_ENTITY_REGEX = /&(?:amp;)?(?:nbsp|#160|#x0*a0);/gi;

export function sanitizeNbspHtml(html = '') {
  return String(html || '')
    .replace(NBSP_ENTITY_REGEX, ' ')
    .replace(/\u00a0/g, ' ');
}

export function decodeHtmlEntities(input = '') {
  return sanitizeNbspHtml(input)
    .replace(HTML_ENTITY_REGEX, (full, hex, dec, named) => {
      if (hex) {
        const codePoint = parseInt(hex, 16);
        if (codePoint === 0xa0) return ' ';
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : full;
      }
      if (dec) {
        const codePoint = parseInt(dec, 10);
        if (codePoint === 160) return ' ';
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : full;
      }
      if (Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, named)) {
        return NAMED_HTML_ENTITIES[named];
      }
      const lower = named.toLowerCase();
      if (lower === 'nbsp' || lower === 'ensp' || lower === 'thinsp') {
        return ' ';
      }
      return full;
    });
}

export function escapeXmlText(input = '') {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlAttr(input = '') {
  return escapeXmlText(input).replace(/"/g, '&quot;');
}

export function decodeMathMLBase64(encoded = '') {
  const clean = String(encoded).trim().replace(/\s+/g, '');
  if (!clean) return '';
  try {
    const binary = globalThis.atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let idx = 0; idx < binary.length; idx += 1) {
      bytes[idx] = binary.charCodeAt(idx);
    }
    return new TextDecoder('utf-8').decode(bytes).trim();
  } catch {
    return '';
  }
}

export function extractFormulaHash(src = '') {
  const match = String(src).match(FORMULA_HASH_REGEX);
  return match ? match[1].toLowerCase() : '';
}

export function buildFormulaSvgUrl(hash) {
  if (!hash) return '';
  return `${FORMULA_CDN_BASE}Upload/formula/${hash}.svg`;
}

export function buildFormulaPngUrl(hash) {
  if (!hash) return '';
  return `${FORMULA_CDN_BASE}Upload/formula/${hash}.png`;
}

export function resolveImageUrl(rawSrc = '', preferSvgForFormula = true) {
  const src = String(rawSrc).trim();
  if (!src) return '';
  const hash = extractFormulaHash(src);
  if (hash) {
    return preferSvgForFormula ? buildFormulaSvgUrl(hash) : buildFormulaPngUrl(hash);
  }
  if (/^https?:\/\//i.test(src) || src.startsWith('data:')) {
    return src;
  }
  if (src.startsWith('//')) {
    return `https:${src}`;
  }
  if (/^Upload\//i.test(src)) {
    return `${FORMULA_CDN_BASE}${src}`;
  }
  try {
    return new URL(src, MOBILE_ORIGIN).toString();
  } catch {
    return src;
  }
}

export function normalizeLatex(rawLatex = '') {
  const decoded = decodeHtmlEntities(rawLatex).trim();
  if (!decoded) return '';
  if (decoded.startsWith('$$') && decoded.endsWith('$$') && decoded.length > 4) {
    return decoded.slice(2, -2).trim();
  }
  if (decoded.startsWith('$') && decoded.endsWith('$') && decoded.length > 2) {
    return decoded.slice(1, -1).trim();
  }
  return decoded;
}

function readTagAttr(tagHtml, attrName) {
  const pattern = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = tagHtml.match(pattern);
  if (!match) return '';
  return match[1] !== undefined ? match[1] : match[2] || '';
}

export function collectFormulaRegistry(quesList = []) {
  const registry = new Map();

  const scanHtml = (html) => {
    if (!html) return;
    const matches = String(html).matchAll(IMG_TAG_REGEX);
    for (const match of matches) {
      const tag = match[0];
      const src = decodeHtmlEntities(readTagAttr(tag, 'src'));
      const hash = extractFormulaHash(src);
      if (!hash) continue;

      const rawMathml = readTagAttr(tag, 'mathml').trim();
      const rawLatex = readTagAttr(tag, 'latex').trim();
      const existing = registry.get(hash) || {
        hash,
        svgUrl: buildFormulaSvgUrl(hash),
        pngUrl: buildFormulaPngUrl(hash),
        mathmlBase64: '',
        mathml: '',
        latex: '',
      };

      if (rawMathml && !existing.mathml) {
        const decodedMathml = decodeMathMLBase64(rawMathml);
        if (decodedMathml.includes('<math')) {
          existing.mathmlBase64 = rawMathml;
          existing.mathml = decodedMathml;
        }
      }
      if (rawLatex && !existing.latex) {
        existing.latex = normalizeLatex(rawLatex);
      }

      registry.set(hash, existing);
    }
  };

  for (const question of quesList) {
    scanHtml(question.quesAnswer);
    scanHtml(question.quesParse);
    scanHtml(question.quesBody);
  }

  return registry;
}
