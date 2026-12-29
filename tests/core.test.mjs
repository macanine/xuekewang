import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePaperData, numberToChinese } from '../src/crawler/nuxt-extractor.js';
import { buildMarkdownDocument } from '../src/exporter/markdown.js';
import { buildWordHtmlDocument } from '../src/exporter/word.js';
import {
  collectFormulaRegistry,
  decodeHtmlEntities,
  decodeMathMLBase64,
  mathmlToOmml,
  normalizeMathML,
  transformFormulaForWord,
  transformFormulaHtml,
} from '../src/formula/index.js';
import { buildPreviewContentHtml } from '../src/preview/document-builder.js';
import {
  MOBILE_SPOOF_UA,
  applyMobileNavigatorHook,
  buildMobilePaperUrl,
  isCanonicalMobilePaperUrl,
  isDesktopUserAgent,
  parsePaperIdentityFromUrl,
  resolveMobileTargetUrl,
} from '../src/router/index.js';

const SAMPLE_MATHML_B64 = Buffer.from(
  '<math><mrow><mi>a</mi><mo>=</mo><mfrac><mrow><msup><mi>d</mi><mn>2</mn></msup></mrow><mrow><mn>2</mn><mi>x</mi></mrow></mfrac><mfenced open="(" close=")"><mrow><mfrac><mn>1</mn><mrow><mi mathvariant="normal">Δ</mi><msubsup><mi>t</mi><mn>2</mn><mn>2</mn></msubsup></mrow></mfrac><mo>−</mo><mfrac><mn>1</mn><mrow><mi mathvariant="normal">Δ</mi><msubsup><mi>t</mi><mn>1</mn><mn>2</mn></msubsup></mrow></mfrac></mrow></mfenced></mrow></math>',
  'utf8',
).toString('base64');

test('router converts PC zujuan paper URL to canonical mzujuan URL', () => {
  const resolved = resolveMobileTargetUrl('https://zujuan.xkw.com/13p3601329.html');
  assert.equal(resolved.isPaper, true);
  assert.equal(
    resolved.targetUrl,
    'https://mzujuan.xkw.com/13p3601329.html?target=paper_detail&paperId=3601329&subjectId=13',
  );
  assert.equal(isCanonicalMobilePaperUrl(resolved.targetUrl), true);

  const fromQuery = parsePaperIdentityFromUrl(
    'https://zujuan.xkw.com/detail/paperDetail?paperId=3601329&subjectId=13',
  );
  assert.deepEqual(fromQuery, {
    kind: 'paper',
    bankId: '13',
    paperId: '3601329',
    quesId: '',
  });
  assert.equal(
    buildMobilePaperUrl(fromQuery.bankId, fromQuery.paperId),
    'https://mzujuan.xkw.com/13p3601329.html?target=paper_detail&paperId=3601329&subjectId=13',
  );
});

test('formula decoder preserves UTF-8 Greek/math symbols and normalizes mfenced', () => {
  const decoded = decodeMathMLBase64(SAMPLE_MATHML_B64);
  assert.ok(decoded.includes('Δ'), 'should preserve UTF-8 Delta');
  assert.ok(decoded.includes('−'), 'should preserve UTF-8 minus sign');

  const normalized = normalizeMathML(decoded, { latex: 'a=\\frac{d^2}{2x}', hash: '67ca2cb5' });
  assert.ok(normalized.includes('xmlns="http://www.w3.org/1998/Math/MathML"'));
  assert.ok(!normalized.includes('<mfenced'), 'should expand deprecated mfenced to mrow+mo');
  assert.ok(normalized.includes('<mo stretchy="true">(</mo>'));
  assert.ok(normalized.includes('<mo stretchy="true">)</mo>'));
});

test('mathmlToOmml produces valid Word OMML tags', () => {
  const decoded = decodeMathMLBase64(SAMPLE_MATHML_B64);
  const omml = mathmlToOmml(decoded);
  assert.ok(omml.startsWith('<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">'));
  assert.ok(omml.includes('<m:f><m:num>'));
  assert.ok(omml.includes('<m:sSup>'));
  assert.ok(omml.includes('<m:sSubSup>'));
  assert.ok(omml.includes('<m:d><m:dPr><m:begChr m:val="("/><m:endChr m:val=")"/></m:dPr>'));
  assert.ok(omml.includes('Δ'));
});

test('crawler normalizes mobile Nuxt paper and enriches body formulas from parse registry', () => {
  const sharedHash = '1b513c89b8b11eed817f6935a8d840b4';
  const mockPaper = {
    id: 3601329,
    bankId: 13,
    title: '物理仿真模拟卷01',
    year: '2027',
    grade: { name: '高二' },
    area: { name: '浙江' },
    paperType: { name: '模拟预测' },
    quesList: [
      {
        id: 32820451,
        quesType: { id: 2901, name: '单选题' },
        quesBody: `【题文】表达式为<img src="https://staticzujuan.xkw.com/quesimg/Upload/formula/${sharedHash}.svg" mathml="" latex="">`,
        quesAnswer: '【答案】D',
        quesParse: `【解析】由<img src="Upload/formula/${sharedHash}.png" mathml="${SAMPLE_MATHML_B64}" latex="$a=\\frac{d^2}{2x}$">可得。`,
      },
      {
        id: 35459853,
        quesType: { id: 2908, name: '多选题' },
        quesBody: '【题文】多选测试',
        quesAnswer: '【答案】BCD',
        quesParse: '【解析】略',
      },
    ],
  };

  assert.equal(numberToChinese(1), '一');
  assert.equal(numberToChinese(12), '十二');

  const registry = collectFormulaRegistry(mockPaper.quesList);
  assert.equal(registry.size, 1);
  assert.ok(registry.get(sharedHash).mathml.includes('<math'));
  assert.equal(registry.get(sharedHash).latex, 'a=\\frac{d^2}{2x}');

  const paper = normalizePaperData(mockPaper, { source: 'nuxt-ssr' });
  assert.equal(paper.sections.length, 2);
  assert.equal(paper.sections[0].title, '一、单选题');
  assert.equal(paper.sections[1].title, '二、多选题');
  assert.equal(paper.formulaStats.mathmlCount, 1);

  const renderedBody = transformFormulaHtml(paper.sections[0].questions[0].bodyHtml, {
    mode: 'native',
    registry: paper.formulaRegistry,
  });
  assert.ok(renderedBody.includes('<math xmlns="http://www.w3.org/1998/Math/MathML"'));

  const renderedSvg = transformFormulaHtml(paper.sections[0].questions[0].parseHtml, {
    mode: 'svg',
    registry: paper.formulaRegistry,
  });
  assert.ok(renderedSvg.includes(`https://staticzujuan.xkw.com/quesimg/Upload/formula/${sharedHash}.svg`));

  const wordFormula = transformFormulaForWord(paper.sections[0].questions[0].parseHtml, {
    registry: paper.formulaRegistry,
  });
  assert.ok(wordFormula.includes('<m:oMath'));

  const previewHtml = buildPreviewContentHtml(paper, { mode: 'qa', formulaMode: 'native' });
  assert.ok(previewHtml.includes('一、单选题'));
  assert.ok(previewHtml.includes('【答案】'));
  assert.ok(previewHtml.includes('<math xmlns="http://www.w3.org/1998/Math/MathML"'));

  const wordDoc = buildWordHtmlDocument(paper, { mode: 'qa' });
  assert.ok(wordDoc.includes('xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"'));
  assert.ok(wordDoc.includes('<m:oMath'));

  const mdDoc = buildMarkdownDocument(paper, { mode: 'qa' });
  assert.ok(mdDoc.includes('# 物理仿真模拟卷01'));
  assert.ok(mdDoc.includes('$a=\\frac{d^2}{2x}$'));
});

test('decodeHtmlEntities and all renderers eliminate nbsp and decode math/Greek entities', () => {
  const raw = 'A&nbsp;B&NBSP;C&#160;D&#x00a0;E&amp;nbsp;F\u00a0G&times;H&deg;&alpha;&Delta;';
  const decoded = decodeHtmlEntities(raw);
  assert.equal(decoded, 'A B C D E F G×H°αΔ');
  assert.ok(!decoded.includes('nbsp'));
  assert.ok(!decoded.includes('\u00a0'));

  const dirtyPaper = normalizePaperData({
    id: 99,
    bankId: 13,
    title: '实体净化验证',
    quesList: [
      {
        id: 1,
        quesType: { id: 1, name: '填空题' },
        quesBody: '【题文】已知&nbsp;m&nbsp;=&nbsp;2&times;10&deg;&nbsp;&amp;nbsp;<u>&nbsp;&nbsp;&nbsp;</u>&#160;kg',
        quesAnswer: '【答案】&alpha;&nbsp;=&nbsp;30&deg;',
        quesParse: '【解析】由&#x00a0;&Delta;x&nbsp;=&nbsp;0 可得。',
      },
    ],
  });

  const preview = buildPreviewContentHtml(dirtyPaper, { mode: 'qa', formulaMode: 'native' });
  const wordHtml = buildWordHtmlDocument(dirtyPaper, { mode: 'qa' });
  const markdown = buildMarkdownDocument(dirtyPaper, { mode: 'qa' });

  assert.ok(!/nbsp/i.test(preview), 'preview HTML must not contain nbsp');
  assert.ok(!/nbsp/i.test(wordHtml), 'word HTML must not contain nbsp');
  assert.ok(!/nbsp/i.test(markdown), 'markdown must not contain nbsp');
  assert.ok(markdown.includes('2×10°'));
  assert.ok(markdown.includes('α = 30°'));
  assert.ok(markdown.includes('Δx = 0'));
});

test('mobile anti-PC redirect hook spoofs desktop navigator UA to mobile and skips real mobile UA', () => {
  assert.equal(
    isDesktopUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/134.0.0.0 Safari/537.36'),
    true,
  );
  assert.equal(isDesktopUserAgent(MOBILE_SPOOF_UA), false);

  function FakeNavigator() {}
  Object.defineProperty(FakeNavigator.prototype, 'userAgent', {
    get: () => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/134.0.0.0 Safari/537.36',
    configurable: true,
  });
  Object.defineProperty(FakeNavigator.prototype, 'platform', {
    get: () => 'MacIntel',
    configurable: true,
  });
  Object.defineProperty(FakeNavigator.prototype, 'maxTouchPoints', {
    get: () => 0,
    configurable: true,
  });
  const desktopWin = { Navigator: FakeNavigator, navigator: new FakeNavigator() };
  assert.equal(applyMobileNavigatorHook(desktopWin), true);
  assert.equal(desktopWin.navigator.userAgent, MOBILE_SPOOF_UA);
  assert.equal(desktopWin.navigator.platform, 'iPhone');
  assert.equal(desktopWin.navigator.maxTouchPoints, 5);
  assert.equal(desktopWin.__XKW_MOBILE_UA_HOOKED__, true);

  const realMobileWin = {
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36' },
  };
  assert.equal(applyMobileNavigatorHook(realMobileWin), false);
});
