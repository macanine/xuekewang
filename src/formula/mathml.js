import { decodeHtmlEntities, escapeHtmlAttr, escapeXmlText } from './decoder.js';

const MATHML_NS = 'http://www.w3.org/1998/Math/MathML';

export function parseXmlFragment(xmlString) {
  const tokens = [];
  const tokenRegex = /<!--[\s\S]*?-->|<\/?[A-Za-z_][\w:.-]*(?:\s+[^<>]*?)?\/?>|[^<]+/g;
  let match;
  while ((match = tokenRegex.exec(xmlString)) !== null) {
    tokens.push(match[0]);
  }

  const root = { type: 'root', children: [] };
  const stack = [root];

  for (const token of tokens) {
    if (token.startsWith('<!--')) continue;
    if (token.startsWith('</')) {
      const closeName = token.slice(2, -1).trim().toLowerCase();
      while (stack.length > 1) {
        const top = stack.pop();
        if (top.tag === closeName) break;
      }
      continue;
    }
    if (token.startsWith('<')) {
      const selfClosing = token.endsWith('/>');
      const inner = token.slice(1, selfClosing ? -2 : -1).trim();
      const spaceIdx = inner.search(/\s/);
      const tag = (spaceIdx === -1 ? inner : inner.slice(0, spaceIdx)).toLowerCase();
      const attrStr = spaceIdx === -1 ? '' : inner.slice(spaceIdx + 1);
      const attrs = {};
      const attrRegex = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
      let attrMatch;
      while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
        attrs[attrMatch[1]] = decodeHtmlEntities(attrMatch[2] !== undefined ? attrMatch[2] : attrMatch[3] || '');
      }
      const node = { type: 'element', tag, attrs, children: [] };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing) {
        stack.push(node);
      }
      continue;
    }
    const text = decodeHtmlEntities(token);
    if (text) {
      stack[stack.length - 1].children.push({ type: 'text', text });
    }
  }

  return root.children.find((child) => child.type === 'element' && child.tag === 'math') || null;
}

function expandMfencedNode(node) {
  const open = Object.prototype.hasOwnProperty.call(node.attrs, 'open') ? node.attrs.open : '(';
  const close = Object.prototype.hasOwnProperty.call(node.attrs, 'close') ? node.attrs.close : ')';
  const separatorsRaw = Object.prototype.hasOwnProperty.call(node.attrs, 'separators')
    ? node.attrs.separators.replace(/\s+/g, '')
    : ',';

  const elementChildren = node.children.filter((child) => child.type === 'element');
  const newChildren = [];

  if (open) {
    newChildren.push({
      type: 'element',
      tag: 'mo',
      attrs: { stretchy: 'true' },
      children: [{ type: 'text', text: open }],
    });
  }

  elementChildren.forEach((child, idx) => {
    newChildren.push(normalizeAstNode(child));
    if (idx < elementChildren.length - 1 && separatorsRaw.length > 0) {
      const sepChar = separatorsRaw[Math.min(idx, separatorsRaw.length - 1)];
      newChildren.push({
        type: 'element',
        tag: 'mo',
        attrs: { separator: 'true' },
        children: [{ type: 'text', text: sepChar }],
      });
    }
  });

  if (close) {
    newChildren.push({
      type: 'element',
      tag: 'mo',
      attrs: { stretchy: 'true' },
      children: [{ type: 'text', text: close }],
    });
  }

  return {
    type: 'element',
    tag: 'mrow',
    attrs: {},
    children: newChildren,
  };
}

function normalizeAstNode(node) {
  if (node.type === 'text') return node;
  if (node.tag === 'mfenced') {
    return expandMfencedNode(node);
  }
  return {
    type: 'element',
    tag: node.tag,
    attrs: { ...node.attrs },
    children: node.children.map(normalizeAstNode),
  };
}

function serializeAstNode(node) {
  if (node.type === 'text') {
    return escapeXmlText(node.text);
  }
  const attrsText = Object.entries(node.attrs)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => ` ${key}="${escapeHtmlAttr(value)}"`)
    .join('');
  const inner = node.children.map(serializeAstNode).join('');
  return `<${node.tag}${attrsText}>${inner}</${node.tag}>`;
}

export function normalizeMathML(rawXml, options = {}) {
  if (!rawXml || !rawXml.includes('<math')) return '';
  const ast = parseXmlFragment(rawXml);
  if (!ast) return '';
  const normalized = normalizeAstNode(ast);
  normalized.attrs.xmlns = MATHML_NS;
  normalized.attrs.display = options.display || 'inline';
  normalized.attrs.class = options.className ? `xkw-mathml ${options.className}` : 'xkw-mathml';
  if (options.latex) normalized.attrs['data-latex'] = options.latex;
  if (options.hash) normalized.attrs['data-formula-hash'] = options.hash;
  return serializeAstNode(normalized);
}
