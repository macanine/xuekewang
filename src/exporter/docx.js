import {
  decodeHtmlEntities,
  decodeMathMLBase64,
  escapeHtmlAttr,
  escapeXmlText,
  extractFormulaHash,
  mathmlToOmml,
  resolveImageUrl,
  stripMarkerPrefix,
} from '../formula/index.js';
import { collectMediaAssets } from './media.js';
import { createZipBytes } from './zip.js';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const M_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const PIC_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture';

const EMU_PER_PX = 9525;
const TWIPS_PER_MM = 56.692913;
const VOID_HTML_TAGS = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'col']);

function parseMargins(pageMargins = '18,15,22,15') {
  const vals = String(pageMargins)
    .split(',')
    .map((v) => Number(v));
  if (vals.length === 4 && vals.every((v) => Number.isFinite(v) && v >= 8 && v <= 55)) {
    return vals;
  }
  return [18, 15, 22, 15];
}

function sanitizeFileName(name = '试卷') {
  return (
    String(name || '试卷')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120) || '试卷'
  );
}

function pickWordFontNames(fontStack = '') {
  const lower = String(fontStack).toLowerCase();
  let eastAsia = '宋体';
  if (lower.includes('microsoft yahei') || lower.includes('pingfang')) eastAsia = 'Microsoft YaHei';
  else if (lower.includes('simhei') || lower.includes('noto sans')) eastAsia = 'SimHei';
  else if (lower.includes('kaiti')) eastAsia = 'KaiTi';
  else if (lower.includes('fangsong')) eastAsia = 'FangSong';
  const ascii =
    !fontStack || lower.includes('times new roman') || eastAsia === '宋体'
      ? 'Times New Roman'
      : eastAsia;
  return { ascii, eastAsia };
}

function buildWordRFontsXml(fonts) {
  const ascii = escapeHtmlAttr(fonts.ascii);
  const eastAsia = escapeHtmlAttr(fonts.eastAsia);
  return `<w:rFonts w:ascii="${ascii}" w:hAnsi="${ascii}" w:eastAsia="${eastAsia}" w:cs="${ascii}"/>`;
}

function pxToHalfPoints(pxValue, fallbackPx = 16) {
  const px = parseFloat(pxValue) || fallbackPx;
  // 1px = 0.75pt = 1.5 half-points
  return Math.max(14, Math.round(px * 1.5));
}

function parseHtmlToAst(html = '') {
  const tokens = [];
  const regex = /<!--[\s\S]*?-->|<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+[^<>]*?)?\/?>|[^<]+/g;
  let match;
  while ((match = regex.exec(String(html))) !== null) {
    tokens.push(match[0]);
  }

  const root = { type: 'root', children: [] };
  const stack = [root];

  for (const token of tokens) {
    if (token.startsWith('<!--')) continue;
    if (token.startsWith('</')) {
      const closeTag = token.slice(2, -1).trim().toLowerCase();
      for (let idx = stack.length - 1; idx >= 1; idx -= 1) {
        if (stack[idx].tag === closeTag) {
          stack.length = idx;
          break;
        }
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
      const attrRegex = /([A-Za-z_][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
      let attrMatch;
      while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
        const key = attrMatch[1].toLowerCase();
        const val = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
        attrs[key] = decodeHtmlEntities(val);
      }
      const node = { type: 'element', tag, attrs, children: [] };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing && !VOID_HTML_TAGS.has(tag)) {
        stack.push(node);
      }
      continue;
    }
    const text = decodeHtmlEntities(token).replace(/\u00a0/g, ' ');
    if (text) {
      stack[stack.length - 1].children.push({ type: 'text', text });
    }
  }

  return root;
}

function resolveImgDescriptor(attrs, registry) {
  const rawSrc = attrs.src || '';
  const hash = extractFormulaHash(rawSrc);
  const reg = hash && registry ? registry.get(hash) : null;

  let mathml = '';
  if (attrs.mathml) {
    mathml = decodeMathMLBase64(attrs.mathml);
  } else if (reg?.mathml) {
    mathml = reg.mathml;
  }

  const isFormula = Boolean(hash || mathml || attrs.latex);
  const url = resolveImageUrl(rawSrc, false);
  const attrWidth = Number.parseFloat(attrs.width) || 0;
  const attrHeight = Number.parseFloat(attrs.height) || 0;

  return { isFormula, hash, mathml, url, attrWidth, attrHeight };
}

export function extractRequiredMediaItems(paper, settings = {}) {
  const mode = settings.mode || 'q';
  const includeQ = mode !== 'a';
  const includeA = mode === 'qa' || mode === 'a' || mode === 'qe';
  const includeParse = settings.includeParse !== false;
  const registry = paper.formulaRegistry || new Map();
  const items = [];

  const scanHtml = (html) => {
    if (!html) return;
    const ast = parseHtmlToAst(html);
    const walk = (node) => {
      if (node.type === 'element' && node.tag === 'img') {
        const desc = resolveImgDescriptor(node.attrs, registry);
        // Skip fetching image if we already have native MathML that converts cleanly to OMML!
        if (desc.mathml && mathmlToOmml(desc.mathml)) return;
        if (desc.url) {
          items.push({ url: desc.url, isFormula: desc.isFormula });
        }
        return;
      }
      for (const child of node.children || []) walk(child);
    };
    walk(ast);
  };

  for (const section of paper.sections || []) {
    for (const q of section.questions || []) {
      if (includeQ) {
        scanHtml(q.frontExplain);
        scanHtml(q.bodyHtml);
        scanHtml(q.afterExplain);
      }
      if (includeA) {
        scanHtml(q.answerHtml);
        if (includeParse) scanHtml(q.parseHtml);
      }
    }
  }

  return items;
}

function buildRunXml(text, fmt = {}, fonts = null) {
  if (!text) return '';
  const rPrParts = [];
  if (fonts) rPrParts.push(buildWordRFontsXml(fonts));
  if (fmt.bold) rPrParts.push('<w:b/><w:bCs/>');
  if (fmt.italic) rPrParts.push('<w:i/><w:iCs/>');
  if (fmt.underline) rPrParts.push('<w:u w:val="single"/>');
  if (fmt.vertAlign) rPrParts.push(`<w:vertAlign w:val="${fmt.vertAlign}"/>`);
  if (fmt.halfPoints) rPrParts.push(`<w:sz w:val="${fmt.halfPoints}"/><w:szCs w:val="${fmt.halfPoints}"/>`);
  if (fmt.color) rPrParts.push(`<w:color w:val="${fmt.color}"/>`);
  const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';
  return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXmlText(text)}</w:t></w:r>`;
}

function buildInlineImageRunXml(media, ctx, desc) {
  const docPrId = ctx.nextDrawingId();
  const bodySizePx = ctx.bodySizePx;
  let widthPx = desc.attrWidth || media.widthPx || 40;
  let heightPx = desc.attrHeight || media.heightPx || 18;

  if (media.isFormula) {
    const ratio = Math.max(0.8, Math.min(2, bodySizePx / 14));
    widthPx = Math.round(widthPx * ratio);
    heightPx = Math.round(heightPx * ratio);
  } else if (widthPx > ctx.maxContentWidthPx) {
    const scale = ctx.maxContentWidthPx / widthPx;
    widthPx = Math.round(widthPx * scale);
    heightPx = Math.round(heightPx * scale);
  }

  const cx = Math.max(9525, Math.round(widthPx * EMU_PER_PX));
  const cy = Math.max(9525, Math.round(heightPx * EMU_PER_PX));
  // Slightly lower tall inline formulas so they align visually with Chinese text baseline
  const baselineDropHalfPt = media.isFormula ? -Math.min(8, Math.max(2, Math.round((heightPx - bodySizePx * 0.65) * 0.35))) : 0;
  const rPr = baselineDropHalfPt < 0 ? `<w:rPr><w:position w:val="${baselineDropHalfPt}"/></w:rPr>` : '';

  return (
    `<w:r>${rPr}<w:drawing>` +
    `<wp:inline distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${docPrId}" name="Picture ${docPrId}"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic>` +
    `<pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${escapeHtmlAttr(media.fileName)}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${media.rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic>` +
    `</a:graphicData></a:graphic>` +
    `</wp:inline>` +
    `</w:drawing></w:r>`
  );
}

function buildParagraphXml(inlinesXml, pOptions = {}) {
  const pPrParts = [];
  if (pOptions.align) pPrParts.push(`<w:jc w:val="${pOptions.align}"/>`);
  if (pOptions.spaceBefore !== undefined || pOptions.spaceAfter !== undefined || pOptions.lineTwips !== undefined) {
    const attrs = [];
    if (pOptions.spaceBefore !== undefined) attrs.push(`w:before="${Math.round(pOptions.spaceBefore)}"`);
    if (pOptions.spaceAfter !== undefined) attrs.push(`w:after="${Math.round(pOptions.spaceAfter)}"`);
    if (pOptions.lineTwips !== undefined) {
      attrs.push(`w:line="${Math.round(pOptions.lineTwips)}"`, 'w:lineRule="auto"');
    }
    pPrParts.push(`<w:spacing ${attrs.join(' ')}/>`);
  }
  if (pOptions.indentLeft || pOptions.hanging) {
    const indAttrs = [];
    if (pOptions.indentLeft) indAttrs.push(`w:left="${Math.round(pOptions.indentLeft)}"`);
    if (pOptions.hanging) indAttrs.push(`w:hanging="${Math.round(pOptions.hanging)}"`);
    pPrParts.push(`<w:ind ${indAttrs.join(' ')}/>`);
  }
  if (pOptions.keepNext) pPrParts.push('<w:keepNext/>');
  if (pOptions.pageBreakBefore) pPrParts.push('<w:pageBreakBefore/>');
  const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join('')}</w:pPr>` : '';
  return `<w:p>${pPr}${inlinesXml}</w:p>`;
}

function convertTableNodeToXml(tableNode, ctx) {
  const isOptionsTable = (tableNode.attrs?.name || '').toLowerCase() === 'optionstable';
  const rows = [];
  const collectRows = (node) => {
    for (const child of node.children || []) {
      if (child.type !== 'element') continue;
      if (child.tag === 'tr') rows.push(child);
      else if (child.tag === 'tbody' || child.tag === 'thead' || child.tag === 'tfoot') collectRows(child);
    }
  };
  collectRows(tableNode);
  if (!rows.length) return '';

  const maxCols = Math.max(
    1,
    ...rows.map((r) => (r.children || []).filter((c) => c.type === 'element' && (c.tag === 'td' || c.tag === 'th')).length),
  );
  const colWidthTwips = Math.floor(ctx.contentWidthTwips / maxCols);

  const borders = isOptionsTable
    ? '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>'
    : '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="666666"/><w:left w:val="single" w:sz="4" w:color="666666"/><w:bottom w:val="single" w:sz="4" w:color="666666"/><w:right w:val="single" w:sz="4" w:color="666666"/><w:insideH w:val="single" w:sz="4" w:color="666666"/><w:insideV w:val="single" w:sz="4" w:color="666666"/></w:tblBorders>';

  const gridCols = Array.from({ length: maxCols }, () => `<w:gridCol w:w="${colWidthTwips}"/>`).join('');
  const rowsXml = rows
    .map((row) => {
      const cells = (row.children || []).filter((c) => c.type === 'element' && (c.tag === 'td' || c.tag === 'th'));
      const cellsXml = cells
        .map((cell) => {
          const cellBlocks = convertChildrenToBlocks(cell.children, ctx, {
            spaceAfter: 40,
            lineTwips: ctx.lineTwips,
          });
          const content = cellBlocks.length ? cellBlocks.join('') : '<w:p/>';
          return `<w:tc><w:tcPr><w:tcW w:w="${colWidthTwips}" w:type="dxa"/></w:tcPr>${content}</w:tc>`;
        })
        .join('');
      return `<w:tr>${cellsXml}</w:tr>`;
    })
    .join('');

  return (
    `<w:tbl>` +
    `<w:tblPr><w:tblW w:w="${ctx.contentWidthTwips}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${borders}</w:tblPr>` +
    `<w:tblGrid>${gridCols}</w:tblGrid>` +
    `${rowsXml}` +
    `</w:tbl>`
  );
}

function convertChildrenToBlocks(children, ctx, basePOptions = {}, prefixXml = '') {
  const blocks = [];
  let currentRuns = prefixXml ? [prefixXml] : [];
  let isFirstParagraph = true;

  const flushRuns = () => {
    if (!currentRuns.length) return;
    const pOpts = isFirstParagraph
      ? basePOptions
      : { ...basePOptions, pageBreakBefore: false, hanging: 0 };
    blocks.push(buildParagraphXml(currentRuns.join(''), pOpts));
    currentRuns = [];
    isFirstParagraph = false;
  };

  const walkInline = (node, fmt = {}) => {
    if (!node) return;
    if (node.type === 'text') {
      const cleaned = node.text.replace(/\r?\n/g, '');
      if (cleaned) currentRuns.push(buildRunXml(cleaned, fmt, ctx.fonts));
      return;
    }
    if (node.type !== 'element') return;
    const tag = node.tag;

    if (tag === 'table') {
      flushRuns();
      const tblXml = convertTableNodeToXml(node, ctx);
      if (tblXml) blocks.push(tblXml);
      return;
    }

    if (tag === 'p' || tag === 'div') {
      const hasExistingRuns = currentRuns.length > 0 && !(isFirstParagraph && prefixXml && currentRuns.length === 1);
      if (hasExistingRuns) flushRuns();
      for (const child of node.children || []) walkInline(child, fmt);
      flushRuns();
      return;
    }

    if (tag === 'br') {
      flushRuns();
      return;
    }

    if (tag === 'img') {
      const desc = resolveImgDescriptor(node.attrs, ctx.registry);
      if (desc.mathml) {
        const omml = mathmlToOmml(desc.mathml);
        if (omml) {
          currentRuns.push(omml);
          return;
        }
      }
      const media = ctx.mediaMap.get(desc.url);
      if (media) {
        currentRuns.push(buildInlineImageRunXml(media, ctx, desc));
      } else if (node.attrs.latex) {
        currentRuns.push(buildRunXml(node.attrs.latex, { ...fmt, italic: true }, ctx.fonts));
      }
      return;
    }

    const nextFmt = { ...fmt };
    if (tag === 'b' || tag === 'strong') nextFmt.bold = true;
    if (tag === 'i' || tag === 'em') nextFmt.italic = true;
    if (tag === 'u') nextFmt.underline = true;
    if (tag === 'sup') nextFmt.vertAlign = 'superscript';
    if (tag === 'sub') nextFmt.vertAlign = 'subscript';

    for (const child of node.children || []) {
      walkInline(child, nextFmt);
    }
  };

  for (const child of children || []) {
    walkInline(child, {});
  }
  flushRuns();
  return blocks;
}

function buildFooterXml(pageFont, pageSizePx, pageBold) {
  const fonts = pickWordFontNames(pageFont);
  const halfPt = pxToHalfPoints(pageSizePx, 12);
  const boldXml = pageBold ? '<w:b/><w:bCs/>' : '';
  const rPr = `<w:rPr>${buildWordRFontsXml(fonts)}${boldXml}<w:sz w:val="${halfPt}"/><w:szCs w:val="${halfPt}"/></w:rPr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="${W_NS}">
  <w:p>
    <w:pPr><w:jc w:val="center"/></w:pPr>
    <w:r>${rPr}<w:t xml:space="preserve">第 </w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>
    <w:r>${rPr}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>
    <w:r>${rPr}<w:t>1</w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>
    <w:r>${rPr}<w:t xml:space="preserve"> 页 / 共 </w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>
    <w:r>${rPr}<w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>
    <w:r>${rPr}<w:t>1</w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>
    <w:r>${rPr}<w:t xml:space="preserve"> 页</w:t></w:r>
  </w:p>
</w:ftr>`;
}

function buildStylesXml(settings) {
  const fonts = pickWordFontNames(settings.font);
  const bodyHalfPt = pxToHalfPoints(settings.size, 16);
  const lineTwips = Math.round((Number(settings.lineHeight) || 1.5) * 240);
  const rFontsXml = buildWordRFontsXml(fonts);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W_NS}">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        ${rFontsXml}
        <w:sz w:val="${bodyHalfPt}"/>
        <w:szCs w:val="${bodyHalfPt}"/>
        <w:lang w:val="en-US" w:eastAsia="zh-CN"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="100" w:line="${lineTwips}" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr>
      ${rFontsXml}
      <w:sz w:val="${bodyHalfPt}"/>
      <w:szCs w:val="${bodyHalfPt}"/>
    </w:rPr>
  </w:style>
</w:styles>`;
}

function buildContentTypesXml(mediaMap, hasFooter) {
  const extDefaults = new Map([
    ['rels', 'application/vnd.openxmlformats-package.relationships+xml'],
    ['xml', 'application/xml'],
  ]);
  for (const media of mediaMap.values()) {
    if (!extDefaults.has(media.ext)) {
      extDefaults.set(media.ext, media.mimeType);
    }
  }
  const defaultsXml = Array.from(extDefaults.entries())
    .map(([ext, mime]) => `  <Default Extension="${ext}" ContentType="${mime}"/>`)
    .join('\n');

  const footerOverride = hasFooter
    ? '\n  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
${defaultsXml}
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${footerOverride}
</Types>`;
}

function buildRootRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
}

function buildDocumentRelsXml(mediaMap, hasFooter) {
  const rels = [
    '  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
  ];
  if (hasFooter) {
    rels.push(
      '  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>',
    );
  }
  for (const media of mediaMap.values()) {
    rels.push(
      `  <Relationship Id="${media.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${media.target}"/>`,
    );
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${rels.join('\n')}
</Relationships>`;
}

export function buildDocxBytes(paper, settings = {}, mediaMap = new Map()) {
  const mode = settings.mode || 'q';
  const includeQ = mode !== 'a';
  const includeInlineA = mode === 'qa' || mode === 'a';
  const answersAtEnd = mode === 'qe';
  const includeParse = settings.includeParse !== false;
  const showPageNumber = settings.showPageNumber !== false;
  const blockEdits = settings.documentEdits || {};

  const [mTop, mRight, mBottom, mLeft] = parseMargins(settings.pageMargins);
  const contentWidthMm = Math.max(80, 210 - mLeft - mRight);
  const contentWidthTwips = Math.round(contentWidthMm * TWIPS_PER_MM);
  const maxContentWidthPx = Math.round(contentWidthMm * (96 / 25.4));

  const bodySizePx = parseFloat(settings.size) || 16;
  const titleHalfPt = pxToHalfPoints(settings.titleSize, 24);
  const sectionHalfPt = pxToHalfPoints(bodySizePx * 1.05, 17);
  const lineTwips = Math.round((Number(settings.lineHeight) || 1.5) * 240);
  const qSpaceAfterTwips = Math.round((Number(settings.questionSpacing) || 10) * 15);
  const align = settings.contentAlign === 'justify' ? 'both' : 'left';

  let drawingSeq = 1;
  const docFonts = pickWordFontNames(settings.font);
  const ctx = {
    registry: paper.formulaRegistry || new Map(),
    mediaMap,
    fonts: docFonts,
    bodySizePx,
    contentWidthTwips,
    maxContentWidthPx,
    lineTwips,
    nextDrawingId() {
      const id = drawingSeq;
      drawingSeq += 1;
      return id;
    },
  };

  const bodyBlocks = [];
  const title = settings.title !== undefined && settings.title !== '' ? settings.title : paper.title || '试卷';
  if (title) {
    bodyBlocks.push(
      buildParagraphXml(buildRunXml(title, { bold: true, halfPoints: titleHalfPt }, docFonts), {
        align: 'center',
        spaceBefore: 0,
        spaceAfter: 240,
        lineTwips: 320,
      }),
    );
  }

  const appendAnswerAndParse = (targetList, question, extraPOpts = {}) => {
    const answerClean = stripMarkerPrefix(question.answerHtml, ['【答案】']);
    if (answerClean) {
      const ansAst = parseHtmlToAst(answerClean);
      const blocks = convertChildrenToBlocks(
        ansAst.children,
        ctx,
        { align, lineTwips, spaceAfter: 80, ...extraPOpts },
        buildRunXml('【答案】', { bold: true }, docFonts),
      );
      targetList.push(...blocks);
    }
    if (includeParse) {
      const parseClean = stripMarkerPrefix(question.parseHtml, ['【解析】', '【详解】']);
      if (parseClean) {
        const parseAst = parseHtmlToAst(parseClean);
        const blocks = convertChildrenToBlocks(
          parseAst.children,
          ctx,
          { align, lineTwips, spaceAfter: qSpaceAfterTwips },
          buildRunXml('【解析】', { bold: true }, docFonts),
        );
        targetList.push(...blocks);
      }
    }
  };

  const endAnswersBlocks = [];

  for (const section of paper.sections || []) {
    if (includeQ) {
      bodyBlocks.push(
        buildParagraphXml(buildRunXml(section.title, { bold: true, halfPoints: sectionHalfPt }, docFonts), {
          spaceBefore: 200,
          spaceAfter: 120,
          keepNext: true,
        }),
      );
    }

    for (const question of section.questions || []) {
      const qEdit = blockEdits[`question-${question.index}`] || null;
      const aEdit = blockEdits[`answer-${question.index}`] || null;

      if (includeQ) {
        if (qEdit?.breakBefore) {
          bodyBlocks.push(buildParagraphXml('<w:r><w:br w:type="page"/></w:r>', { spaceAfter: 0 }));
        }
        if (question.frontExplain) {
          const frontAst = parseHtmlToAst(question.frontExplain);
          bodyBlocks.push(...convertChildrenToBlocks(frontAst.children, ctx, { align, lineTwips, spaceAfter: 80 }));
        }

        const bodyClean = stripMarkerPrefix(question.bodyHtml, ['【题文】']);
        const bodyAst = parseHtmlToAst(bodyClean);
        const qBlocks = convertChildrenToBlocks(
          bodyAst.children,
          ctx,
          { align, lineTwips, spaceAfter: includeInlineA ? 80 : qSpaceAfterTwips },
          buildRunXml(`${question.index}. `, { bold: true }, docFonts),
        );
        bodyBlocks.push(...qBlocks);

        if (question.afterExplain) {
          const afterAst = parseHtmlToAst(question.afterExplain);
          bodyBlocks.push(...convertChildrenToBlocks(afterAst.children, ctx, { align, lineTwips, spaceAfter: 80 }));
        }

        if (includeInlineA) {
          appendAnswerAndParse(bodyBlocks, question);
        }

        if (qEdit?.lines > 0) {
          for (let lineIdx = 0; lineIdx < qEdit.lines; lineIdx += 1) {
            bodyBlocks.push(buildParagraphXml('', { lineTwips: Math.round(lineTwips * 1.15), spaceAfter: 60 }));
          }
        }
        if (qEdit?.breakAfter) {
          bodyBlocks.push(buildParagraphXml('<w:r><w:br w:type="page"/></w:r>', { spaceAfter: 0 }));
        }
      } else if (includeInlineA) {
        if (aEdit?.breakBefore) {
          bodyBlocks.push(buildParagraphXml('<w:r><w:br w:type="page"/></w:r>', { spaceAfter: 0 }));
        }
        bodyBlocks.push(
          buildParagraphXml(buildRunXml(`第 ${question.index} 题`, { bold: true }, docFonts), {
            spaceBefore: 120,
            spaceAfter: 60,
            keepNext: true,
          }),
        );
        appendAnswerAndParse(bodyBlocks, question);
      }

      if (answersAtEnd && (question.answerHtml || question.parseHtml)) {
        if (aEdit?.breakBefore) {
          endAnswersBlocks.push(buildParagraphXml('<w:r><w:br w:type="page"/></w:r>', { spaceAfter: 0 }));
        }
        endAnswersBlocks.push(
          buildParagraphXml(buildRunXml(`第 ${question.index} 题解析`, { bold: true }, docFonts), {
            spaceBefore: 120,
            spaceAfter: 60,
            keepNext: true,
          }),
        );
        appendAnswerAndParse(endAnswersBlocks, question);
      }
    }
  }

  if (answersAtEnd && endAnswersBlocks.length) {
    bodyBlocks.push(buildParagraphXml('<w:r><w:br w:type="page"/></w:r>', { spaceAfter: 0 }));
    bodyBlocks.push(
      buildParagraphXml(buildRunXml('参考答案与解析', { bold: true, halfPoints: sectionHalfPt }, docFonts), {
        align: 'center',
        spaceBefore: 120,
        spaceAfter: 180,
        keepNext: true,
      }),
    );
    bodyBlocks.push(...endAnswersBlocks);
  }

  const footerRefXml = showPageNumber ? '<w:footerReference w:type="default" r:id="rId2"/>' : '';
  const sectPrXml =
    `<w:sectPr>${footerRefXml}` +
    `<w:pgSz w:w="11906" w:h="16838"/>` +
    `<w:pgMar w:top="${Math.round(mTop * TWIPS_PER_MM)}" w:right="${Math.round(mRight * TWIPS_PER_MM)}" w:bottom="${Math.round(mBottom * TWIPS_PER_MM)}" w:left="${Math.round(mLeft * TWIPS_PER_MM)}" w:header="450" w:footer="450" w:gutter="0"/>` +
    `</w:sectPr>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}" xmlns:m="${M_NS}" xmlns:wp="${WP_NS}" xmlns:a="${A_NS}" xmlns:pic="${PIC_NS}">
  <w:body>
    ${bodyBlocks.join('\n    ')}
    ${sectPrXml}
  </w:body>
</w:document>`;

  const zipEntries = [
    { name: '[Content_Types].xml', data: buildContentTypesXml(mediaMap, showPageNumber) },
    { name: '_rels/.rels', data: buildRootRelsXml() },
    { name: 'word/_rels/document.xml.rels', data: buildDocumentRelsXml(mediaMap, showPageNumber) },
    { name: 'word/styles.xml', data: buildStylesXml(settings) },
    { name: 'word/document.xml', data: documentXml },
  ];

  if (showPageNumber) {
    zipEntries.push({
      name: 'word/footer1.xml',
      data: buildFooterXml(settings.pageFont || settings.font, settings.pageSize || '12px', settings.pageBold !== false),
    });
  }

  for (const media of mediaMap.values()) {
    zipEntries.push({ name: media.zipPath, data: media.bytes });
  }

  return createZipBytes(zipEntries);
}

export async function generateDocxBlob(paper, settings = {}, options = {}) {
  const requiredItems = extractRequiredMediaItems(paper, settings);
  const mediaMap = await collectMediaAssets(requiredItems, {
    fetcher: options.fetcher,
    concurrency: options.concurrency || 6,
    onProgress: options.onProgress,
  });
  const bytes = buildDocxBytes(paper, settings, mediaMap);
  return {
    blob: new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }),
    bytes,
    stats: {
      embeddedMedia: mediaMap.size,
      requestedMedia: requiredItems.length,
      sizeBytes: bytes.length,
    },
  };
}

export async function downloadDocxDocument(paper, settings = {}, options = {}) {
  const { blob, stats } = await generateDocxBlob(paper, settings, options);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitizeFileName(settings.title || paper.title)}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return stats;
}
