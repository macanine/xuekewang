import { collectFormulaRegistry } from '../formula/decoder.js';
import { parsePaperIdentityFromUrl } from '../router/url.js';

const CHINESE_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function numberToChinese(num) {
  const value = Math.max(0, Math.floor(Number(num) || 0));
  if (value === 0) return '零';
  const hundreds = Math.floor(value / 100);
  const tens = Math.floor((value % 100) / 10);
  const ones = value % 10;
  let out = '';
  if (hundreds > 0) out += `${CHINESE_DIGITS[hundreds]}百`;
  if (tens > 0) {
    out += tens === 1 && hundreds === 0 ? '十' : `${CHINESE_DIGITS[tens]}十`;
  } else if (hundreds > 0 && ones > 0) {
    out += '零';
  }
  if (ones > 0) out += CHINESE_DIGITS[ones];
  return out;
}

function findPaperInVueTree(vm, depth = 0) {
  if (!vm || depth > 10) return null;
  if (vm.paper && Array.isArray(vm.paper.quesList) && vm.paper.quesList.length > 0) {
    return {
      paper: vm.paper,
      bankId: vm.bankId || vm.paper.bankId || '',
      source: 'vue-vm',
    };
  }
  const children = vm.$children || [];
  for (const child of children) {
    const found = findPaperInVueTree(child, depth + 1);
    if (found) return found;
  }
  return null;
}

function extractPaperFromDom(doc, url) {
  if (!doc) return null;
  const items = Array.from(doc.querySelectorAll('.detail-ques-list .index-list'));
  if (!items.length) return null;

  const identity = parsePaperIdentityFromUrl(url);
  const title =
    doc.querySelector('.paper-detail-title, .paper-title, h1')?.textContent?.trim() ||
    doc.title.replace(/-组卷网$/, '').trim() ||
    '试卷';

  let currentTypeName = '试题';
  let currentTypeId = 1;
  const quesList = [];

  items.forEach((node, index) => {
    const titleEl = node.querySelector('.title');
    if (titleEl && titleEl.textContent.trim()) {
      currentTypeName = titleEl.textContent.trim().replace(/^[一二三四五六七八九十百]+、\s*/, '');
      currentTypeId += 1;
    }
    const bodyEl = node.querySelector('.ques-body');
    if (!bodyEl) return;
    quesList.push({
      id: index + 1,
      qbmId: '',
      quesBody: bodyEl.innerHTML,
      quesAnswer: '',
      quesParse: '',
      frontExplain: '',
      afterExplain: '',
      quesType: { id: currentTypeId, name: currentTypeName },
      quesDiff: { name: '' },
      quesDiffValue: 0,
      categoriesInfo: '',
      from: '',
    });
  });

  if (!quesList.length) return null;
  return {
    paper: {
      id: Number(identity.paperId) || 0,
      bankId: Number(identity.bankId) || 0,
      title,
      quesCount: quesList.length,
      quesList,
    },
    bankId: identity.bankId,
    source: 'dom-fallback',
  };
}

export function extractRawPaperPayload(win = globalThis.window, doc = globalThis.document) {
  const url = win?.location?.href || '';
  const urlIdentity = parsePaperIdentityFromUrl(url);

  const nuxtRoot = doc?.querySelector?.('#__nuxt')?.__vue__;
  const fromVue = findPaperInVueTree(nuxtRoot);
  if (fromVue) {
    if (!urlIdentity.paperId || String(fromVue.paper.id) === String(urlIdentity.paperId)) {
      return fromVue;
    }
  }

  const pageWin =
    typeof globalThis.unsafeWindow !== 'undefined' && globalThis.unsafeWindow ? globalThis.unsafeWindow : win;
  const nuxtDataList = win?.__NUXT__?.data || pageWin?.__NUXT__?.data;
  if (Array.isArray(nuxtDataList)) {
    for (const entry of nuxtDataList) {
      if (entry?.paper && Array.isArray(entry.paper.quesList) && entry.paper.quesList.length > 0) {
        if (!urlIdentity.paperId || String(entry.paper.id) === String(urlIdentity.paperId)) {
          return {
            paper: entry.paper,
            bankId: entry.bankId || entry.paper.bankId || urlIdentity.bankId,
            source: 'nuxt-ssr',
          };
        }
      }
    }
  }

  if (fromVue) return fromVue;
  return extractPaperFromDom(doc, url);
}

export function normalizePaperData(rawPaper, meta = {}) {
  const quesList = Array.isArray(rawPaper?.quesList) ? rawPaper.quesList : [];
  const formulaRegistry = collectFormulaRegistry(quesList);

  const sections = [];
  let currentSection = null;
  let sectionCounter = 0;

  quesList.forEach((rawQuestion, idx) => {
    const typeId = rawQuestion?.quesType?.id ?? `type-${idx}`;
    const typeName = rawQuestion?.quesType?.name || '试题';

    if (!currentSection || currentSection.typeId !== typeId) {
      sectionCounter += 1;
      const chineseNumber = numberToChinese(sectionCounter);
      currentSection = {
        index: sectionCounter,
        chineseNumber,
        typeId,
        typeName,
        title: `${chineseNumber}、${typeName}`,
        questions: [],
      };
      sections.push(currentSection);
    }

    currentSection.questions.push({
      index: idx + 1,
      id: rawQuestion.id ?? idx + 1,
      qbmId: rawQuestion.qbmId || '',
      typeId,
      typeName,
      diffName: rawQuestion?.quesDiff?.name || '',
      diffValue: rawQuestion.quesDiffValue ?? null,
      categoriesInfo: rawQuestion.categoriesInfo || '',
      from: rawQuestion.from || '',
      frontExplain: rawQuestion.frontExplain || '',
      afterExplain: rawQuestion.afterExplain || '',
      bodyHtml: rawQuestion.quesBody || '',
      answerHtml: rawQuestion.quesAnswer || '',
      parseHtml: rawQuestion.quesParse || '',
    });
  });

  let mathmlCount = 0;
  let latexCount = 0;
  for (const item of formulaRegistry.values()) {
    if (item.mathml) mathmlCount += 1;
    if (item.latex) latexCount += 1;
  }

  const answersAvailable = quesList.filter((q) => Boolean(q.quesAnswer || q.quesParse)).length;

  return {
    paperId: String(rawPaper?.id || meta.paperId || ''),
    bankId: String(rawPaper?.bankId || meta.bankId || ''),
    source: meta.source || 'unknown',
    title: String(rawPaper?.title || '试卷').trim(),
    year: rawPaper?.year || '',
    grade: rawPaper?.grade?.name || '',
    area: rawPaper?.area?.name || '',
    paperType: rawPaper?.paperType?.name || '',
    time: rawPaper?.time || '',
    questionCount: quesList.length,
    answersAvailable,
    formulaStats: {
      uniqueFormulas: formulaRegistry.size,
      mathmlCount,
      latexCount,
    },
    sections,
    formulaRegistry,
  };
}

export function crawlCurrentMobilePaper(win = globalThis.window, doc = globalThis.document) {
  const payload = extractRawPaperPayload(win, doc);
  if (!payload) return null;
  return normalizePaperData(payload.paper, {
    bankId: payload.bankId,
    source: payload.source,
  });
}
