import { escapeHtmlAttr, escapeXmlText } from './decoder.js';
import { parseXmlFragment } from './mathml.js';

const OMML_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math';

function getNodeText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text;
  return (node.children || []).map(getNodeText).join('');
}

function getElementChildren(node) {
  return (node.children || []).filter((child) => child.type === 'element');
}

function buildRun(text, isNormal = false, isTextNode = false) {
  const normalizedText = String(text);
  if (!normalizedText) return '';
  const rPr = isNormal ? '<m:rPr><m:nor/></m:rPr>' : '';
  const wRPr = isTextNode
    ? '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体" w:cs="Times New Roman"/></w:rPr>'
    : '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math" w:eastAsia="宋体"/></w:rPr>';
  return `<m:r>${rPr}${wRPr}<m:t xml:space="preserve">${escapeXmlText(normalizedText)}</m:t></m:r>`;
}

function convertNode(node) {
  if (!node) return '';
  if (node.type === 'text') {
    const trimmed = node.text;
    return trimmed.trim() ? buildRun(trimmed, true) : '';
  }

  const tag = node.tag;
  const elems = getElementChildren(node);

  switch (tag) {
    case 'math':
    case 'mrow':
    case 'mstyle':
    case 'mpadded':
    case 'mphantom':
      return (node.children || []).map(convertNode).join('');

    case 'mi': {
      const text = getNodeText(node);
      const normal = node.attrs.mathvariant === 'normal' || text.length > 1;
      return buildRun(text, normal);
    }

    case 'mn':
    case 'ms':
      return buildRun(getNodeText(node), true);

    case 'mtext':
      return buildRun(getNodeText(node), true, true);

    case 'mo':
      return buildRun(getNodeText(node), false);

    case 'mspace':
      return buildRun(' ', true);

    case 'mfrac': {
      const num = convertNode(elems[0]);
      const den = convertNode(elems[1]);
      return `<m:f><m:num>${num}</m:num><m:den>${den}</m:den></m:f>`;
    }

    case 'msub': {
      const base = convertNode(elems[0]);
      const sub = convertNode(elems[1]);
      return `<m:sSub><m:e>${base}</m:e><m:sub>${sub}</m:sub></m:sSub>`;
    }

    case 'msup': {
      const base = convertNode(elems[0]);
      const sup = convertNode(elems[1]);
      return `<m:sSup><m:e>${base}</m:e><m:sup>${sup}</m:sup></m:sSup>`;
    }

    case 'msubsup': {
      const base = convertNode(elems[0]);
      const sub = convertNode(elems[1]);
      const sup = convertNode(elems[2]);
      return `<m:sSubSup><m:e>${base}</m:e><m:sub>${sub}</m:sub><m:sup>${sup}</m:sup></m:sSubSup>`;
    }

    case 'msqrt': {
      const body = (node.children || []).map(convertNode).join('');
      return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${body}</m:e></m:rad>`;
    }

    case 'mroot': {
      const base = convertNode(elems[0]);
      const degree = convertNode(elems[1]);
      return `<m:rad><m:deg>${degree}</m:deg><m:e>${base}</m:e></m:rad>`;
    }

    case 'mfenced': {
      const open = Object.prototype.hasOwnProperty.call(node.attrs, 'open') ? node.attrs.open : '(';
      const close = Object.prototype.hasOwnProperty.call(node.attrs, 'close') ? node.attrs.close : ')';
      const sep = Object.prototype.hasOwnProperty.call(node.attrs, 'separators') ? node.attrs.separators : ',';
      const dPrParts = [
        `<m:begChr m:val="${escapeHtmlAttr(open)}"/>`,
        `<m:endChr m:val="${escapeHtmlAttr(close)}"/>`,
      ];
      if (sep && sep !== ',') {
        dPrParts.push(`<m:sepChr m:val="${escapeHtmlAttr(sep[0])}"/>`);
      }
      const entries = elems.map((el) => `<m:e>${convertNode(el)}</m:e>`).join('');
      return `<m:d><m:dPr>${dPrParts.join('')}</m:dPr>${entries || '<m:e/>'}</m:d>`;
    }

    case 'mover': {
      const base = convertNode(elems[0]);
      const over = elems[1];
      const overText = getNodeText(over).trim();
      if (overText.length === 1 && /^[¯ˉ‾→⃗^ˆ˜~·˙¨]$/.test(overText)) {
        return `<m:acc><m:accPr><m:chr m:val="${escapeHtmlAttr(overText)}"/></m:accPr><m:e>${base}</m:e></m:acc>`;
      }
      return `<m:limUpp><m:e>${base}</m:e><m:lim>${convertNode(over)}</m:lim></m:limUpp>`;
    }

    case 'munder': {
      const base = convertNode(elems[0]);
      const under = convertNode(elems[1]);
      return `<m:limLow><m:e>${base}</m:e><m:lim>${under}</m:lim></m:limLow>`;
    }

    case 'munderover': {
      const base = convertNode(elems[0]);
      const under = convertNode(elems[1]);
      const over = convertNode(elems[2]);
      return `<m:limUpp><m:e><m:limLow><m:e>${base}</m:e><m:lim>${under}</m:lim></m:limLow></m:e><m:lim>${over}</m:lim></m:limUpp>`;
    }

    case 'mtable': {
      const rows = elems
        .filter((el) => el.tag === 'mtr')
        .map((row) => {
          const cells = getElementChildren(row)
            .map((cell) => `<m:e>${convertNode(cell)}</m:e>`)
            .join('');
          return `<m:mr>${cells}</m:mr>`;
        })
        .join('');
      return `<m:m>${rows}</m:m>`;
    }

    default:
      return (node.children || []).map(convertNode).join('');
  }
}

export function mathmlToOmml(rawMathml) {
  const ast = parseXmlFragment(rawMathml);
  if (!ast) return '';
  const body = convertNode(ast);
  if (!body) return '';
  return `<m:oMath xmlns:m="${OMML_NS}">${body}</m:oMath>`;
}
