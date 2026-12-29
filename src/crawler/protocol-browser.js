import { MOBILE_ORIGIN } from '../config/constants.js';
import { getValue, setValue } from '../config/storage.js';
import { buildAlicfwCookies, isWafSliderPage, parseAlicfwChallenge } from '../protocol/alicfw.js';
import { parsePaperIdentityFromDocument, parsePaperIdentityFromUrl } from '../router/url.js';
import { crawlCurrentMobilePaper, normalizePaperData } from './nuxt-extractor.js';

const COOKIE_CACHE_KEY = 'protocolCookieCache';
const paperCache = new Map();

function sliceNuxtExpression(html) {
  const marker = 'window.__NUXT__=';
  const startIndex = html.indexOf(marker);
  if (startIndex === -1) return '';
  const exprStart = startIndex + marker.length;
  const scriptEnd = html.indexOf('</script>', exprStart);
  if (scriptEnd === -1) return '';
  return html.slice(exprStart, scriptEnd).trim().replace(/;+$/, '');
}

export function parseNuxtPayloadFromHtmlBrowser(html, fallbackMeta = {}) {
  const expression = sliceNuxtExpression(String(html || ''));
  if (!expression) return null;

  let evaluated;
  try {
    const evaluator = new Function(`"use strict"; return (${expression});`);
    evaluated = evaluator();
  } catch {
    return null;
  }

  const dataEntries = evaluated?.data;
  if (!Array.isArray(dataEntries)) return null;

  for (const entry of dataEntries) {
    if (entry?.paper && Array.isArray(entry.paper.quesList) && entry.paper.quesList.length > 0) {
      return {
        paper: entry.paper,
        bankId: String(entry.bankId || entry.paper.bankId || fallbackMeta.bankId || ''),
        paperId: String(entry.paper.id || fallbackMeta.paperId || ''),
        source: 'protocol-gm',
      };
    }
  }
  return null;
}

function parseCookieHeader(rawHeader) {
  const jar = new Map();
  for (const part of String(rawHeader || '').split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) jar.set(key, val);
  }
  return jar;
}

function serializeCookieJar(jar) {
  return Array.from(jar.entries())
    .map(([key, val]) => `${key}=${val}`)
    .join('; ');
}

function absorbRawHeaderCookies(jar, rawHeaders) {
  const lines = String(rawHeaders || '').split(/\r?\n/);
  for (const line of lines) {
    if (!/^set-cookie\s*:/i.test(line)) continue;
    const pair = line.replace(/^set-cookie\s*:/i, '').split(';')[0] || '';
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (key) jar.set(key, val);
  }
}

function gmGetText(url, cookieHeader, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    if (typeof globalThis.GM_xmlhttpRequest !== 'function') {
      reject(new Error('GM_xmlhttpRequest unavailable'));
      return;
    }
    const headers = {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'User-Agent':
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    };
    globalThis.GM_xmlhttpRequest({
      method: 'GET',
      url,
      anonymous: true,
      headers,
      timeout: timeoutMs,
      onload(resp) {
        resolve({
          status: resp.status,
          text: resp.responseText || '',
          responseHeaders: resp.responseHeaders || '',
        });
      },
      onerror() {
        reject(new Error('网络请求失败'));
      },
      ontimeout() {
        reject(new Error('协议请求超时'));
      },
    });
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchMobilePaperViaGmProtocol(bankId, paperId, options = {}) {
  const cleanBankId = String(bankId || '').trim();
  const cleanPaperId = String(paperId || '').trim();
  if (!/^\d{1,3}$/.test(cleanBankId) || !/^\d+$/.test(cleanPaperId)) {
    throw new Error('无效试卷编号');
  }

  const targetUrl = `${MOBILE_ORIGIN}/${cleanBankId}p${cleanPaperId}.html`;
  const cachedCookie = options.cookie || getValue(COOKIE_CACHE_KEY, '');
  const jar = parseCookieHeader(cachedCookie);

  const requestOnce = async () => {
    const cookieStr = serializeCookieJar(jar);
    if (typeof options.httpGet === 'function') {
      return options.httpGet(targetUrl, cookieStr);
    }
    if (typeof globalThis.GM_xmlhttpRequest === 'function') {
      return gmGetText(targetUrl, cookieStr, options.timeoutMs || 15000);
    }
    if (typeof globalThis.fetch === 'function' && globalThis.location?.origin === MOBILE_ORIGIN) {
      const response = await globalThis.fetch(targetUrl, { credentials: 'include' });
      return {
        status: response.status,
        text: await response.text(),
        responseHeaders: '',
      };
    }
    throw new Error('当前环境不支持跨站协议请求');
  };

  let result = await requestOnce();
  absorbRawHeaderCookies(jar, result.responseHeaders);

  const challenge = parseAlicfwChallenge(result.text);
  if (challenge) {
    const computed = buildAlicfwCookies(challenge, new URL(targetUrl).host, {
      width: globalThis.innerWidth || 1440,
      height: globalThis.innerHeight || 900,
    });
    for (const [key, val] of Object.entries(computed)) {
      jar.set(key, val);
    }
    await delay(options.challengeDelayMs ?? 250);
    result = await requestOnce();
    absorbRawHeaderCookies(jar, result.responseHeaders);
  }

  if (isWafSliderPage(result.text)) {
    const err = new Error('需要完成一次验证，请切换移动版打开');
    err.code = 'WAF_SLIDER_REQUIRED';
    throw err;
  }

  const payload = parseNuxtPayloadFromHtmlBrowser(result.text, {
    bankId: cleanBankId,
    paperId: cleanPaperId,
  });
  if (!payload) {
    throw new Error('未解析到试卷数据');
  }

  const updatedCookies = serializeCookieJar(jar);
  if (updatedCookies) {
    setValue(COOKIE_CACHE_KEY, updatedCookies);
  }

  return normalizePaperData(payload.paper, {
    bankId: payload.bankId || cleanBankId,
    paperId: payload.paperId || cleanPaperId,
    source: payload.source,
  });
}

export function extractPcDomPaperFallback(doc, rawUrl = '') {
  if (!doc) return null;
  const identity = parsePaperIdentityFromDocument(doc, rawUrl);
  const bodyNodes = Array.from(doc.querySelectorAll('.exam-item__cnt'));
  if (!bodyNodes.length) return null;

  const extractCleanHeading = (node) => {
    if (!node) return '';
    const clone = node.cloneNode(true);
    clone.querySelectorAll('button, a, .btn, .tag, .badge, .label, .exam-info, .paper-info, .info-list, ul').forEach((el) => el.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  };

  const titleFromDoc = String(doc.title || '')
    .replace(/[-_—|]\s*组卷网.*$/i, '')
    .trim();
  const headingNode = doc.querySelector('.exam-title h1, .paper-title h1, h1.exam-title, h1.paper-title, h1');
  const title = extractCleanHeading(headingNode) || titleFromDoc || '试卷';

  const quesList = bodyNodes.map((node, idx) => {
    const itemRoot = node.closest('.exam-item, .ques-item, [quesid]') || node.parentElement;
    const sectionNode = itemRoot
      ?.closest('.sec-item, .ques-type-box, .sec-list')
      ?.querySelector('.sec-title, .type-title, h2, h3');
    const sectionTitle =
      extractCleanHeading(sectionNode)
        .replace(/添加题型下试题/g, '')
        .trim() || '试题';
    const bodyClone = node.cloneNode(true);
    bodyClone.querySelectorAll('.quesindex, .q-index, .exam-item__idx').forEach((el) => el.remove());
    const cleanBodyHtml = bodyClone.innerHTML
      .replace(/^(\s*(?:<(?:p|div|span)\b[^>]*>\s*)*)\d+\s*[\.．、]\s*/i, '$1')
      .trim();
    return {
      id: Number(itemRoot?.getAttribute?.('quesid')) || idx + 1,
      qbmId: '',
      quesBody: cleanBodyHtml,
      quesAnswer: '',
      quesParse: '',
      frontExplain: '',
      afterExplain: '',
      quesType: { id: sectionTitle, name: sectionTitle.replace(/^[一二三四五六七八九十百]+、\s*/, '') || '试题' },
      quesDiff: { name: '' },
      quesDiffValue: 0,
      categoriesInfo: '',
      from: '',
    };
  });

  return normalizePaperData(
    {
      id: Number(identity.paperId) || 0,
      bankId: Number(identity.bankId) || 0,
      title,
      quesCount: quesList.length,
      quesList,
    },
    {
      bankId: identity.bankId,
      paperId: identity.paperId,
      source: 'pc-dom-fallback',
    },
  );
}

export function getCachedPaper(bankId, paperId) {
  if (!bankId || !paperId) return null;
  return paperCache.get(`${bankId}:${paperId}`) || null;
}

export function clearPaperCache() {
  paperCache.clear();
}

export async function resolveCurrentPaperMultiStrategy(win = globalThis.window, doc = globalThis.document, options = {}) {
  const currentUrl = win?.location?.href || '';
  const identity = parsePaperIdentityFromDocument(doc, currentUrl) || parsePaperIdentityFromUrl(currentUrl);
  const cacheKey = identity.bankId && identity.paperId ? `${identity.bankId}:${identity.paperId}` : '';

  const inMemory = crawlCurrentMobilePaper(win, doc);
  if (inMemory && inMemory.questionCount > 0 && inMemory.source !== 'dom-fallback') {
    if (cacheKey) paperCache.set(cacheKey, inMemory);
    return inMemory;
  }

  if (!options.forceRefresh && cacheKey && paperCache.has(cacheKey)) {
    return paperCache.get(cacheKey);
  }

  if (identity.kind === 'paper' && identity.bankId && identity.paperId) {
    try {
      const fromProtocol = await fetchMobilePaperViaGmProtocol(identity.bankId, identity.paperId, options);
      if (fromProtocol && fromProtocol.questionCount > 0) {
        if (cacheKey) paperCache.set(cacheKey, fromProtocol);
        return fromProtocol;
      }
    } catch (protocolErr) {
      if (inMemory && inMemory.questionCount > 0) return inMemory;
      const pcFallback = extractPcDomPaperFallback(doc, currentUrl);
      if (pcFallback && pcFallback.questionCount > 0) {
        pcFallback.protocolWarning = protocolErr?.code || protocolErr?.message || '';
        return pcFallback;
      }
      throw protocolErr;
    }
  }

  if (inMemory && inMemory.questionCount > 0) return inMemory;
  return extractPcDomPaperFallback(doc, currentUrl);
}
