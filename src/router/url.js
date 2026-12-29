import { MOBILE_HOST, MOBILE_ORIGIN, PC_HOST } from '../config/constants.js';

const PAPER_PATH_PATTERN = /\/(\d{1,3})p(\d+)\.html?/i;
const QUESTION_PATH_PATTERN = /\/(\d{1,3})q(\d+)\.html?/i;

export function isPcHost(hostname = '') {
  return String(hostname).toLowerCase() === PC_HOST;
}

export function isMobileHost(hostname = '') {
  return String(hostname).toLowerCase() === MOBILE_HOST;
}

export function buildMobilePaperUrl(bankId, paperId) {
  const subjectId = String(bankId).trim();
  const pid = String(paperId).trim();
  if (!/^\d{1,3}$/.test(subjectId) || !/^\d+$/.test(pid)) {
    return null;
  }
  const params = new URLSearchParams({
    target: 'paper_detail',
    paperId: pid,
    subjectId,
  });
  return `${MOBILE_ORIGIN}/${subjectId}p${pid}.html?${params.toString()}`;
}

export function buildMobileQuestionUrl(bankId, quesId) {
  const subjectId = String(bankId).trim();
  const qid = String(quesId).trim();
  if (!/^\d{1,3}$/.test(subjectId) || !/^\d+$/.test(qid)) {
    return null;
  }
  return `${MOBILE_ORIGIN}/${subjectId}q${qid}.html`;
}

export function parsePaperIdentityFromUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl, MOBILE_ORIGIN);
  } catch {
    return { kind: 'other', bankId: '', paperId: '', quesId: '' };
  }

  const paperMatch = parsed.pathname.match(PAPER_PATH_PATTERN);
  if (paperMatch) {
    return {
      kind: 'paper',
      bankId: paperMatch[1],
      paperId: paperMatch[2],
      quesId: '',
    };
  }

  const queryPaperId = parsed.searchParams.get('paperId') || parsed.searchParams.get('paperid') || '';
  const queryBankId =
    parsed.searchParams.get('subjectId') ||
    parsed.searchParams.get('bankId') ||
    parsed.searchParams.get('bankid') ||
    '';
  if (/^\d+$/.test(queryPaperId) && /^\d{1,3}$/.test(queryBankId)) {
    return {
      kind: 'paper',
      bankId: queryBankId,
      paperId: queryPaperId,
      quesId: '',
    };
  }

  const quesMatch = parsed.pathname.match(QUESTION_PATH_PATTERN);
  if (quesMatch) {
    return {
      kind: 'question',
      bankId: quesMatch[1],
      paperId: '',
      quesId: quesMatch[2],
    };
  }

  return { kind: 'other', bankId: queryBankId, paperId: '', quesId: '' };
}

export function parsePaperIdentityFromDocument(doc, rawUrl) {
  const fromUrl = parsePaperIdentityFromUrl(rawUrl);
  if (fromUrl.kind === 'paper') return fromUrl;

  if (!doc) return fromUrl;

  const candidates = [];
  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
  if (canonical) candidates.push(canonical);
  const ogUrl = doc.querySelector('meta[property="og:url"]')?.getAttribute('content');
  if (ogUrl) candidates.push(ogUrl);
  const alternateMobile = doc.querySelector('link[rel="alternate"][media*="handheld"], meta[name="mobile-agent"]');
  if (alternateMobile) {
    const attr = alternateMobile.getAttribute('href') || alternateMobile.getAttribute('content') || '';
    const urlMatch = attr.match(/https?:\/\/[^\s;]+/i);
    if (urlMatch) candidates.push(urlMatch[0]);
  }

  for (const href of candidates) {
    const parsed = parsePaperIdentityFromUrl(href);
    if (parsed.kind === 'paper') return parsed;
  }

  const paperIdInput =
    doc.querySelector('input[name="paperId"], #paperId, [data-paper-id]')?.getAttribute('value') ||
    doc.querySelector('[data-paper-id]')?.getAttribute('data-paper-id') ||
    '';
  const bankIdInput =
    doc.querySelector('input[name="bankId"], #bankId, [data-bank-id], [data-subject-id]')?.getAttribute('value') ||
    doc.querySelector('[data-bank-id]')?.getAttribute('data-bank-id') ||
    doc.querySelector('[data-subject-id]')?.getAttribute('data-subject-id') ||
    '';
  if (/^\d+$/.test(paperIdInput) && /^\d{1,3}$/.test(bankIdInput)) {
    return {
      kind: 'paper',
      bankId: bankIdInput,
      paperId: paperIdInput,
      quesId: '',
    };
  }

  return fromUrl;
}

export function resolveMobileTargetUrl(rawUrl, doc = null) {
  const identity = parsePaperIdentityFromDocument(doc, rawUrl);
  if (identity.kind === 'paper') {
    return {
      identity,
      targetUrl: buildMobilePaperUrl(identity.bankId, identity.paperId),
      isPaper: true,
    };
  }
  if (identity.kind === 'question') {
    return {
      identity,
      targetUrl: buildMobileQuestionUrl(identity.bankId, identity.quesId),
      isPaper: false,
    };
  }
  try {
    const parsed = new URL(rawUrl, MOBILE_ORIGIN);
    parsed.protocol = 'https:';
    parsed.hostname = MOBILE_HOST;
    return {
      identity,
      targetUrl: parsed.toString(),
      isPaper: false,
    };
  } catch {
    return {
      identity,
      targetUrl: `${MOBILE_ORIGIN}/`,
      isPaper: false,
    };
  }
}

export function isCanonicalMobilePaperUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (!isMobileHost(parsed.hostname)) return false;
    const id = parsePaperIdentityFromUrl(rawUrl);
    if (id.kind !== 'paper') return false;
    return (
      parsed.searchParams.get('target') === 'paper_detail' &&
      parsed.searchParams.get('paperId') === id.paperId &&
      parsed.searchParams.get('subjectId') === id.bankId
    );
  } catch {
    return false;
  }
}
