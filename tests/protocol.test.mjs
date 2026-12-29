import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchMobilePaperViaGmProtocol,
  matchNativeDownloadTrigger,
  parseNuxtPayloadFromHtmlBrowser,
} from '../src/crawler/index.js';
import {
  ProtocolWafError,
  buildAlicfwCookies,
  exportPaperArtifacts,
  exportPaperByProtocol,
  extractNuxtPayloadFromHtml,
  fetchMobilePaperByProtocol,
  isWafSliderPage,
  murmur3Hash32,
  parseAlicfwChallenge,
  resolveCleanMobilePaperUrl,
} from '../src/protocol/index.js';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0sQAAAAASUVORK5CYII=';
const SAMPLE_PNG_BYTES = Uint8Array.from(Buffer.from(SAMPLE_PNG_BASE64, 'base64'));

function createMockResponse(body, options = {}) {
  const status = options.status ?? 200;
  const setCookies = options.setCookies || [];
  return {
    ok: status >= 200 && status < 300,
    status,
    url: options.url || '',
    headers: {
      getSetCookie: () => setCookies,
      get: (name) => (name.toLowerCase() === 'set-cookie' ? setCookies[0] || null : null),
    },
    async text() {
      return typeof body === 'string' ? body : Buffer.from(body).toString('utf8');
    },
    async arrayBuffer() {
      if (body instanceof Uint8Array) {
        return body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength);
      }
      const buf = Buffer.from(String(body), 'utf8');
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    },
  };
}

test('resolveCleanMobilePaperUrl accepts PC URL, mobile URL with query, and shorthand ID', () => {
  assert.deepEqual(resolveCleanMobilePaperUrl('https://zujuan.xkw.com/13p3601329.html'), {
    bankId: '13',
    paperId: '3601329',
    url: 'https://mzujuan.xkw.com/13p3601329.html',
  });
  assert.deepEqual(
    resolveCleanMobilePaperUrl(
      'https://mzujuan.xkw.com/13p3601329.html?target=paper_detail&paperId=3601329&subjectId=13',
    ),
    {
      bankId: '13',
      paperId: '3601329',
      url: 'https://mzujuan.xkw.com/13p3601329.html',
    },
  );
  assert.deepEqual(resolveCleanMobilePaperUrl('13p3601329'), {
    bankId: '13',
    paperId: '3601329',
    url: 'https://mzujuan.xkw.com/13p3601329.html',
  });
});

test('alicfw parser and MurmurHash3 token builder match expected cookie format', () => {
  const challengeHtml = `<html><body onload="check()">
    <input type="hidden" name="parm_0" value=\n1220363355\n id="parm_0">
    <input type="hidden" name="parm_1" value=\n1981555774\n id="parm_1">
  </body></html>`;
  const parsed = parseAlicfwChallenge(challengeHtml);
  assert.deepEqual(parsed, { paramZero: '1220363355', paramOne: '1981555774' });

  const cookies = buildAlicfwCookies(parsed, 'mzujuan.xkw.com', { width: 1440, height: 900 });
  assert.equal(cookies.alicfw_gfver, 'v1.200309.1');
  const decoded = decodeURIComponent(cookies.alicfw);
  const parts = decoded.split('|');
  assert.equal(parts.length, 4);
  assert.equal(parts[1], '1981555774');
  assert.equal(Number(parts[2]), (1440 ^ 0x4f2b3a41) >>> 0);
  assert.equal(Number(parts[3]), (900 ^ 0x4f2b3a41) >>> 0);
  assert.equal(
    Number(parts[0]),
    murmur3Hash32(`mzujuan.xkw.com&1220363355&1981555774&${parts[2]}&${parts[3]}`, 1981555774 % 0x1f7480),
  );
});

test('extractNuxtPayloadFromHtml safely parses SSR __NUXT__ IIFE expression', () => {
  const ssrHtml = `<!doctype html><html><body><script>window.__NUXT__=(function(a){return {data:[{bankId:13,paper:{id:3601329,bankId:13,title:a,quesList:[{id:1,quesBody:"<p>题干</p>",quesAnswer:"A",quesParse:"解析",quesType:{id:1,name:"单选题"}}]}}]};}("测试模拟卷"));</script></body></html>`;
  const payload = extractNuxtPayloadFromHtml(ssrHtml);
  assert.ok(payload);
  assert.equal(payload.paper.title, '测试模拟卷');
  assert.equal(payload.paper.quesList.length, 1);
});

test('fetchMobilePaperByProtocol solves alicfw challenge and exports docx & md offline', async () => {
  const mathmlB64 = Buffer.from('<math><mfrac><mi>F</mi><mi>m</mi></mfrac></math>', 'utf8').toString('base64');
  const ssrHtml = `<!doctype html><html><body><script>window.__NUXT__={data:[{bankId:13,paper:{id:3601329,bankId:13,title:"物理纯协议测试卷",quesList:[{id:101,quesBody:"<p>求 <img src='https://staticzujuan.xkw.com/quesimg/Upload/formula/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.svg' mathml='${mathmlB64}' latex='\\\\frac{F}{m}'></p>",quesAnswer:"<p>A</p>",quesParse:"<p>由牛顿第二定律得 <img src='https://staticzujuan.xkw.com/quesimg/Upload/2026/demo.png'></p>",quesType:{id:1,name:"单选题"}}]}}]};</script></body></html>`;
  const challengeHtml = `<html><body onload="check()"><input type="hidden" name="parm_0" value=1220363355><input type="hidden" name="parm_1" value=1981555774></body></html>`;

  const seenRequests = [];
  const mockFetch = async (url, init = {}) => {
    seenRequests.push({ url, cookie: init.headers?.Cookie || '' });
    if (url.includes('staticzujuan.xkw.com')) {
      return createMockResponse(SAMPLE_PNG_BYTES, { url });
    }
    if (!init.headers?.Cookie?.includes('alicfw=')) {
      return createMockResponse(challengeHtml, { url });
    }
    return createMockResponse(ssrHtml, {
      url,
      setCookies: ['aliyungf_tc=mocktoken123; Path=/; HttpOnly'],
    });
  };

  const fetched = await fetchMobilePaperByProtocol('https://zujuan.xkw.com/13p3601329.html', {
    fetchImpl: mockFetch,
    challengeDelayMs: 0,
  });
  assert.equal(fetched.paper.title, '物理纯协议测试卷');
  assert.equal(fetched.paper.questionCount, 1);
  assert.equal(fetched.paper.formulaStats.mathmlCount, 1);
  assert.equal(seenRequests.length, 2);
  assert.match(seenRequests[1].cookie, /alicfw=/);

  const docxResult = await exportPaperByProtocol('13p3601329', {
    format: 'docx',
    fetchImpl: mockFetch,
    challengeDelayMs: 0,
    settings: { mode: 'qa' },
  });
  assert.equal(docxResult.fileName, '物理纯协议测试卷.docx');
  assert.equal(docxResult.data[0], 0x50);
  assert.equal(docxResult.data[1], 0x4b);
  assert.equal(docxResult.stats.embeddedMedia, 1);

  const mdResult = await exportPaperByProtocol('13p3601329', {
    format: 'md',
    fetchImpl: mockFetch,
    challengeDelayMs: 0,
    settings: { mode: 'qa' },
  });
  const mdText = mdResult.data.toString('utf8');
  assert.match(mdText, /# 物理纯协议测试卷/);
  assert.match(mdText, /\\frac\{F\}\{m\}/);

  const jsonResult = await exportPaperArtifacts(fetched.paper, { format: 'json' });
  const parsedJson = JSON.parse(jsonResult.data.toString('utf8'));
  assert.equal(parsedJson.paperId, '3601329');
  assert.equal(parsedJson.questionCount, 1);
});

test('fetchMobilePaperByProtocol throws ProtocolWafError on slider page without looping', async () => {
  assert.equal(isWafSliderPage('<meta name="aliyun_waf_aa" content="abc">'), true);
  const mockFetch = async (url) =>
    createMockResponse('<meta name="aliyun_waf_aa" content="abc"><title>滑动验证页面</title>', { url });

  await assert.rejects(
    () =>
      fetchMobilePaperByProtocol('https://zujuan.xkw.com/13p3601329.html', {
        fetchImpl: mockFetch,
        challengeDelayMs: 0,
      }),
    (err) => err instanceof ProtocolWafError && err.code === 'WAF_SLIDER_REQUIRED',
  );
});

test('browser protocol helpers parse SSR Nuxt payload, solve alicfw, and match native download buttons', async () => {
  const ssrHtml = `<!doctype html><html><body><script>window.__NUXT__=(function(t){return {data:[{bankId:13,paper:{id:3601329,bankId:13,title:t,quesList:[{id:7,quesBody:"<p>题干&nbsp;测试</p>",quesAnswer:"<p>A</p>",quesParse:"",quesType:{id:1,name:"单选题"}}]}}]};}("浏览器跨站协议卷"));</script></body></html>`;
  const challengeHtml = `<html><body onload="check()"><input type="hidden" name="parm_0" value=1220363355><input type="hidden" name="parm_1" value=1981555774></body></html>`;

  const parsed = parseNuxtPayloadFromHtmlBrowser(ssrHtml, { bankId: '13', paperId: '3601329' });
  assert.ok(parsed);
  assert.equal(parsed.paper.title, '浏览器跨站协议卷');
  assert.equal(parsed.source, 'protocol-gm');

  const seen = [];
  const paper = await fetchMobilePaperViaGmProtocol('13', '3601329', {
    challengeDelayMs: 0,
    httpGet: async (url, cookie) => {
      seen.push({ url, cookie });
      if (!cookie.includes('alicfw=')) {
        return { status: 200, text: challengeHtml, responseHeaders: 'set-cookie: aliyungf_tc=abc; Path=/\r\n' };
      }
      return { status: 200, text: ssrHtml, responseHeaders: '' };
    },
  });
  assert.equal(paper.title, '浏览器跨站协议卷');
  assert.equal(paper.questionCount, 1);
  assert.equal(seen.length, 2);
  assert.match(seen[1].cookie, /alicfw=/);

  const makeEl = (matchesMap, text = '') => ({
    textContent: text,
    closest(selector) {
      for (const [key, val] of Object.entries(matchesMap)) {
        if (selector.includes(key)) return val;
      }
      return null;
    },
  });

  const pcBtn = makeEl({ paperDownload: { id: 'native-pc-dl', closest: () => null } }, '下载试卷');
  assert.equal(matchNativeDownloadTrigger(pcBtn, 'zujuan.xkw.com')?.id, 'native-pc-dl');

  const mobileBtn = makeEl({ button: { id: 'native-m-dl', textContent: '下载试卷', closest: () => null } });
  assert.equal(matchNativeDownloadTrigger(mobileBtn, 'mzujuan.xkw.com')?.id, 'native-m-dl');

  const studioBtn = makeEl({ 'xkw-dock': { id: 'xkw-dock' }, paperDownload: { id: 'should-ignore' } }, '下载试卷');
  assert.equal(matchNativeDownloadTrigger(studioBtn, 'zujuan.xkw.com'), null);
});
