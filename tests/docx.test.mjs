import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { normalizePaperData } from '../src/crawler/nuxt-extractor.js';
import {
  buildDocxBytes,
  extractRequiredMediaItems,
  generateDocxBlob,
  inspectImageBytes,
} from '../src/exporter/index.js';

// Minimal valid 1x1 PNG (67 bytes)
const TINY_PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);

const MATHML_B64 = Buffer.from(
  '<math><mrow><mi>E</mi><mo>=</mo><mfrac><mrow><mi>m</mi><msup><mi>c</mi><mn>2</mn></msup></mrow><mrow><msqrt><mrow><mn>1</mn><mo>−</mo><mfrac><msup><mi>v</mi><mn>2</mn></msup><msup><mi>c</mi><mn>2</mn></msup></mfrac></mrow></msqrt></mrow></mfrac></mrow></math>',
  'utf8',
).toString('base64');

test('inspectImageBytes reads PNG dimensions accurately', () => {
  const info = inspectImageBytes(TINY_PNG);
  assert.deepEqual(info, {
    ext: 'png',
    mimeType: 'image/png',
    widthPx: 1,
    heightPx: 1,
  });
});

test('generateDocxBlob builds a valid OOXML ZIP with native OMML, tables, footer, and embedded media', async () => {
  const rawPaper = {
    id: 3601329,
    bankId: 13,
    title: '物理选考模拟卷（原生DOCX验证）',
    quesList: [
      {
        id: 101,
        quesType: { id: 2901, name: '单选题' },
        quesBody:
          '【题文】如图，&nbsp;表达式&amp;nbsp;&#160; <img src="https://staticzujuan.xkw.com/quesimg/Upload/formula/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.svg" mathml="" latex=""> 所示（&alpha;&nbsp;=&nbsp;30&deg;）：<p><img src="https://img.xkw.com/dksih/QBM/editorImg/demo.png"></p>' +
          '<table name="optionsTable"><tbody><tr><td>A．选项一</td><td>B．选项二</td></tr><tr><td>C．选项三</td><td>D．选项四</td></tr></tbody></table>',
        quesAnswer: '【答案】A',
        quesParse: `【解析】<br/>【详解】<br/>由相对论能量公式 <img src="Upload/formula/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.png" mathml="${MATHML_B64}" latex="$E=\\frac{mc^2}{\\sqrt{1-v^2/c^2}}$"> 可得，故选 <b>A</b>。`,
      },
    ],
  };

  const paper = normalizePaperData(rawPaper, { source: 'nuxt-ssr' });
  const settings = {
    mode: 'qa',
    includeParse: true,
    showPageNumber: true,
    pageMargins: '20,18,20,18',
    documentEdits: {
      'question-1': { lines: 2, breakBefore: false, breakAfter: true },
    },
  };

  const required = extractRequiredMediaItems(paper, settings);
  // MathML formula (bbbb...) should NOT be fetched as image because it becomes native <m:oMath>!
  assert.equal(required.length, 2);
  assert.ok(required.some((i) => i.url.includes('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')));
  assert.ok(required.some((i) => i.url.includes('demo.png')));

  const { bytes, stats } = await generateDocxBlob(paper, settings, {
    fetcher: async () => TINY_PNG,
  });
  assert.equal(stats.embeddedMedia, 2);
  assert.ok(bytes.length > 2000);

  const tmpPath = path.join(os.tmpdir(), `xkw-verify-${Date.now()}.docx`);
  fs.writeFileSync(tmpPath, bytes);
  try {
    // Verify ZIP integrity & XML well-formedness of EVERY part using Python stdlib
    const pyOut = execFileSync(
      'python3',
      [
        '-c',
        `
import sys, zipfile, xml.etree.ElementTree as ET
with zipfile.ZipFile(sys.argv[1], 'r') as zf:
    bad = zf.testzip()
    assert bad is None, f"Bad zip entry: {bad}"
    names = sorted(zf.namelist())
    for n in names:
        if n.endswith('.xml') or n.endswith('.rels'):
            ET.fromstring(zf.read(n))
    doc_xml = zf.read('word/document.xml').decode('utf-8')
    rels_xml = zf.read('word/_rels/document.xml.rels').decode('utf-8')
    assert '<m:oMath' in doc_xml, 'Missing native OMML equation'
    assert '<m:rad>' in doc_xml, 'Missing OMML radical'
    assert '<m:f>' in doc_xml, 'Missing OMML fraction'
    assert '<w:tbl>' in doc_xml, 'Missing options table'
    assert '<w:drawing>' in doc_xml, 'Missing embedded image drawing'
    assert '<w:br w:type="page"/>' in doc_xml, 'Missing manual page break'
    assert 'footer1.xml' in rels_xml, 'Missing footer relationship'
    assert 'word/footer1.xml' in names, 'Missing footer part'
    styles_xml = zf.read('word/styles.xml').decode('utf-8')
    footer_xml = zf.read('word/footer1.xml').decode('utf-8')
    assert 'w:ascii="Times New Roman"' in styles_xml, 'Missing Times New Roman in styles.xml'
    assert 'w:eastAsia="宋体"' in styles_xml, 'Missing SimSun/宋体 in styles.xml'
    assert 'w:ascii="Times New Roman"' in doc_xml, 'Missing Times New Roman in document.xml runs'
    assert 'w:eastAsia="宋体"' in doc_xml, 'Missing 宋体 in document.xml runs'
    assert 'w:ascii="Times New Roman"' in footer_xml, 'Missing Times New Roman in footer'
    assert 'w:eastAsia="宋体"' in footer_xml, 'Missing 宋体 in footer'
    assert 'nbsp' not in doc_xml.lower(), 'Unexpected nbsp entity in word/document.xml'
    assert '\\u00a0' not in doc_xml, 'Unexpected raw non-breaking space in word/document.xml'
    assert 'α = 30°' in doc_xml, 'Expected decoded Greek/degree symbols in document.xml'
    media_files = [n for n in names if n.startswith('word/media/')]
    assert len(media_files) == 2, f"Expected 2 media files, got {media_files}"
    print('OK', len(names), len(media_files))
`,
        tmpPath,
      ],
      { encoding: 'utf8' },
    );
    assert.ok(pyOut.trim().startsWith('OK'));
  } finally {
    fs.unlinkSync(tmpPath);
  }
});

test('buildDocxBytes handles empty mediaMap cleanly without throwing', () => {
  const paper = normalizePaperData({
    id: 1,
    bankId: 1,
    title: '极简测试',
    quesList: [
      {
        id: 1,
        quesType: { id: 1, name: '填空题' },
        quesBody: '【题文】1 + 1 = ____',
        quesAnswer: '【答案】2',
        quesParse: '',
      },
    ],
  });
  const bytes = buildDocxBytes(paper, { mode: 'qe', showPageNumber: false });
  assert.ok(bytes instanceof Uint8Array && bytes.length > 500);
});
