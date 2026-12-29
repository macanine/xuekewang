import { DEFAULT_SETTINGS, MOBILE_ORIGIN } from '../config/constants.js';
import { normalizePaperData } from '../crawler/nuxt-extractor.js';
import { generateDocxBlob } from '../exporter/docx.js';
import { buildMarkdownDocument } from '../exporter/markdown.js';
import { parsePaperIdentityFromUrl } from '../router/url.js';
import { buildAlicfwCookies, isWafSliderPage, parseAlicfwChallenge } from './alicfw.js';
import { extractNuxtPayloadFromHtml } from './nuxt-html.js';

const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export class ProtocolWafError extends Error {
  constructor(message, url) {
    super(message);
    this.name = 'ProtocolWafError';
    this.code = 'WAF_SLIDER_REQUIRED';
    this.url = url;
  }
}

export function resolveCleanMobilePaperUrl(input) {
  const trimmed = String(input || '').trim();
  const shorthand = trimmed.match(/^(\d{1,3})p(\d+)(?:\.html?)?$/i);
  if (shorthand) {
    return {
      bankId: shorthand[1],
      paperId: shorthand[2],
      url: `${MOBILE_ORIGIN}/${shorthand[1]}p${shorthand[2]}.html`,
    };
  }
  const identity = parsePaperIdentityFromUrl(trimmed);
  if (identity.kind !== 'paper' || !identity.bankId || !identity.paperId) {
    throw new Error(`无法识别试卷标识: ${trimmed}`);
  }
  return {
    bankId: identity.bankId,
    paperId: identity.paperId,
    url: `${MOBILE_ORIGIN}/${identity.bankId}p${identity.paperId}.html`,
  };
}

function parseCookieHeader(headerValue) {
  const entries = new Map();
  for (const segment of String(headerValue || '').split(';')) {
    const eqIdx = segment.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = segment.slice(0, eqIdx).trim();
    const val = segment.slice(eqIdx + 1).trim();
    if (key) entries.set(key, val);
  }
  return entries;
}

function extractSetCookies(headers) {
  if (!headers) return [];
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = headers.get?.('set-cookie');
  return single ? [single] : [];
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createProtocolSession(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const userAgent = options.userAgent || DEFAULT_USER_AGENT;
  const viewport = options.viewport || { width: 1440, height: 900 };
  const challengeDelayMs = options.challengeDelayMs ?? 250;
  const cookieJar = parseCookieHeader(options.cookie || '');

  const serializeCookies = () =>
    Array.from(cookieJar.entries())
      .map(([key, val]) => `${key}=${val}`)
      .join('; ');

  const absorbResponseCookies = (response) => {
    for (const rawLine of extractSetCookies(response.headers)) {
      const firstPart = String(rawLine).split(';')[0] || '';
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      if (key) cookieJar.set(key, val);
    }
  };

  const fetchText = async (targetUrl, extraHeaders = {}) => {
    const parsedUrl = new URL(targetUrl);
    const buildHeaders = () => {
      const cookieHeader = serializeCookies();
      return {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        ...extraHeaders,
      };
    };

    let response = await fetchImpl(targetUrl, { headers: buildHeaders(), redirect: 'follow' });
    absorbResponseCookies(response);
    let bodyText = await response.text();

    const challenge = parseAlicfwChallenge(bodyText);
    if (challenge) {
      const computed = buildAlicfwCookies(challenge, parsedUrl.host, viewport);
      for (const [key, val] of Object.entries(computed)) {
        cookieJar.set(key, val);
      }
      if (challengeDelayMs > 0) {
        await delay(challengeDelayMs);
      }
      response = await fetchImpl(targetUrl, { headers: buildHeaders(), redirect: 'follow' });
      absorbResponseCookies(response);
      bodyText = await response.text();
    }

    if (isWafSliderPage(bodyText)) {
      throw new ProtocolWafError('目标站点触发滑动验证，请稍后重试或传入 --cookie', targetUrl);
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${targetUrl})`);
    }

    return {
      status: response.status,
      url: response.url || targetUrl,
      text: bodyText,
      cookies: serializeCookies(),
    };
  };

  const fetchBinary = async (assetUrl, timeoutMs = 15000) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetchImpl(assetUrl, {
        headers: {
          'User-Agent': userAgent,
          Referer: `${MOBILE_ORIGIN}/`,
        },
        signal: controller?.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} (${assetUrl})`);
      }
      return new Uint8Array(await response.arrayBuffer());
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  return {
    cookieJar,
    serializeCookies,
    fetchText,
    fetchBinary,
  };
}

export async function fetchMobilePaperByProtocol(input, options = {}) {
  const target = resolveCleanMobilePaperUrl(input);
  const session = options.session || createProtocolSession(options);
  const pageResult = await session.fetchText(target.url);
  const payload = extractNuxtPayloadFromHtml(pageResult.text, target);
  if (!payload) {
    throw new Error(`页面未包含有效的 __NUXT__ 试卷数据: ${target.url}`);
  }
  const paper = normalizePaperData(payload.paper, {
    bankId: payload.bankId || target.bankId,
    paperId: payload.paperId || target.paperId,
    source: payload.source,
  });
  return {
    paper,
    url: target.url,
    cookies: pageResult.cookies,
    session,
  };
}

export function sanitizeOutputFileName(name = '试卷') {
  return (
    String(name || '试卷')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120) || '试卷'
  );
}

export async function exportPaperArtifacts(paper, options = {}) {
  const format = String(options.format || 'docx').toLowerCase();
  const settings = {
    ...DEFAULT_SETTINGS,
    title: paper.title,
    ...(options.settings || {}),
  };
  const baseName = sanitizeOutputFileName(settings.title || paper.title);

  if (format === 'json') {
    const serializable = {
      ...paper,
      formulaRegistry: Object.fromEntries(paper.formulaRegistry.entries()),
    };
    const text = `${JSON.stringify(serializable, null, 2)}\n`;
    return {
      format: 'json',
      fileName: `${baseName}.json`,
      data: Buffer.from(text, 'utf8'),
      paper,
      stats: { sizeBytes: Buffer.byteLength(text, 'utf8') },
    };
  }

  if (format === 'md' || format === 'markdown') {
    const markdown = buildMarkdownDocument(paper, settings);
    return {
      format: 'md',
      fileName: `${baseName}.md`,
      data: Buffer.from(markdown, 'utf8'),
      paper,
      stats: { sizeBytes: Buffer.byteLength(markdown, 'utf8') },
    };
  }

  if (format === 'docx') {
    const { bytes, stats } = await generateDocxBlob(paper, settings, {
      fetcher: options.mediaFetcher || options.session?.fetchBinary,
      concurrency: Math.max(1, Math.min(8, Number(options.concurrency) || 4)),
      onProgress: options.onProgress,
    });
    return {
      format: 'docx',
      fileName: `${baseName}.docx`,
      data: Buffer.from(bytes),
      paper,
      stats,
    };
  }

  throw new Error(`不支持的导出格式: ${format}`);
}

export async function exportPaperByProtocol(input, options = {}) {
  const { paper, url, cookies, session } = await fetchMobilePaperByProtocol(input, options);
  const artifact = await exportPaperArtifacts(paper, {
    ...options,
    session,
  });
  return {
    ...artifact,
    url,
    cookies,
  };
}
