// ==UserScript==
// @name         组卷网/学科网移动端试卷打印与公式导出助手
// @namespace    https://github.com/macanine/xuekewang
// @version      8.0.1
// @description  支持 PC/移动端双端接管原生下载按钮，跨端纯协议提取 mzujuan 全卷试题与答案解析，原生 MathML/LaTeX/Word OMML 可编辑公式导出与 A4 排版预览
// @author       nuym, WorkingFishQ, xiaohuya
// @match        *://zujuan.xkw.com/*
// @match        *://mzujuan.xkw.com/*
// @icon         https://mzujuan.xkw.com/favicon.ico
// @grant        unsafeWindow
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @grant        GM_notification
// @grant        GM_xmlhttpRequest
// @connect      mzujuan.xkw.com
// @connect      zujuan.xkw.com
// @connect      staticzujuan.xkw.com
// @connect      img.xkw.com
// @connect      xkw.com
// @updateURL    https://cdn.jsdmirror.com/gh/macanine/xuekewang@main/xuekewang.user.js
// @downloadURL  https://cdn.jsdmirror.com/gh/macanine/xuekewang@main/xuekewang.user.js
// @run-at       document-start
// @license      MITNC-1.0
// ==/UserScript==

(() => {
  // src/config/constants.js
  var PC_HOST = "zujuan.xkw.com";
  var MOBILE_HOST = "mzujuan.xkw.com";
  var MOBILE_ORIGIN = `https://${MOBILE_HOST}`;
  var FORMULA_CDN_BASE = "https://staticzujuan.xkw.com/quesimg/";
  var MOBILE_AD_SELECTORS = Object.freeze([
    ".app-box",
    ".default-app-box",
    ".open-app-bar",
    ".download-app-banner",
    ".app-download-tip",
    ".aside-pop.activity-btn",
    ".ai-entry.fixed"
  ]);
  var FORMULA_MODES = Object.freeze([
    { value: "native", label: "\u539F\u751F MathML" },
    { value: "svg", label: "\u77E2\u91CF SVG" },
    { value: "latex", label: "LaTeX \u6E90\u7801" }
  ]);
  var PRINT_MODES = Object.freeze([
    { value: "q", label: "\u4EC5\u8BD5\u9898" },
    { value: "qa", label: "\u8BD5\u9898\u4E0E\u7B54\u6848\u89E3\u6790" },
    { value: "qe", label: "\u7B54\u6848\u89E3\u6790\u9644\u672B\u5C3E" },
    { value: "a", label: "\u4EC5\u7B54\u6848\u4E0E\u89E3\u6790" }
  ]);
  var FONT_OPTIONS = Object.freeze([
    { value: '"Times New Roman", SimSun, "Songti SC", serif', label: "\u5B8B\u4F53 + \u65B0\u7F57\u9A6C" },
    { value: 'SimSun, "Songti SC", serif', label: "\u5B8B\u4F53" },
    { value: '"Microsoft YaHei", "PingFang SC", sans-serif', label: "\u5FAE\u8F6F\u96C5\u9ED1" },
    { value: 'SimHei, "PingFang SC", sans-serif', label: "\u9ED1\u4F53" },
    { value: 'KaiTi, "Songti SC", serif', label: "\u6977\u4F53" },
    { value: 'FangSong, "Songti SC", serif', label: "\u4EFF\u5B8B" },
    { value: '"Noto Serif SC", "Times New Roman", serif', label: "\u601D\u6E90\u5B8B\u4F53" },
    { value: '"Noto Sans SC", "PingFang SC", sans-serif', label: "\u601D\u6E90\u9ED1\u4F53" }
  ]);
  var SIZE_OPTIONS = Object.freeze([
    "14px",
    "15px",
    "16px",
    "17px",
    "18px",
    "20px",
    "22px"
  ]);
  var LINE_HEIGHT_OPTIONS = Object.freeze([
    { value: "1.2", label: "1.2" },
    { value: "1.35", label: "1.35" },
    { value: "1.5", label: "1.5" },
    { value: "1.75", label: "1.75" },
    { value: "2", label: "2.0" }
  ]);
  var LAYOUT_PRESETS = Object.freeze({
    exam: {
      label: "\u8003\u8BD5\u6807\u51C6",
      settings: {
        font: '"Times New Roman", SimSun, "Songti SC", serif',
        size: "16px",
        lineHeight: "1.5",
        titleSize: "24px",
        pageFont: '"Times New Roman", SimSun, "Songti SC", serif',
        pageSize: "12px",
        pageBold: true,
        showPageNumber: true,
        pageMargins: "18,15,22,15",
        questionSpacing: "10",
        paragraphSpacing: "8",
        contentAlign: "left",
        numberGap: "0.55",
        answerRowHeight: "1.8",
        pageGap: "20",
        previewLayout: "double",
        previewZoom: "auto"
      }
    },
    "word-normal": {
      label: "Word \u666E\u901A",
      settings: { pageMargins: "25.4,25.4,25.4,25.4" }
    },
    "word-narrow": {
      label: "Word \u7A84",
      settings: { pageMargins: "12.7,12.7,12.7,12.7" }
    },
    "word-moderate": {
      label: "Word \u9002\u4E2D",
      settings: { pageMargins: "25.4,19.05,25.4,19.05" }
    },
    compact: {
      label: "\u7D27\u51D1\u7701\u7EB8",
      settings: {
        pageMargins: "12,12,16,12",
        questionSpacing: "4",
        paragraphSpacing: "4",
        lineHeight: "1.35"
      }
    },
    "word-wide": {
      label: "Word \u5BBD",
      settings: { pageMargins: "25.4,50.8,25.4,50.8" }
    }
  });
  var DEFAULT_SETTINGS = Object.freeze({
    mode: "q",
    formulaMode: "native",
    font: '"Times New Roman", SimSun, "Songti SC", serif',
    size: "16px",
    lineHeight: "1.5",
    title: "",
    titleSize: "24px",
    pageFont: '"Times New Roman", SimSun, "Songti SC", serif',
    pageSize: "12px",
    pageBold: true,
    showPageNumber: true,
    pageMargins: "18,15,22,15",
    layoutPreset: "exam",
    questionSpacing: "10",
    previewLayout: "double",
    previewZoom: "auto",
    paragraphSpacing: "8",
    contentAlign: "left",
    numberGap: "0.55",
    answerRowHeight: "1.8",
    pageGap: "20",
    editorPanelWidth: "340",
    editorPanelTab: "document",
    editorOpen: true,
    includeParse: true,
    autoRedirectMobile: false,
    interceptNativeDownload: true,
    interceptAction: "studio"
  });
  var PERSISTABLE_SETTING_KEYS = Object.freeze([
    "mode",
    "formulaMode",
    "font",
    "size",
    "lineHeight",
    "titleSize",
    "pageFont",
    "pageSize",
    "pageBold",
    "showPageNumber",
    "pageMargins",
    "layoutPreset",
    "questionSpacing",
    "previewLayout",
    "previewZoom",
    "paragraphSpacing",
    "contentAlign",
    "numberGap",
    "answerRowHeight",
    "pageGap",
    "editorPanelWidth",
    "editorPanelTab",
    "editorOpen",
    "includeParse",
    "autoRedirectMobile",
    "interceptNativeDownload",
    "interceptAction"
  ]);

  // src/config/storage.js
  var FALLBACK_PREFIX = "xkw_mobile_studio_";
  function hasGmGet() {
    return typeof globalThis.GM_getValue === "function";
  }
  function hasGmSet() {
    return typeof globalThis.GM_setValue === "function";
  }
  function getValue(key, fallbackValue) {
    if (hasGmGet()) {
      return globalThis.GM_getValue(key, fallbackValue);
    }
    try {
      const raw = globalThis.localStorage?.getItem(`${FALLBACK_PREFIX}${key}`);
      if (raw === null || raw === void 0) return fallbackValue;
      return JSON.parse(raw);
    } catch {
      return fallbackValue;
    }
  }
  function setValue(key, value) {
    if (hasGmSet()) {
      globalThis.GM_setValue(key, value);
      return;
    }
    try {
      globalThis.localStorage?.setItem(`${FALLBACK_PREFIX}${key}`, JSON.stringify(value));
    } catch {
    }
  }
  function injectStyle(cssText, styleId = "") {
    if (typeof globalThis.GM_addStyle === "function" && !styleId) {
      return globalThis.GM_addStyle(cssText);
    }
    if (typeof document === "undefined") return null;
    if (styleId) {
      const existing = document.getElementById(styleId);
      if (existing) {
        existing.textContent = cssText;
        return existing;
      }
    }
    const styleEl = document.createElement("style");
    if (styleId) styleEl.id = styleId;
    styleEl.textContent = cssText;
    (document.head || document.documentElement).appendChild(styleEl);
    return styleEl;
  }
  function loadSettings(overrides = {}) {
    const result = { ...DEFAULT_SETTINGS };
    for (const key of PERSISTABLE_SETTING_KEYS) {
      const storageKey = key === "mode" ? "printMode" : key;
      const stored = getValue(storageKey, DEFAULT_SETTINGS[key]);
      if (stored !== void 0 && stored !== null) {
        result[key] = stored;
      }
    }
    for (const [key, value] of Object.entries(overrides)) {
      if (value !== void 0) result[key] = value;
    }
    result.pageBold = String(result.pageBold) !== "false";
    result.showPageNumber = result.showPageNumber !== false && String(result.showPageNumber) !== "false";
    result.editorOpen = result.editorOpen !== false && String(result.editorOpen) !== "false";
    result.includeParse = result.includeParse !== false && String(result.includeParse) !== "false";
    result.autoRedirectMobile = result.autoRedirectMobile === true || String(result.autoRedirectMobile) === "true";
    result.interceptNativeDownload = result.interceptNativeDownload !== false && String(result.interceptNativeDownload) !== "false";
    result.interceptAction = result.interceptAction === "docx" ? "docx" : "studio";
    return result;
  }
  function saveSettings(partial = {}) {
    for (const key of PERSISTABLE_SETTING_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(partial, key)) continue;
      const storageKey = key === "mode" ? "printMode" : key;
      setValue(storageKey, partial[key]);
    }
  }

  // src/formula/decoder.js
  var FORMULA_HASH_REGEX = /Upload\/formula\/([a-f0-9]+)\.(svg|png)(?:[?#]|$)/i;
  var IMG_TAG_REGEX = /<img\b[^>]*>/gi;
  var NAMED_HTML_ENTITIES = Object.freeze({
    nbsp: " ",
    ensp: " ",
    emsp: "\u3000",
    thinsp: " ",
    zwnj: "",
    zwj: "",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    amp: "&",
    times: "\xD7",
    divide: "\xF7",
    plusmn: "\xB1",
    minus: "\u2212",
    deg: "\xB0",
    middot: "\xB7",
    bull: "\u2022",
    hellip: "\u2026",
    mdash: "\u2014",
    ndash: "\u2013",
    ldquo: "\u201C",
    rdquo: "\u201D",
    lsquo: "\u2018",
    rsquo: "\u2019",
    laquo: "\xAB",
    raquo: "\xBB",
    le: "\u2264",
    ge: "\u2265",
    ne: "\u2260",
    approx: "\u2248",
    equiv: "\u2261",
    infin: "\u221E",
    radic: "\u221A",
    prop: "\u221D",
    sim: "\u223C",
    cong: "\u2245",
    ang: "\u2220",
    perp: "\u22A5",
    rarr: "\u2192",
    larr: "\u2190",
    uarr: "\u2191",
    darr: "\u2193",
    harr: "\u2194",
    rArr: "\u21D2",
    hArr: "\u21D4",
    sup1: "\xB9",
    sup2: "\xB2",
    sup3: "\xB3",
    frac12: "\xBD",
    frac14: "\xBC",
    frac34: "\xBE",
    alpha: "\u03B1",
    beta: "\u03B2",
    gamma: "\u03B3",
    delta: "\u03B4",
    epsilon: "\u03B5",
    zeta: "\u03B6",
    eta: "\u03B7",
    theta: "\u03B8",
    iota: "\u03B9",
    kappa: "\u03BA",
    lambda: "\u03BB",
    mu: "\u03BC",
    nu: "\u03BD",
    xi: "\u03BE",
    pi: "\u03C0",
    rho: "\u03C1",
    sigma: "\u03C3",
    tau: "\u03C4",
    phi: "\u03C6",
    chi: "\u03C7",
    psi: "\u03C8",
    omega: "\u03C9",
    Gamma: "\u0393",
    Delta: "\u0394",
    Theta: "\u0398",
    Lambda: "\u039B",
    Xi: "\u039E",
    Pi: "\u03A0",
    Sigma: "\u03A3",
    Phi: "\u03A6",
    Psi: "\u03A8",
    Omega: "\u03A9"
  });
  var HTML_ENTITY_REGEX = /&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-zA-Z][a-zA-Z0-9]+));/g;
  var NBSP_ENTITY_REGEX = /&(?:amp;)?(?:nbsp|#160|#x0*a0);/gi;
  function sanitizeNbspHtml(html = "") {
    return String(html || "").replace(NBSP_ENTITY_REGEX, " ").replace(/\u00a0/g, " ");
  }
  function decodeHtmlEntities(input = "") {
    return sanitizeNbspHtml(input).replace(HTML_ENTITY_REGEX, (full, hex, dec, named) => {
      if (hex) {
        const codePoint = parseInt(hex, 16);
        if (codePoint === 160) return " ";
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : full;
      }
      if (dec) {
        const codePoint = parseInt(dec, 10);
        if (codePoint === 160) return " ";
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : full;
      }
      if (Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, named)) {
        return NAMED_HTML_ENTITIES[named];
      }
      const lower = named.toLowerCase();
      if (lower === "nbsp" || lower === "ensp" || lower === "thinsp") {
        return " ";
      }
      return full;
    });
  }
  function escapeXmlText(input = "") {
    return String(input).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function escapeHtmlAttr(input = "") {
    return escapeXmlText(input).replace(/"/g, "&quot;");
  }
  function decodeMathMLBase64(encoded = "") {
    const clean = String(encoded).trim().replace(/\s+/g, "");
    if (!clean) return "";
    try {
      const binary = globalThis.atob(clean);
      const bytes = new Uint8Array(binary.length);
      for (let idx = 0; idx < binary.length; idx += 1) {
        bytes[idx] = binary.charCodeAt(idx);
      }
      return new TextDecoder("utf-8").decode(bytes).trim();
    } catch {
      return "";
    }
  }
  function extractFormulaHash(src = "") {
    const match = String(src).match(FORMULA_HASH_REGEX);
    return match ? match[1].toLowerCase() : "";
  }
  function buildFormulaSvgUrl(hash) {
    if (!hash) return "";
    return `${FORMULA_CDN_BASE}Upload/formula/${hash}.svg`;
  }
  function buildFormulaPngUrl(hash) {
    if (!hash) return "";
    return `${FORMULA_CDN_BASE}Upload/formula/${hash}.png`;
  }
  function resolveImageUrl(rawSrc = "", preferSvgForFormula = true) {
    const src = String(rawSrc).trim();
    if (!src) return "";
    const hash = extractFormulaHash(src);
    if (hash) {
      return preferSvgForFormula ? buildFormulaSvgUrl(hash) : buildFormulaPngUrl(hash);
    }
    if (/^https?:\/\//i.test(src) || src.startsWith("data:")) {
      return src;
    }
    if (src.startsWith("//")) {
      return `https:${src}`;
    }
    if (/^Upload\//i.test(src)) {
      return `${FORMULA_CDN_BASE}${src}`;
    }
    try {
      return new URL(src, MOBILE_ORIGIN).toString();
    } catch {
      return src;
    }
  }
  function normalizeLatex(rawLatex = "") {
    const decoded = decodeHtmlEntities(rawLatex).trim();
    if (!decoded) return "";
    if (decoded.startsWith("$$") && decoded.endsWith("$$") && decoded.length > 4) {
      return decoded.slice(2, -2).trim();
    }
    if (decoded.startsWith("$") && decoded.endsWith("$") && decoded.length > 2) {
      return decoded.slice(1, -1).trim();
    }
    return decoded;
  }
  function readTagAttr(tagHtml, attrName) {
    const pattern = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
    const match = tagHtml.match(pattern);
    if (!match) return "";
    return match[1] !== void 0 ? match[1] : match[2] || "";
  }
  function collectFormulaRegistry(quesList = []) {
    const registry = /* @__PURE__ */ new Map();
    const scanHtml = (html) => {
      if (!html) return;
      const matches = String(html).matchAll(IMG_TAG_REGEX);
      for (const match of matches) {
        const tag = match[0];
        const src = decodeHtmlEntities(readTagAttr(tag, "src"));
        const hash = extractFormulaHash(src);
        if (!hash) continue;
        const rawMathml = readTagAttr(tag, "mathml").trim();
        const rawLatex = readTagAttr(tag, "latex").trim();
        const existing = registry.get(hash) || {
          hash,
          svgUrl: buildFormulaSvgUrl(hash),
          pngUrl: buildFormulaPngUrl(hash),
          mathmlBase64: "",
          mathml: "",
          latex: ""
        };
        if (rawMathml && !existing.mathml) {
          const decodedMathml = decodeMathMLBase64(rawMathml);
          if (decodedMathml.includes("<math")) {
            existing.mathmlBase64 = rawMathml;
            existing.mathml = decodedMathml;
          }
        }
        if (rawLatex && !existing.latex) {
          existing.latex = normalizeLatex(rawLatex);
        }
        registry.set(hash, existing);
      }
    };
    for (const question of quesList) {
      scanHtml(question.quesAnswer);
      scanHtml(question.quesParse);
      scanHtml(question.quesBody);
    }
    return registry;
  }

  // src/router/url.js
  var PAPER_PATH_PATTERN = /\/(\d{1,3})p(\d+)\.html?/i;
  var QUESTION_PATH_PATTERN = /\/(\d{1,3})q(\d+)\.html?/i;
  function isPcHost(hostname = "") {
    return String(hostname).toLowerCase() === PC_HOST;
  }
  function isMobileHost(hostname = "") {
    return String(hostname).toLowerCase() === MOBILE_HOST;
  }
  function buildMobilePaperUrl(bankId, paperId) {
    const subjectId = String(bankId).trim();
    const pid = String(paperId).trim();
    if (!/^\d{1,3}$/.test(subjectId) || !/^\d+$/.test(pid)) {
      return null;
    }
    const params = new URLSearchParams({
      target: "paper_detail",
      paperId: pid,
      subjectId
    });
    return `${MOBILE_ORIGIN}/${subjectId}p${pid}.html?${params.toString()}`;
  }
  function buildMobileQuestionUrl(bankId, quesId) {
    const subjectId = String(bankId).trim();
    const qid = String(quesId).trim();
    if (!/^\d{1,3}$/.test(subjectId) || !/^\d+$/.test(qid)) {
      return null;
    }
    return `${MOBILE_ORIGIN}/${subjectId}q${qid}.html`;
  }
  function parsePaperIdentityFromUrl(rawUrl) {
    let parsed;
    try {
      parsed = new URL(rawUrl, MOBILE_ORIGIN);
    } catch {
      return { kind: "other", bankId: "", paperId: "", quesId: "" };
    }
    const paperMatch = parsed.pathname.match(PAPER_PATH_PATTERN);
    if (paperMatch) {
      return {
        kind: "paper",
        bankId: paperMatch[1],
        paperId: paperMatch[2],
        quesId: ""
      };
    }
    const queryPaperId = parsed.searchParams.get("paperId") || parsed.searchParams.get("paperid") || "";
    const queryBankId = parsed.searchParams.get("subjectId") || parsed.searchParams.get("bankId") || parsed.searchParams.get("bankid") || "";
    if (/^\d+$/.test(queryPaperId) && /^\d{1,3}$/.test(queryBankId)) {
      return {
        kind: "paper",
        bankId: queryBankId,
        paperId: queryPaperId,
        quesId: ""
      };
    }
    const quesMatch = parsed.pathname.match(QUESTION_PATH_PATTERN);
    if (quesMatch) {
      return {
        kind: "question",
        bankId: quesMatch[1],
        paperId: "",
        quesId: quesMatch[2]
      };
    }
    return { kind: "other", bankId: queryBankId, paperId: "", quesId: "" };
  }
  function parsePaperIdentityFromDocument(doc, rawUrl) {
    const fromUrl = parsePaperIdentityFromUrl(rawUrl);
    if (fromUrl.kind === "paper") return fromUrl;
    if (!doc) return fromUrl;
    const candidates = [];
    const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
    if (canonical) candidates.push(canonical);
    const ogUrl = doc.querySelector('meta[property="og:url"]')?.getAttribute("content");
    if (ogUrl) candidates.push(ogUrl);
    const alternateMobile = doc.querySelector('link[rel="alternate"][media*="handheld"], meta[name="mobile-agent"]');
    if (alternateMobile) {
      const attr = alternateMobile.getAttribute("href") || alternateMobile.getAttribute("content") || "";
      const urlMatch = attr.match(/https?:\/\/[^\s;]+/i);
      if (urlMatch) candidates.push(urlMatch[0]);
    }
    for (const href of candidates) {
      const parsed = parsePaperIdentityFromUrl(href);
      if (parsed.kind === "paper") return parsed;
    }
    const paperIdInput = doc.querySelector('input[name="paperId"], #paperId, [data-paper-id]')?.getAttribute("value") || doc.querySelector("[data-paper-id]")?.getAttribute("data-paper-id") || "";
    const bankIdInput = doc.querySelector('input[name="bankId"], #bankId, [data-bank-id], [data-subject-id]')?.getAttribute("value") || doc.querySelector("[data-bank-id]")?.getAttribute("data-bank-id") || doc.querySelector("[data-subject-id]")?.getAttribute("data-subject-id") || "";
    if (/^\d+$/.test(paperIdInput) && /^\d{1,3}$/.test(bankIdInput)) {
      return {
        kind: "paper",
        bankId: bankIdInput,
        paperId: paperIdInput,
        quesId: ""
      };
    }
    return fromUrl;
  }
  function resolveMobileTargetUrl(rawUrl, doc = null) {
    const identity = parsePaperIdentityFromDocument(doc, rawUrl);
    if (identity.kind === "paper") {
      return {
        identity,
        targetUrl: buildMobilePaperUrl(identity.bankId, identity.paperId),
        isPaper: true
      };
    }
    if (identity.kind === "question") {
      return {
        identity,
        targetUrl: buildMobileQuestionUrl(identity.bankId, identity.quesId),
        isPaper: false
      };
    }
    try {
      const parsed = new URL(rawUrl, MOBILE_ORIGIN);
      parsed.protocol = "https:";
      parsed.hostname = MOBILE_HOST;
      return {
        identity,
        targetUrl: parsed.toString(),
        isPaper: false
      };
    } catch {
      return {
        identity,
        targetUrl: `${MOBILE_ORIGIN}/`,
        isPaper: false
      };
    }
  }

  // src/crawler/nuxt-extractor.js
  var CHINESE_DIGITS = ["", "\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u4E03", "\u516B", "\u4E5D"];
  function numberToChinese(num) {
    const value = Math.max(0, Math.floor(Number(num) || 0));
    if (value === 0) return "\u96F6";
    const hundreds = Math.floor(value / 100);
    const tens = Math.floor(value % 100 / 10);
    const ones = value % 10;
    let out = "";
    if (hundreds > 0) out += `${CHINESE_DIGITS[hundreds]}\u767E`;
    if (tens > 0) {
      out += tens === 1 && hundreds === 0 ? "\u5341" : `${CHINESE_DIGITS[tens]}\u5341`;
    } else if (hundreds > 0 && ones > 0) {
      out += "\u96F6";
    }
    if (ones > 0) out += CHINESE_DIGITS[ones];
    return out;
  }
  function findPaperInVueTree(vm, depth = 0) {
    if (!vm || depth > 10) return null;
    if (vm.paper && Array.isArray(vm.paper.quesList) && vm.paper.quesList.length > 0) {
      return {
        paper: vm.paper,
        bankId: vm.bankId || vm.paper.bankId || "",
        source: "vue-vm"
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
    const items = Array.from(doc.querySelectorAll(".detail-ques-list .index-list"));
    if (!items.length) return null;
    const identity = parsePaperIdentityFromUrl(url);
    const title = doc.querySelector(".paper-detail-title, .paper-title, h1")?.textContent?.trim() || doc.title.replace(/-组卷网$/, "").trim() || "\u8BD5\u5377";
    let currentTypeName = "\u8BD5\u9898";
    let currentTypeId = 1;
    const quesList = [];
    items.forEach((node, index) => {
      const titleEl = node.querySelector(".title");
      if (titleEl && titleEl.textContent.trim()) {
        currentTypeName = titleEl.textContent.trim().replace(/^[一二三四五六七八九十百]+、\s*/, "");
        currentTypeId += 1;
      }
      const bodyEl = node.querySelector(".ques-body");
      if (!bodyEl) return;
      quesList.push({
        id: index + 1,
        qbmId: "",
        quesBody: bodyEl.innerHTML,
        quesAnswer: "",
        quesParse: "",
        frontExplain: "",
        afterExplain: "",
        quesType: { id: currentTypeId, name: currentTypeName },
        quesDiff: { name: "" },
        quesDiffValue: 0,
        categoriesInfo: "",
        from: ""
      });
    });
    if (!quesList.length) return null;
    return {
      paper: {
        id: Number(identity.paperId) || 0,
        bankId: Number(identity.bankId) || 0,
        title,
        quesCount: quesList.length,
        quesList
      },
      bankId: identity.bankId,
      source: "dom-fallback"
    };
  }
  function extractRawPaperPayload(win = globalThis.window, doc = globalThis.document) {
    const url = win?.location?.href || "";
    const urlIdentity = parsePaperIdentityFromUrl(url);
    const nuxtRoot = doc?.querySelector?.("#__nuxt")?.__vue__;
    const fromVue = findPaperInVueTree(nuxtRoot);
    if (fromVue) {
      if (!urlIdentity.paperId || String(fromVue.paper.id) === String(urlIdentity.paperId)) {
        return fromVue;
      }
    }
    const pageWin = typeof globalThis.unsafeWindow !== "undefined" && globalThis.unsafeWindow ? globalThis.unsafeWindow : win;
    const nuxtDataList = win?.__NUXT__?.data || pageWin?.__NUXT__?.data;
    if (Array.isArray(nuxtDataList)) {
      for (const entry of nuxtDataList) {
        if (entry?.paper && Array.isArray(entry.paper.quesList) && entry.paper.quesList.length > 0) {
          if (!urlIdentity.paperId || String(entry.paper.id) === String(urlIdentity.paperId)) {
            return {
              paper: entry.paper,
              bankId: entry.bankId || entry.paper.bankId || urlIdentity.bankId,
              source: "nuxt-ssr"
            };
          }
        }
      }
    }
    if (fromVue) return fromVue;
    return extractPaperFromDom(doc, url);
  }
  function normalizePaperData(rawPaper, meta = {}) {
    const quesList = Array.isArray(rawPaper?.quesList) ? rawPaper.quesList : [];
    const formulaRegistry = collectFormulaRegistry(quesList);
    const sections = [];
    let currentSection = null;
    let sectionCounter = 0;
    quesList.forEach((rawQuestion, idx) => {
      const typeId = rawQuestion?.quesType?.id ?? `type-${idx}`;
      const typeName = rawQuestion?.quesType?.name || "\u8BD5\u9898";
      if (!currentSection || currentSection.typeId !== typeId) {
        sectionCounter += 1;
        const chineseNumber = numberToChinese(sectionCounter);
        currentSection = {
          index: sectionCounter,
          chineseNumber,
          typeId,
          typeName,
          title: `${chineseNumber}\u3001${typeName}`,
          questions: []
        };
        sections.push(currentSection);
      }
      currentSection.questions.push({
        index: idx + 1,
        id: rawQuestion.id ?? idx + 1,
        qbmId: rawQuestion.qbmId || "",
        typeId,
        typeName,
        diffName: rawQuestion?.quesDiff?.name || "",
        diffValue: rawQuestion.quesDiffValue ?? null,
        categoriesInfo: rawQuestion.categoriesInfo || "",
        from: rawQuestion.from || "",
        frontExplain: rawQuestion.frontExplain || "",
        afterExplain: rawQuestion.afterExplain || "",
        bodyHtml: rawQuestion.quesBody || "",
        answerHtml: rawQuestion.quesAnswer || "",
        parseHtml: rawQuestion.quesParse || ""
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
      paperId: String(rawPaper?.id || meta.paperId || ""),
      bankId: String(rawPaper?.bankId || meta.bankId || ""),
      source: meta.source || "unknown",
      title: String(rawPaper?.title || "\u8BD5\u5377").trim(),
      year: rawPaper?.year || "",
      grade: rawPaper?.grade?.name || "",
      area: rawPaper?.area?.name || "",
      paperType: rawPaper?.paperType?.name || "",
      time: rawPaper?.time || "",
      questionCount: quesList.length,
      answersAvailable,
      formulaStats: {
        uniqueFormulas: formulaRegistry.size,
        mathmlCount,
        latexCount
      },
      sections,
      formulaRegistry
    };
  }
  function crawlCurrentMobilePaper(win = globalThis.window, doc = globalThis.document) {
    const payload = extractRawPaperPayload(win, doc);
    if (!payload) return null;
    return normalizePaperData(payload.paper, {
      bankId: payload.bankId,
      source: payload.source
    });
  }

  // src/crawler/spa-observer.js
  function observeSpaNavigation(callback) {
    let lastHref = window.location.href;
    let debounceTimer = null;
    const notify = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const current = window.location.href;
        if (current !== lastHref) {
          lastHref = current;
        }
        callback(current);
      }, 180);
    };
    const originalPush = history.pushState;
    const originalReplace = history.replaceState;
    history.pushState = function patchedPushState(...args) {
      const result = originalPush.apply(this, args);
      notify();
      return result;
    };
    history.replaceState = function patchedReplaceState(...args) {
      const result = originalReplace.apply(this, args);
      notify();
      return result;
    };
    window.addEventListener("popstate", notify);
    const observer = new MutationObserver(() => {
      if (window.location.href !== lastHref) {
        notify();
      }
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return () => {
      history.pushState = originalPush;
      history.replaceState = originalReplace;
      window.removeEventListener("popstate", notify);
      observer.disconnect();
      if (debounceTimer) clearTimeout(debounceTimer);
    };
  }

  // src/protocol/alicfw.js
  var ALICFW_XOR_MASK = 1328233025;
  var ALICFW_SEED_MOD = 2061440;
  var ALICFW_VERSION = "v1.200309.1";
  function multiplyUint32(left, right) {
    const low = (left & 65535) * right;
    const high = ((left >>> 16) * right & 65535) << 16;
    return low + high & 4294967295;
  }
  function murmur3Hash32(input, seed) {
    const text = String(input);
    let state = seed >>> 0;
    const constOne = 3432918353;
    const constTwo = 461845907;
    const remainder = text.length & 3;
    const fullBytes = text.length - remainder;
    let offset = 0;
    while (offset < fullBytes) {
      let chunk = text.charCodeAt(offset) & 255 | (text.charCodeAt(offset + 1) & 255) << 8 | (text.charCodeAt(offset + 2) & 255) << 16 | (text.charCodeAt(offset + 3) & 255) << 24;
      offset += 4;
      chunk = multiplyUint32(chunk, constOne);
      chunk = chunk << 15 | chunk >>> 17;
      chunk = multiplyUint32(chunk, constTwo);
      state ^= chunk;
      state = state << 13 | state >>> 19;
      const mixed = multiplyUint32(state, 5);
      state = (mixed & 65535) + 27492 + (((mixed >>> 16) + 58964 & 65535) << 16);
    }
    let tail = 0;
    if (remainder === 3) {
      tail ^= (text.charCodeAt(offset + 2) & 255) << 16;
    }
    if (remainder >= 2) {
      tail ^= (text.charCodeAt(offset + 1) & 255) << 8;
    }
    if (remainder >= 1) {
      tail ^= text.charCodeAt(offset) & 255;
      tail = multiplyUint32(tail, constOne);
      tail = tail << 15 | tail >>> 17;
      tail = multiplyUint32(tail, constTwo);
      state ^= tail;
    }
    state ^= text.length;
    state ^= state >>> 16;
    state = multiplyUint32(state, 2246822507);
    state ^= state >>> 13;
    state = multiplyUint32(state, 3266489909);
    state ^= state >>> 16;
    return state >>> 0;
  }
  function parseAlicfwChallenge(html) {
    if (typeof html !== "string" || !html.includes("parm_0") || !html.includes("parm_1")) {
      return null;
    }
    const paramZero = html.match(/name=["']parm_0["'][^>]*value=\s*["']?(\d+)["']?/i)?.[1];
    const paramOne = html.match(/name=["']parm_1["'][^>]*value=\s*["']?(\d+)["']?/i)?.[1];
    if (!paramZero || !paramOne) return null;
    return { paramZero, paramOne };
  }
  function buildAlicfwCookies(challenge, host, viewport = {}) {
    const width = Math.max(320, Math.round(Number(viewport.width) || 1440));
    const height = Math.max(480, Math.round(Number(viewport.height) || 900));
    const maskedWidth = (width ^ ALICFW_XOR_MASK) >>> 0;
    const maskedHeight = (height ^ ALICFW_XOR_MASK) >>> 0;
    const payload = `${host}&${challenge.paramZero}&${challenge.paramOne}&${maskedWidth}&${maskedHeight}`;
    const seed = Number(challenge.paramOne) % ALICFW_SEED_MOD;
    const digest = murmur3Hash32(payload, seed);
    const rawToken = `${digest}|${challenge.paramOne}|${maskedWidth}|${maskedHeight}`;
    return {
      alicfw: encodeURIComponent(rawToken),
      alicfw_gfver: ALICFW_VERSION
    };
  }
  function isWafSliderPage(html) {
    if (typeof html !== "string") return false;
    return html.includes("aliyun_waf_aa") || html.includes("aliyunCaptcha") || html.includes("\u6ED1\u52A8\u9A8C\u8BC1\u9875\u9762");
  }

  // src/crawler/protocol-browser.js
  var COOKIE_CACHE_KEY = "protocolCookieCache";
  var paperCache = /* @__PURE__ */ new Map();
  function sliceNuxtExpression(html) {
    const marker = "window.__NUXT__=";
    const startIndex = html.indexOf(marker);
    if (startIndex === -1) return "";
    const exprStart = startIndex + marker.length;
    const scriptEnd = html.indexOf("<\/script>", exprStart);
    if (scriptEnd === -1) return "";
    return html.slice(exprStart, scriptEnd).trim().replace(/;+$/, "");
  }
  function parseNuxtPayloadFromHtmlBrowser(html, fallbackMeta = {}) {
    const expression = sliceNuxtExpression(String(html || ""));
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
          bankId: String(entry.bankId || entry.paper.bankId || fallbackMeta.bankId || ""),
          paperId: String(entry.paper.id || fallbackMeta.paperId || ""),
          source: "protocol-gm"
        };
      }
    }
    return null;
  }
  function parseCookieHeader(rawHeader) {
    const jar = /* @__PURE__ */ new Map();
    for (const part of String(rawHeader || "").split(";")) {
      const eqIdx = part.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = part.slice(0, eqIdx).trim();
      const val = part.slice(eqIdx + 1).trim();
      if (key) jar.set(key, val);
    }
    return jar;
  }
  function serializeCookieJar(jar) {
    return Array.from(jar.entries()).map(([key, val]) => `${key}=${val}`).join("; ");
  }
  function absorbRawHeaderCookies(jar, rawHeaders) {
    const lines = String(rawHeaders || "").split(/\r?\n/);
    for (const line of lines) {
      if (!/^set-cookie\s*:/i.test(line)) continue;
      const pair = line.replace(/^set-cookie\s*:/i, "").split(";")[0] || "";
      const eqIdx = pair.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (key) jar.set(key, val);
    }
  }
  function gmGetText(url, cookieHeader, timeoutMs = 15e3) {
    return new Promise((resolve, reject) => {
      if (typeof globalThis.GM_xmlhttpRequest !== "function") {
        reject(new Error("GM_xmlhttpRequest unavailable"));
        return;
      }
      const headers = {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
        ...cookieHeader ? { Cookie: cookieHeader } : {}
      };
      globalThis.GM_xmlhttpRequest({
        method: "GET",
        url,
        anonymous: true,
        headers,
        timeout: timeoutMs,
        onload(resp) {
          resolve({
            status: resp.status,
            text: resp.responseText || "",
            responseHeaders: resp.responseHeaders || ""
          });
        },
        onerror() {
          reject(new Error("\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25"));
        },
        ontimeout() {
          reject(new Error("\u534F\u8BAE\u8BF7\u6C42\u8D85\u65F6"));
        }
      });
    });
  }
  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  async function fetchMobilePaperViaGmProtocol(bankId, paperId, options = {}) {
    const cleanBankId = String(bankId || "").trim();
    const cleanPaperId = String(paperId || "").trim();
    if (!/^\d{1,3}$/.test(cleanBankId) || !/^\d+$/.test(cleanPaperId)) {
      throw new Error("\u65E0\u6548\u8BD5\u5377\u7F16\u53F7");
    }
    const targetUrl = `${MOBILE_ORIGIN}/${cleanBankId}p${cleanPaperId}.html`;
    const cachedCookie = options.cookie || getValue(COOKIE_CACHE_KEY, "");
    const jar = parseCookieHeader(cachedCookie);
    const requestOnce = async () => {
      const cookieStr = serializeCookieJar(jar);
      if (typeof options.httpGet === "function") {
        return options.httpGet(targetUrl, cookieStr);
      }
      if (typeof globalThis.GM_xmlhttpRequest === "function") {
        return gmGetText(targetUrl, cookieStr, options.timeoutMs || 15e3);
      }
      if (typeof globalThis.fetch === "function" && globalThis.location?.origin === MOBILE_ORIGIN) {
        const response = await globalThis.fetch(targetUrl, { credentials: "include" });
        return {
          status: response.status,
          text: await response.text(),
          responseHeaders: ""
        };
      }
      throw new Error("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u8DE8\u7AD9\u534F\u8BAE\u8BF7\u6C42");
    };
    let result = await requestOnce();
    absorbRawHeaderCookies(jar, result.responseHeaders);
    const challenge = parseAlicfwChallenge(result.text);
    if (challenge) {
      const computed = buildAlicfwCookies(challenge, new URL(targetUrl).host, {
        width: globalThis.innerWidth || 1440,
        height: globalThis.innerHeight || 900
      });
      for (const [key, val] of Object.entries(computed)) {
        jar.set(key, val);
      }
      await delay(options.challengeDelayMs ?? 250);
      result = await requestOnce();
      absorbRawHeaderCookies(jar, result.responseHeaders);
    }
    if (isWafSliderPage(result.text)) {
      const err = new Error("\u9700\u8981\u5B8C\u6210\u4E00\u6B21\u9A8C\u8BC1\uFF0C\u8BF7\u5207\u6362\u79FB\u52A8\u7248\u6253\u5F00");
      err.code = "WAF_SLIDER_REQUIRED";
      throw err;
    }
    const payload = parseNuxtPayloadFromHtmlBrowser(result.text, {
      bankId: cleanBankId,
      paperId: cleanPaperId
    });
    if (!payload) {
      throw new Error("\u672A\u89E3\u6790\u5230\u8BD5\u5377\u6570\u636E");
    }
    const updatedCookies = serializeCookieJar(jar);
    if (updatedCookies) {
      setValue(COOKIE_CACHE_KEY, updatedCookies);
    }
    return normalizePaperData(payload.paper, {
      bankId: payload.bankId || cleanBankId,
      paperId: payload.paperId || cleanPaperId,
      source: payload.source
    });
  }
  function extractPcDomPaperFallback(doc, rawUrl = "") {
    if (!doc) return null;
    const identity = parsePaperIdentityFromDocument(doc, rawUrl);
    const bodyNodes = Array.from(doc.querySelectorAll(".exam-item__cnt"));
    if (!bodyNodes.length) return null;
    const extractCleanHeading = (node) => {
      if (!node) return "";
      const clone = node.cloneNode(true);
      clone.querySelectorAll("button, a, .btn, .tag, .badge, .label, .exam-info, .paper-info, .info-list, ul").forEach((el) => el.remove());
      return (clone.textContent || "").replace(/\s+/g, " ").trim();
    };
    const titleFromDoc = String(doc.title || "").replace(/[-_—|]\s*组卷网.*$/i, "").trim();
    const headingNode = doc.querySelector(".exam-title h1, .paper-title h1, h1.exam-title, h1.paper-title, h1");
    const title = extractCleanHeading(headingNode) || titleFromDoc || "\u8BD5\u5377";
    const quesList = bodyNodes.map((node, idx) => {
      const itemRoot = node.closest(".exam-item, .ques-item, [quesid]") || node.parentElement;
      const sectionNode = itemRoot?.closest(".sec-item, .ques-type-box, .sec-list")?.querySelector(".sec-title, .type-title, h2, h3");
      const sectionTitle = extractCleanHeading(sectionNode).replace(/添加题型下试题/g, "").trim() || "\u8BD5\u9898";
      const bodyClone = node.cloneNode(true);
      bodyClone.querySelectorAll(".quesindex, .q-index, .exam-item__idx").forEach((el) => el.remove());
      const cleanBodyHtml = bodyClone.innerHTML.replace(/^(\s*(?:<(?:p|div|span)\b[^>]*>\s*)*)\d+\s*[\.．、]\s*/i, "$1").trim();
      return {
        id: Number(itemRoot?.getAttribute?.("quesid")) || idx + 1,
        qbmId: "",
        quesBody: cleanBodyHtml,
        quesAnswer: "",
        quesParse: "",
        frontExplain: "",
        afterExplain: "",
        quesType: { id: sectionTitle, name: sectionTitle.replace(/^[一二三四五六七八九十百]+、\s*/, "") || "\u8BD5\u9898" },
        quesDiff: { name: "" },
        quesDiffValue: 0,
        categoriesInfo: "",
        from: ""
      };
    });
    return normalizePaperData(
      {
        id: Number(identity.paperId) || 0,
        bankId: Number(identity.bankId) || 0,
        title,
        quesCount: quesList.length,
        quesList
      },
      {
        bankId: identity.bankId,
        paperId: identity.paperId,
        source: "pc-dom-fallback"
      }
    );
  }
  async function resolveCurrentPaperMultiStrategy(win = globalThis.window, doc = globalThis.document, options = {}) {
    const currentUrl = win?.location?.href || "";
    const identity = parsePaperIdentityFromDocument(doc, currentUrl) || parsePaperIdentityFromUrl(currentUrl);
    const cacheKey = identity.bankId && identity.paperId ? `${identity.bankId}:${identity.paperId}` : "";
    const inMemory = crawlCurrentMobilePaper(win, doc);
    if (inMemory && inMemory.questionCount > 0 && inMemory.source !== "dom-fallback") {
      if (cacheKey) paperCache.set(cacheKey, inMemory);
      return inMemory;
    }
    if (!options.forceRefresh && cacheKey && paperCache.has(cacheKey)) {
      return paperCache.get(cacheKey);
    }
    if (identity.kind === "paper" && identity.bankId && identity.paperId) {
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
          pcFallback.protocolWarning = protocolErr?.code || protocolErr?.message || "";
          return pcFallback;
        }
        throw protocolErr;
      }
    }
    if (inMemory && inMemory.questionCount > 0) return inMemory;
    return extractPcDomPaperFallback(doc, currentUrl);
  }

  // src/crawler/download-interceptor.js
  var PC_DOWNLOAD_SELECTOR = '[data-btn-type="paperDownload"], .btnTestDown, a[title="\u8BD5\u5377\u4E0B\u8F7D"]';
  var MOBILE_DOWNLOAD_TEXT_REGEX = /^(?:下载试卷|试卷下载|立即下载|导出试卷)$/;
  function isInsideStudioUi(element) {
    return Boolean(element?.closest?.('[id^="xkw-"], .xkw-dock, #xkw-preview-overlay'));
  }
  function matchNativeDownloadTrigger(target, hostname = "") {
    if (!target || typeof target.closest !== "function" || isInsideStudioUi(target)) {
      return null;
    }
    const pcMatch = target.closest(PC_DOWNLOAD_SELECTOR);
    if (pcMatch && !isInsideStudioUi(pcMatch)) {
      return pcMatch;
    }
    const linkMatch = target.closest('a[href*="/downloadsetting/"], a[href*="/dialog/downloadword"]');
    if (linkMatch && !isInsideStudioUi(linkMatch)) {
      return linkMatch;
    }
    if (String(hostname).toLowerCase().includes("mzujuan")) {
      const clickable = target.closest('button, a, [role="button"], .btn, .van-button, .download-btn, .footer-btn, div');
      if (clickable && !isInsideStudioUi(clickable)) {
        const text = (clickable.textContent || "").replace(/\s+/g, "").trim();
        if (text.length > 0 && text.length <= 8 && MOBILE_DOWNLOAD_TEXT_REGEX.test(text)) {
          return clickable;
        }
      }
    }
    return null;
  }
  function installDownloadInterceptor({ isEnabled, onIntercept, doc = globalThis.document, win = globalThis.window } = {}) {
    if (!doc) return () => {
    };
    const handleClick = (event) => {
      if (typeof isEnabled === "function" && !isEnabled()) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const trigger = matchNativeDownloadTrigger(event.target, win?.location?.hostname || "");
      if (!trigger) return;
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
      }
      onIntercept?.({ trigger, event });
    };
    doc.addEventListener("click", handleClick, true);
    return () => {
      doc.removeEventListener("click", handleClick, true);
    };
  }

  // src/exporter/zip.js
  var CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let byte = 0; byte < 256; byte += 1) {
      let crc = byte;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc & 1) !== 0 ? 3988292384 ^ crc >>> 1 : crc >>> 1;
      }
      table[byte] = crc >>> 0;
    }
    return table;
  })();
  var TEXT_ENCODER = new TextEncoder();
  function crc32(bytes) {
    let crc = 4294967295;
    for (let idx = 0; idx < bytes.length; idx += 1) {
      crc = CRC_TABLE[(crc ^ bytes[idx]) & 255] ^ crc >>> 8;
    }
    return (crc ^ 4294967295) >>> 0;
  }
  function toBytes(content) {
    if (content instanceof Uint8Array) return content;
    if (content instanceof ArrayBuffer) return new Uint8Array(content);
    return TEXT_ENCODER.encode(String(content ?? ""));
  }
  function dosDateTime(date = /* @__PURE__ */ new Date()) {
    const year = Math.max(1980, date.getFullYear());
    const dosTime = (date.getHours() & 31) << 11 | (date.getMinutes() & 63) << 5 | date.getSeconds() >> 1 & 31;
    const dosDate = (year - 1980 & 127) << 9 | (date.getMonth() + 1 & 15) << 5 | date.getDate() & 31;
    return { dosTime, dosDate };
  }
  function createZipBytes(entries = []) {
    const { dosTime, dosDate } = dosDateTime();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    for (const entry of entries) {
      const nameBytes = TEXT_ENCODER.encode(entry.name.replace(/^\/+/, ""));
      const dataBytes = toBytes(entry.data);
      const checksum = crc32(dataBytes);
      const size = dataBytes.length;
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const localView = new DataView(localHeader.buffer);
      localView.setUint32(0, 67324752, true);
      localView.setUint16(4, 20, true);
      localView.setUint16(6, 2048, true);
      localView.setUint16(8, 0, true);
      localView.setUint16(10, dosTime, true);
      localView.setUint16(12, dosDate, true);
      localView.setUint32(14, checksum, true);
      localView.setUint32(18, size, true);
      localView.setUint32(22, size, true);
      localView.setUint16(26, nameBytes.length, true);
      localView.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);
      localParts.push(localHeader, dataBytes);
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const centralView = new DataView(centralHeader.buffer);
      centralView.setUint32(0, 33639248, true);
      centralView.setUint16(4, 20, true);
      centralView.setUint16(6, 20, true);
      centralView.setUint16(8, 2048, true);
      centralView.setUint16(10, 0, true);
      centralView.setUint16(12, dosTime, true);
      centralView.setUint16(14, dosDate, true);
      centralView.setUint32(16, checksum, true);
      centralView.setUint32(20, size, true);
      centralView.setUint32(24, size, true);
      centralView.setUint16(28, nameBytes.length, true);
      centralView.setUint16(30, 0, true);
      centralView.setUint16(32, 0, true);
      centralView.setUint16(34, 0, true);
      centralView.setUint16(36, 0, true);
      centralView.setUint32(38, 0, true);
      centralView.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);
      centralParts.push(centralHeader);
      offset += localHeader.length + size;
    }
    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, 101010256, true);
    eocdView.setUint16(4, 0, true);
    eocdView.setUint16(6, 0, true);
    eocdView.setUint16(8, entries.length, true);
    eocdView.setUint16(10, entries.length, true);
    eocdView.setUint32(12, centralSize, true);
    eocdView.setUint32(16, offset, true);
    eocdView.setUint16(20, 0, true);
    const totalLength = offset + centralSize + eocd.length;
    const output = new Uint8Array(totalLength);
    let cursor = 0;
    for (const part of localParts) {
      output.set(part, cursor);
      cursor += part.length;
    }
    for (const part of centralParts) {
      output.set(part, cursor);
      cursor += part.length;
    }
    output.set(eocd, cursor);
    return output;
  }

  // src/exporter/media.js
  var TEXT_DECODER = new TextDecoder("utf-8");
  function readUint16BE(bytes, offset) {
    return bytes[offset] << 8 | bytes[offset + 1];
  }
  function readUint16LE(bytes, offset) {
    return bytes[offset] | bytes[offset + 1] << 8;
  }
  function readUint32BE(bytes, offset) {
    return (bytes[offset] << 24 >>> 0) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
  }
  function inspectImageBytes(bytes) {
    if (!bytes || bytes.length < 10) return null;
    if (bytes.length >= 24 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
      return {
        ext: "png",
        mimeType: "image/png",
        widthPx: readUint32BE(bytes, 16),
        heightPx: readUint32BE(bytes, 20)
      };
    }
    if (bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70) {
      return {
        ext: "gif",
        mimeType: "image/gif",
        widthPx: readUint16LE(bytes, 6),
        heightPx: readUint16LE(bytes, 8)
      };
    }
    if (bytes[0] === 255 && bytes[1] === 216) {
      let offset = 2;
      while (offset + 9 < bytes.length) {
        if (bytes[offset] !== 255) {
          offset += 1;
          continue;
        }
        const marker = bytes[offset + 1];
        if (marker === 216 || marker === 1 || marker >= 208 && marker <= 215) {
          offset += 2;
          continue;
        }
        if (marker === 217 || marker === 218) break;
        const segLen = readUint16BE(bytes, offset + 2);
        if (marker >= 192 && marker <= 195 || marker >= 197 && marker <= 199 || marker >= 201 && marker <= 203 || marker >= 205 && marker <= 207) {
          return {
            ext: "jpeg",
            mimeType: "image/jpeg",
            heightPx: readUint16BE(bytes, offset + 5),
            widthPx: readUint16BE(bytes, offset + 7)
          };
        }
        offset += 2 + Math.max(2, segLen);
      }
      return { ext: "jpeg", mimeType: "image/jpeg", widthPx: 200, heightPx: 120 };
    }
    const headText = TEXT_DECODER.decode(bytes.slice(0, Math.min(bytes.length, 512))).trim();
    if (headText.startsWith("<svg") || headText.includes("<svg")) {
      const wMatch = headText.match(/\bwidth\s*=\s*["']([\d.]+)/i);
      const hMatch = headText.match(/\bheight\s*=\s*["']([\d.]+)/i);
      let widthPx = wMatch ? Number(wMatch[1]) : 0;
      let heightPx = hMatch ? Number(hMatch[1]) : 0;
      if ((!widthPx || !heightPx) && /viewBox\s*=\s*["']([^"']+)["']/i.test(headText)) {
        const vb = headText.match(/viewBox\s*=\s*["']([^"']+)["']/i)[1].trim().split(/[\s,]+/).map(Number);
        if (vb.length === 4) {
          widthPx = widthPx || vb[2];
          heightPx = heightPx || vb[3];
        }
      }
      return {
        ext: "svg",
        mimeType: "image/svg+xml",
        widthPx: widthPx || 40,
        heightPx: heightPx || 18
      };
    }
    return null;
  }
  function fetchBinaryViaGm(url, timeoutMs = 15e3) {
    return new Promise((resolve, reject) => {
      if (typeof globalThis.GM_xmlhttpRequest !== "function") {
        reject(new Error("GM_xmlhttpRequest unavailable"));
        return;
      }
      globalThis.GM_xmlhttpRequest({
        method: "GET",
        url,
        responseType: "arraybuffer",
        timeout: timeoutMs,
        onload(resp) {
          if (resp.status >= 200 && resp.status < 300 && resp.response) {
            resolve(new Uint8Array(resp.response));
          } else {
            reject(new Error(`HTTP ${resp.status} for ${url}`));
          }
        },
        onerror() {
          reject(new Error(`Network error for ${url}`));
        },
        ontimeout() {
          reject(new Error(`Timeout for ${url}`));
        }
      });
    });
  }
  async function fetchBinaryBytes(url, timeoutMs = 15e3) {
    if (typeof globalThis.GM_xmlhttpRequest === "function") {
      return fetchBinaryViaGm(url, timeoutMs);
    }
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetch(url, controller ? { signal: controller.signal } : void 0);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  async function rasterizeSvgToHiDpiPng(svgBytes, logicalW, logicalH, scale = 3) {
    if (typeof document === "undefined" || typeof Image === "undefined" || typeof URL?.createObjectURL !== "function") {
      return null;
    }
    const blob = new Blob([svgBytes], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("SVG load failed"));
        el.src = blobUrl;
      });
      const width = Math.max(1, Math.round(logicalW || img.naturalWidth || 40));
      const height = Math.max(1, Math.round(logicalH || img.naturalHeight || 18));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!pngBlob) return null;
      return {
        bytes: new Uint8Array(await pngBlob.arrayBuffer()),
        ext: "png",
        mimeType: "image/png",
        widthPx: width,
        heightPx: height
      };
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }
  async function fetchSingleMediaAsset(item, fetcher) {
    const hash = item.isFormula ? extractFormulaHash(item.url) : "";
    if (hash) {
      const svgUrl = buildFormulaSvgUrl(hash);
      const pngUrl = buildFormulaPngUrl(hash);
      if (typeof document !== "undefined") {
        try {
          const svgBytes = await fetcher(svgUrl);
          const info2 = inspectImageBytes(svgBytes);
          const raster = await rasterizeSvgToHiDpiPng(svgBytes, info2?.widthPx, info2?.heightPx, 3);
          if (raster) return raster;
        } catch {
        }
      }
      const pngBytes = await fetcher(pngUrl);
      const pngInfo = inspectImageBytes(pngBytes);
      if (pngInfo) {
        return { bytes: pngBytes, ...pngInfo };
      }
      return null;
    }
    const rawBytes = await fetcher(item.url);
    const info = inspectImageBytes(rawBytes);
    if (!info) return null;
    if (info.ext === "svg") {
      const raster = await rasterizeSvgToHiDpiPng(rawBytes, info.widthPx, info.heightPx, 3);
      if (raster) return raster;
    }
    return { bytes: rawBytes, ...info };
  }
  async function collectMediaAssets(items = [], options = {}) {
    const {
      fetcher = fetchBinaryBytes,
      concurrency = 6,
      onProgress = null
    } = options;
    const uniqueMap = /* @__PURE__ */ new Map();
    for (const item of items) {
      if (item?.url && !uniqueMap.has(item.url)) {
        uniqueMap.set(item.url, item);
      }
    }
    const uniqueList = Array.from(uniqueMap.values());
    const mediaMap = /* @__PURE__ */ new Map();
    let completed = 0;
    let nextIndex = 0;
    let rIdSeq = 2;
    rIdSeq = 10;
    const worker = async () => {
      while (nextIndex < uniqueList.length) {
        const currentIdx = nextIndex;
        nextIndex += 1;
        const item = uniqueList[currentIdx];
        try {
          const asset = await fetchSingleMediaAsset(item, fetcher);
          if (asset && asset.bytes?.length > 0 && asset.ext !== "svg") {
            const mediaIndex = rIdSeq;
            rIdSeq += 1;
            const fileName = `image${mediaIndex}.${asset.ext}`;
            mediaMap.set(item.url, {
              rId: `rId${mediaIndex}`,
              fileName,
              target: `media/${fileName}`,
              zipPath: `word/media/${fileName}`,
              bytes: asset.bytes,
              widthPx: asset.widthPx,
              heightPx: asset.heightPx,
              ext: asset.ext,
              mimeType: asset.mimeType,
              isFormula: Boolean(item.isFormula)
            });
          }
        } catch {
        } finally {
          completed += 1;
          onProgress?.({ completed, total: uniqueList.length });
        }
      }
    };
    const workers = Array.from({ length: Math.min(concurrency, uniqueList.length || 1) }, () => worker());
    await Promise.all(workers);
    return mediaMap;
  }

  // src/formula/mathml.js
  var MATHML_NS = "http://www.w3.org/1998/Math/MathML";
  function parseXmlFragment(xmlString) {
    const tokens = [];
    const tokenRegex = /<!--[\s\S]*?-->|<\/?[A-Za-z_][\w:.-]*(?:\s+[^<>]*?)?\/?>|[^<]+/g;
    let match;
    while ((match = tokenRegex.exec(xmlString)) !== null) {
      tokens.push(match[0]);
    }
    const root = { type: "root", children: [] };
    const stack = [root];
    for (const token of tokens) {
      if (token.startsWith("<!--")) continue;
      if (token.startsWith("</")) {
        const closeName = token.slice(2, -1).trim().toLowerCase();
        while (stack.length > 1) {
          const top = stack.pop();
          if (top.tag === closeName) break;
        }
        continue;
      }
      if (token.startsWith("<")) {
        const selfClosing = token.endsWith("/>");
        const inner = token.slice(1, selfClosing ? -2 : -1).trim();
        const spaceIdx = inner.search(/\s/);
        const tag = (spaceIdx === -1 ? inner : inner.slice(0, spaceIdx)).toLowerCase();
        const attrStr = spaceIdx === -1 ? "" : inner.slice(spaceIdx + 1);
        const attrs = {};
        const attrRegex = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
        let attrMatch;
        while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
          attrs[attrMatch[1]] = decodeHtmlEntities(attrMatch[2] !== void 0 ? attrMatch[2] : attrMatch[3] || "");
        }
        const node = { type: "element", tag, attrs, children: [] };
        stack[stack.length - 1].children.push(node);
        if (!selfClosing) {
          stack.push(node);
        }
        continue;
      }
      const text = decodeHtmlEntities(token);
      if (text) {
        stack[stack.length - 1].children.push({ type: "text", text });
      }
    }
    return root.children.find((child) => child.type === "element" && child.tag === "math") || null;
  }
  function expandMfencedNode(node) {
    const open = Object.prototype.hasOwnProperty.call(node.attrs, "open") ? node.attrs.open : "(";
    const close = Object.prototype.hasOwnProperty.call(node.attrs, "close") ? node.attrs.close : ")";
    const separatorsRaw = Object.prototype.hasOwnProperty.call(node.attrs, "separators") ? node.attrs.separators.replace(/\s+/g, "") : ",";
    const elementChildren = node.children.filter((child) => child.type === "element");
    const newChildren = [];
    if (open) {
      newChildren.push({
        type: "element",
        tag: "mo",
        attrs: { stretchy: "true" },
        children: [{ type: "text", text: open }]
      });
    }
    elementChildren.forEach((child, idx) => {
      newChildren.push(normalizeAstNode(child));
      if (idx < elementChildren.length - 1 && separatorsRaw.length > 0) {
        const sepChar = separatorsRaw[Math.min(idx, separatorsRaw.length - 1)];
        newChildren.push({
          type: "element",
          tag: "mo",
          attrs: { separator: "true" },
          children: [{ type: "text", text: sepChar }]
        });
      }
    });
    if (close) {
      newChildren.push({
        type: "element",
        tag: "mo",
        attrs: { stretchy: "true" },
        children: [{ type: "text", text: close }]
      });
    }
    return {
      type: "element",
      tag: "mrow",
      attrs: {},
      children: newChildren
    };
  }
  function normalizeAstNode(node) {
    if (node.type === "text") return node;
    if (node.tag === "mfenced") {
      return expandMfencedNode(node);
    }
    return {
      type: "element",
      tag: node.tag,
      attrs: { ...node.attrs },
      children: node.children.map(normalizeAstNode)
    };
  }
  function serializeAstNode(node) {
    if (node.type === "text") {
      return escapeXmlText(node.text);
    }
    const attrsText = Object.entries(node.attrs).filter(([, value]) => value !== void 0 && value !== null && value !== "").map(([key, value]) => ` ${key}="${escapeHtmlAttr(value)}"`).join("");
    const inner = node.children.map(serializeAstNode).join("");
    return `<${node.tag}${attrsText}>${inner}</${node.tag}>`;
  }
  function normalizeMathML(rawXml, options = {}) {
    if (!rawXml || !rawXml.includes("<math")) return "";
    const ast = parseXmlFragment(rawXml);
    if (!ast) return "";
    const normalized = normalizeAstNode(ast);
    normalized.attrs.xmlns = MATHML_NS;
    normalized.attrs.display = options.display || "inline";
    normalized.attrs.class = options.className ? `xkw-mathml ${options.className}` : "xkw-mathml";
    if (options.latex) normalized.attrs["data-latex"] = options.latex;
    if (options.hash) normalized.attrs["data-formula-hash"] = options.hash;
    return serializeAstNode(normalized);
  }

  // src/formula/mathml-to-omml.js
  var OMML_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math";
  function getNodeText(node) {
    if (!node) return "";
    if (node.type === "text") return node.text;
    return (node.children || []).map(getNodeText).join("");
  }
  function getElementChildren(node) {
    return (node.children || []).filter((child) => child.type === "element");
  }
  function buildRun(text, isNormal = false, isTextNode = false) {
    const normalizedText = String(text);
    if (!normalizedText) return "";
    const rPr = isNormal ? "<m:rPr><m:nor/></m:rPr>" : "";
    const wRPr = isTextNode ? '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="\u5B8B\u4F53" w:cs="Times New Roman"/></w:rPr>' : '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math" w:eastAsia="\u5B8B\u4F53"/></w:rPr>';
    return `<m:r>${rPr}${wRPr}<m:t xml:space="preserve">${escapeXmlText(normalizedText)}</m:t></m:r>`;
  }
  function convertNode(node) {
    if (!node) return "";
    if (node.type === "text") {
      const trimmed = node.text;
      return trimmed.trim() ? buildRun(trimmed, true) : "";
    }
    const tag = node.tag;
    const elems = getElementChildren(node);
    switch (tag) {
      case "math":
      case "mrow":
      case "mstyle":
      case "mpadded":
      case "mphantom":
        return (node.children || []).map(convertNode).join("");
      case "mi": {
        const text = getNodeText(node);
        const normal = node.attrs.mathvariant === "normal" || text.length > 1;
        return buildRun(text, normal);
      }
      case "mn":
      case "ms":
        return buildRun(getNodeText(node), true);
      case "mtext":
        return buildRun(getNodeText(node), true, true);
      case "mo":
        return buildRun(getNodeText(node), false);
      case "mspace":
        return buildRun(" ", true);
      case "mfrac": {
        const num = convertNode(elems[0]);
        const den = convertNode(elems[1]);
        return `<m:f><m:num>${num}</m:num><m:den>${den}</m:den></m:f>`;
      }
      case "msub": {
        const base = convertNode(elems[0]);
        const sub = convertNode(elems[1]);
        return `<m:sSub><m:e>${base}</m:e><m:sub>${sub}</m:sub></m:sSub>`;
      }
      case "msup": {
        const base = convertNode(elems[0]);
        const sup = convertNode(elems[1]);
        return `<m:sSup><m:e>${base}</m:e><m:sup>${sup}</m:sup></m:sSup>`;
      }
      case "msubsup": {
        const base = convertNode(elems[0]);
        const sub = convertNode(elems[1]);
        const sup = convertNode(elems[2]);
        return `<m:sSubSup><m:e>${base}</m:e><m:sub>${sub}</m:sub><m:sup>${sup}</m:sup></m:sSubSup>`;
      }
      case "msqrt": {
        const body = (node.children || []).map(convertNode).join("");
        return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${body}</m:e></m:rad>`;
      }
      case "mroot": {
        const base = convertNode(elems[0]);
        const degree = convertNode(elems[1]);
        return `<m:rad><m:deg>${degree}</m:deg><m:e>${base}</m:e></m:rad>`;
      }
      case "mfenced": {
        const open = Object.prototype.hasOwnProperty.call(node.attrs, "open") ? node.attrs.open : "(";
        const close = Object.prototype.hasOwnProperty.call(node.attrs, "close") ? node.attrs.close : ")";
        const sep = Object.prototype.hasOwnProperty.call(node.attrs, "separators") ? node.attrs.separators : ",";
        const dPrParts = [
          `<m:begChr m:val="${escapeHtmlAttr(open)}"/>`,
          `<m:endChr m:val="${escapeHtmlAttr(close)}"/>`
        ];
        if (sep && sep !== ",") {
          dPrParts.push(`<m:sepChr m:val="${escapeHtmlAttr(sep[0])}"/>`);
        }
        const entries = elems.map((el) => `<m:e>${convertNode(el)}</m:e>`).join("");
        return `<m:d><m:dPr>${dPrParts.join("")}</m:dPr>${entries || "<m:e/>"}</m:d>`;
      }
      case "mover": {
        const base = convertNode(elems[0]);
        const over = elems[1];
        const overText = getNodeText(over).trim();
        if (overText.length === 1 && /^[¯ˉ‾→⃗^ˆ˜~·˙¨]$/.test(overText)) {
          return `<m:acc><m:accPr><m:chr m:val="${escapeHtmlAttr(overText)}"/></m:accPr><m:e>${base}</m:e></m:acc>`;
        }
        return `<m:limUpp><m:e>${base}</m:e><m:lim>${convertNode(over)}</m:lim></m:limUpp>`;
      }
      case "munder": {
        const base = convertNode(elems[0]);
        const under = convertNode(elems[1]);
        return `<m:limLow><m:e>${base}</m:e><m:lim>${under}</m:lim></m:limLow>`;
      }
      case "munderover": {
        const base = convertNode(elems[0]);
        const under = convertNode(elems[1]);
        const over = convertNode(elems[2]);
        return `<m:limUpp><m:e><m:limLow><m:e>${base}</m:e><m:lim>${under}</m:lim></m:limLow></m:e><m:lim>${over}</m:lim></m:limUpp>`;
      }
      case "mtable": {
        const rows = elems.filter((el) => el.tag === "mtr").map((row) => {
          const cells = getElementChildren(row).map((cell) => `<m:e>${convertNode(cell)}</m:e>`).join("");
          return `<m:mr>${cells}</m:mr>`;
        }).join("");
        return `<m:m>${rows}</m:m>`;
      }
      default:
        return (node.children || []).map(convertNode).join("");
    }
  }
  function mathmlToOmml(rawMathml) {
    const ast = parseXmlFragment(rawMathml);
    if (!ast) return "";
    const body = convertNode(ast);
    if (!body) return "";
    return `<m:oMath xmlns:m="${OMML_NS}">${body}</m:oMath>`;
  }

  // src/formula/renderer.js
  var IMG_TAG_REGEX2 = /<img\b([^>]*)>/gi;
  function parseHtmlAttributes(attrText = "") {
    const attrs = {};
    const regex = /([A-Za-z_][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match;
    while ((match = regex.exec(attrText)) !== null) {
      const name = match[1].toLowerCase();
      const val = match[2] ?? match[3] ?? match[4] ?? "";
      attrs[name] = decodeHtmlEntities(val);
    }
    return attrs;
  }
  function resolveFormulaMeta(attrs, registry) {
    const rawSrc = attrs.src || "";
    const hash = extractFormulaHash(rawSrc);
    const fromReg = hash && registry ? registry.get(hash) : null;
    const rawMathmlB64 = (attrs.mathml || "").trim();
    let mathml = "";
    if (rawMathmlB64) {
      mathml = decodeMathMLBase64(rawMathmlB64);
    } else if (fromReg?.mathml) {
      mathml = fromReg.mathml;
    }
    const rawLatex = (attrs.latex || "").trim();
    const latex = rawLatex ? normalizeLatex(rawLatex) : fromReg?.latex || "";
    const isFormula = Boolean(hash || mathml || latex);
    return {
      isFormula,
      hash,
      svgUrl: hash ? buildFormulaSvgUrl(hash) : resolveImageUrl(rawSrc, true),
      pngUrl: hash ? buildFormulaPngUrl(hash) : resolveImageUrl(rawSrc, false),
      mathml,
      latex
    };
  }
  function stripMarkerPrefix(html = "", markers = ["\u3010\u9898\u6587\u3011", "\u3010\u7B54\u6848\u3011", "\u3010\u89E3\u6790\u3011"]) {
    let output = String(html || "");
    for (const marker of markers) {
      const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      output = output.replace(new RegExp(`^\\s*(?:<br\\s*\\/?>\\s*)*${escaped}\\s*(?:<br\\s*\\/?>\\s*)*`, "i"), "");
    }
    return output.trim();
  }
  function transformFormulaHtml(html, options = {}) {
    const { mode = "native", registry = /* @__PURE__ */ new Map() } = options;
    if (!html) return "";
    return sanitizeNbspHtml(html).replace(IMG_TAG_REGEX2, (fullMatch, attrText) => {
      const attrs = parseHtmlAttributes(attrText);
      const meta = resolveFormulaMeta(attrs, registry);
      if (!meta.isFormula) {
        const resolvedSrc = resolveImageUrl(attrs.src || "", false);
        const styleAttr = attrs.style ? ` style="${escapeHtmlAttr(attrs.style)}"` : "";
        const widthAttr2 = attrs.width ? ` width="${escapeHtmlAttr(attrs.width)}"` : "";
        const heightAttr2 = attrs.height ? ` height="${escapeHtmlAttr(attrs.height)}"` : "";
        const altAttr = attrs.alt ? ` alt="${escapeHtmlAttr(attrs.alt)}"` : ' alt=""';
        return `<img class="xkw-figure-img" src="${escapeHtmlAttr(resolvedSrc)}"${altAttr}${widthAttr2}${heightAttr2}${styleAttr} loading="eager">`;
      }
      if (mode === "latex" && meta.latex) {
        return `<code class="xkw-formula-latex" data-formula-hash="${escapeHtmlAttr(meta.hash)}" data-latex="${escapeHtmlAttr(meta.latex)}">$${escapeXmlText(meta.latex)}$</code>`;
      }
      if (mode === "native" && meta.mathml) {
        const mathTag = normalizeMathML(meta.mathml, {
          latex: meta.latex,
          hash: meta.hash
        });
        if (mathTag) {
          return `<span class="xkw-formula xkw-formula-mathml" data-formula-hash="${escapeHtmlAttr(meta.hash)}" data-latex="${escapeHtmlAttr(meta.latex)}" data-svg-url="${escapeHtmlAttr(meta.svgUrl)}">${mathTag}</span>`;
        }
      }
      const widthAttr = attrs.width ? ` width="${escapeHtmlAttr(attrs.width)}"` : "";
      const heightAttr = attrs.height ? ` height="${escapeHtmlAttr(attrs.height)}"` : "";
      const latexAttr = meta.latex ? ` data-latex="${escapeHtmlAttr(meta.latex)}"` : "";
      const hashAttr = meta.hash ? ` data-formula-hash="${escapeHtmlAttr(meta.hash)}"` : "";
      return `<img class="xkw-formula-svg" src="${escapeHtmlAttr(meta.svgUrl)}" data-formula-baseline="14"${hashAttr}${latexAttr}${widthAttr}${heightAttr} alt="${escapeHtmlAttr(meta.latex || "")}" style="vertical-align:middle;" loading="eager">`;
    });
  }
  function transformFormulaToMarkdown(html, options = {}) {
    const { registry = /* @__PURE__ */ new Map() } = options;
    if (!html) return "";
    const withFormulas = String(html).replace(IMG_TAG_REGEX2, (fullMatch, attrText) => {
      const attrs = parseHtmlAttributes(attrText);
      const meta = resolveFormulaMeta(attrs, registry);
      if (!meta.isFormula) {
        const resolvedSrc = resolveImageUrl(attrs.src || "", false);
        return `

![\u63D2\u56FE](${resolvedSrc})

`;
      }
      if (meta.latex) {
        return `$${meta.latex}$`;
      }
      return `![\u516C\u5F0F](${meta.svgUrl})`;
    });
    return decodeHtmlEntities(
      withFormulas.replace(/<\/tr>\s*<tr[^>]*>/gi, "\n").replace(/<\/td>\s*<td[^>]*>/gi, "    ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<p[^>]*>/gi, "").replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ").replace(/\n{3,}/g, "\n\n").trim()
    ).replace(/\u00a0/g, " ");
  }

  // src/exporter/docx.js
  var W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  var R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  var M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math";
  var WP_NS = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
  var A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
  var PIC_NS = "http://schemas.openxmlformats.org/drawingml/2006/picture";
  var EMU_PER_PX = 9525;
  var TWIPS_PER_MM = 56.692913;
  var VOID_HTML_TAGS = /* @__PURE__ */ new Set(["img", "br", "hr", "input", "meta", "link", "col"]);
  function parseMargins(pageMargins = "18,15,22,15") {
    const vals = String(pageMargins).split(",").map((v) => Number(v));
    if (vals.length === 4 && vals.every((v) => Number.isFinite(v) && v >= 8 && v <= 55)) {
      return vals;
    }
    return [18, 15, 22, 15];
  }
  function sanitizeFileName(name = "\u8BD5\u5377") {
    return String(name || "\u8BD5\u5377").replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "\u8BD5\u5377";
  }
  function pickWordFontNames(fontStack = "") {
    const lower = String(fontStack).toLowerCase();
    let eastAsia = "\u5B8B\u4F53";
    if (lower.includes("microsoft yahei") || lower.includes("pingfang")) eastAsia = "Microsoft YaHei";
    else if (lower.includes("simhei") || lower.includes("noto sans")) eastAsia = "SimHei";
    else if (lower.includes("kaiti")) eastAsia = "KaiTi";
    else if (lower.includes("fangsong")) eastAsia = "FangSong";
    const ascii = !fontStack || lower.includes("times new roman") || eastAsia === "\u5B8B\u4F53" ? "Times New Roman" : eastAsia;
    return { ascii, eastAsia };
  }
  function buildWordRFontsXml(fonts) {
    const ascii = escapeHtmlAttr(fonts.ascii);
    const eastAsia = escapeHtmlAttr(fonts.eastAsia);
    return `<w:rFonts w:ascii="${ascii}" w:hAnsi="${ascii}" w:eastAsia="${eastAsia}" w:cs="${ascii}"/>`;
  }
  function pxToHalfPoints(pxValue, fallbackPx = 16) {
    const px = parseFloat(pxValue) || fallbackPx;
    return Math.max(14, Math.round(px * 1.5));
  }
  function parseHtmlToAst(html = "") {
    const tokens = [];
    const regex = /<!--[\s\S]*?-->|<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+[^<>]*?)?\/?>|[^<]+/g;
    let match;
    while ((match = regex.exec(String(html))) !== null) {
      tokens.push(match[0]);
    }
    const root = { type: "root", children: [] };
    const stack = [root];
    for (const token of tokens) {
      if (token.startsWith("<!--")) continue;
      if (token.startsWith("</")) {
        const closeTag = token.slice(2, -1).trim().toLowerCase();
        for (let idx = stack.length - 1; idx >= 1; idx -= 1) {
          if (stack[idx].tag === closeTag) {
            stack.length = idx;
            break;
          }
        }
        continue;
      }
      if (token.startsWith("<")) {
        const selfClosing = token.endsWith("/>");
        const inner = token.slice(1, selfClosing ? -2 : -1).trim();
        const spaceIdx = inner.search(/\s/);
        const tag = (spaceIdx === -1 ? inner : inner.slice(0, spaceIdx)).toLowerCase();
        const attrStr = spaceIdx === -1 ? "" : inner.slice(spaceIdx + 1);
        const attrs = {};
        const attrRegex = /([A-Za-z_][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
        let attrMatch;
        while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
          const key = attrMatch[1].toLowerCase();
          const val = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";
          attrs[key] = decodeHtmlEntities(val);
        }
        const node = { type: "element", tag, attrs, children: [] };
        stack[stack.length - 1].children.push(node);
        if (!selfClosing && !VOID_HTML_TAGS.has(tag)) {
          stack.push(node);
        }
        continue;
      }
      const text = decodeHtmlEntities(token).replace(/\u00a0/g, " ");
      if (text) {
        stack[stack.length - 1].children.push({ type: "text", text });
      }
    }
    return root;
  }
  function resolveImgDescriptor(attrs, registry) {
    const rawSrc = attrs.src || "";
    const hash = extractFormulaHash(rawSrc);
    const reg = hash && registry ? registry.get(hash) : null;
    let mathml = "";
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
  function extractRequiredMediaItems(paper, settings = {}) {
    const mode = settings.mode || "q";
    const includeQ = mode !== "a";
    const includeA = mode === "qa" || mode === "a" || mode === "qe";
    const includeParse = settings.includeParse !== false;
    const registry = paper.formulaRegistry || /* @__PURE__ */ new Map();
    const items = [];
    const scanHtml = (html) => {
      if (!html) return;
      const ast = parseHtmlToAst(html);
      const walk = (node) => {
        if (node.type === "element" && node.tag === "img") {
          const desc = resolveImgDescriptor(node.attrs, registry);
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
    if (!text) return "";
    const rPrParts = [];
    if (fonts) rPrParts.push(buildWordRFontsXml(fonts));
    if (fmt.bold) rPrParts.push("<w:b/><w:bCs/>");
    if (fmt.italic) rPrParts.push("<w:i/><w:iCs/>");
    if (fmt.underline) rPrParts.push('<w:u w:val="single"/>');
    if (fmt.vertAlign) rPrParts.push(`<w:vertAlign w:val="${fmt.vertAlign}"/>`);
    if (fmt.halfPoints) rPrParts.push(`<w:sz w:val="${fmt.halfPoints}"/><w:szCs w:val="${fmt.halfPoints}"/>`);
    if (fmt.color) rPrParts.push(`<w:color w:val="${fmt.color}"/>`);
    const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join("")}</w:rPr>` : "";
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
    const baselineDropHalfPt = media.isFormula ? -Math.min(8, Math.max(2, Math.round((heightPx - bodySizePx * 0.65) * 0.35))) : 0;
    const rPr = baselineDropHalfPt < 0 ? `<w:rPr><w:position w:val="${baselineDropHalfPt}"/></w:rPr>` : "";
    return `<w:r>${rPr}<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docPrId}" name="Picture ${docPrId}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${escapeHtmlAttr(media.fileName)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${media.rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }
  function buildParagraphXml(inlinesXml, pOptions = {}) {
    const pPrParts = [];
    if (pOptions.align) pPrParts.push(`<w:jc w:val="${pOptions.align}"/>`);
    if (pOptions.spaceBefore !== void 0 || pOptions.spaceAfter !== void 0 || pOptions.lineTwips !== void 0) {
      const attrs = [];
      if (pOptions.spaceBefore !== void 0) attrs.push(`w:before="${Math.round(pOptions.spaceBefore)}"`);
      if (pOptions.spaceAfter !== void 0) attrs.push(`w:after="${Math.round(pOptions.spaceAfter)}"`);
      if (pOptions.lineTwips !== void 0) {
        attrs.push(`w:line="${Math.round(pOptions.lineTwips)}"`, 'w:lineRule="auto"');
      }
      pPrParts.push(`<w:spacing ${attrs.join(" ")}/>`);
    }
    if (pOptions.indentLeft || pOptions.hanging) {
      const indAttrs = [];
      if (pOptions.indentLeft) indAttrs.push(`w:left="${Math.round(pOptions.indentLeft)}"`);
      if (pOptions.hanging) indAttrs.push(`w:hanging="${Math.round(pOptions.hanging)}"`);
      pPrParts.push(`<w:ind ${indAttrs.join(" ")}/>`);
    }
    if (pOptions.keepNext) pPrParts.push("<w:keepNext/>");
    if (pOptions.pageBreakBefore) pPrParts.push("<w:pageBreakBefore/>");
    const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join("")}</w:pPr>` : "";
    return `<w:p>${pPr}${inlinesXml}</w:p>`;
  }
  function convertTableNodeToXml(tableNode, ctx) {
    const isOptionsTable = (tableNode.attrs?.name || "").toLowerCase() === "optionstable";
    const rows = [];
    const collectRows = (node) => {
      for (const child of node.children || []) {
        if (child.type !== "element") continue;
        if (child.tag === "tr") rows.push(child);
        else if (child.tag === "tbody" || child.tag === "thead" || child.tag === "tfoot") collectRows(child);
      }
    };
    collectRows(tableNode);
    if (!rows.length) return "";
    const maxCols = Math.max(
      1,
      ...rows.map((r) => (r.children || []).filter((c) => c.type === "element" && (c.tag === "td" || c.tag === "th")).length)
    );
    const colWidthTwips = Math.floor(ctx.contentWidthTwips / maxCols);
    const borders = isOptionsTable ? '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>' : '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="666666"/><w:left w:val="single" w:sz="4" w:color="666666"/><w:bottom w:val="single" w:sz="4" w:color="666666"/><w:right w:val="single" w:sz="4" w:color="666666"/><w:insideH w:val="single" w:sz="4" w:color="666666"/><w:insideV w:val="single" w:sz="4" w:color="666666"/></w:tblBorders>';
    const gridCols = Array.from({ length: maxCols }, () => `<w:gridCol w:w="${colWidthTwips}"/>`).join("");
    const rowsXml = rows.map((row) => {
      const cells = (row.children || []).filter((c) => c.type === "element" && (c.tag === "td" || c.tag === "th"));
      const cellsXml = cells.map((cell) => {
        const cellBlocks = convertChildrenToBlocks(cell.children, ctx, {
          spaceAfter: 40,
          lineTwips: ctx.lineTwips
        });
        const content = cellBlocks.length ? cellBlocks.join("") : "<w:p/>";
        return `<w:tc><w:tcPr><w:tcW w:w="${colWidthTwips}" w:type="dxa"/></w:tcPr>${content}</w:tc>`;
      }).join("");
      return `<w:tr>${cellsXml}</w:tr>`;
    }).join("");
    return `<w:tbl><w:tblPr><w:tblW w:w="${ctx.contentWidthTwips}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${borders}</w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>${rowsXml}</w:tbl>`;
  }
  function convertChildrenToBlocks(children, ctx, basePOptions = {}, prefixXml = "") {
    const blocks = [];
    let currentRuns = prefixXml ? [prefixXml] : [];
    let isFirstParagraph = true;
    const flushRuns = () => {
      if (!currentRuns.length) return;
      const pOpts = isFirstParagraph ? basePOptions : { ...basePOptions, pageBreakBefore: false, hanging: 0 };
      blocks.push(buildParagraphXml(currentRuns.join(""), pOpts));
      currentRuns = [];
      isFirstParagraph = false;
    };
    const walkInline = (node, fmt = {}) => {
      if (!node) return;
      if (node.type === "text") {
        const cleaned = node.text.replace(/\r?\n/g, "");
        if (cleaned) currentRuns.push(buildRunXml(cleaned, fmt, ctx.fonts));
        return;
      }
      if (node.type !== "element") return;
      const tag = node.tag;
      if (tag === "table") {
        flushRuns();
        const tblXml = convertTableNodeToXml(node, ctx);
        if (tblXml) blocks.push(tblXml);
        return;
      }
      if (tag === "p" || tag === "div") {
        const hasExistingRuns = currentRuns.length > 0 && !(isFirstParagraph && prefixXml && currentRuns.length === 1);
        if (hasExistingRuns) flushRuns();
        for (const child of node.children || []) walkInline(child, fmt);
        flushRuns();
        return;
      }
      if (tag === "br") {
        flushRuns();
        return;
      }
      if (tag === "img") {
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
      if (tag === "b" || tag === "strong") nextFmt.bold = true;
      if (tag === "i" || tag === "em") nextFmt.italic = true;
      if (tag === "u") nextFmt.underline = true;
      if (tag === "sup") nextFmt.vertAlign = "superscript";
      if (tag === "sub") nextFmt.vertAlign = "subscript";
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
    const boldXml = pageBold ? "<w:b/><w:bCs/>" : "";
    const rPr = `<w:rPr>${buildWordRFontsXml(fonts)}${boldXml}<w:sz w:val="${halfPt}"/><w:szCs w:val="${halfPt}"/></w:rPr>`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="${W_NS}">
  <w:p>
    <w:pPr><w:jc w:val="center"/></w:pPr>
    <w:r>${rPr}<w:t xml:space="preserve">\u7B2C </w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>
    <w:r>${rPr}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>
    <w:r>${rPr}<w:t>1</w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>
    <w:r>${rPr}<w:t xml:space="preserve"> \u9875 / \u5171 </w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>
    <w:r>${rPr}<w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>
    <w:r>${rPr}<w:t>1</w:t></w:r>
    <w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>
    <w:r>${rPr}<w:t xml:space="preserve"> \u9875</w:t></w:r>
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
    const extDefaults = /* @__PURE__ */ new Map([
      ["rels", "application/vnd.openxmlformats-package.relationships+xml"],
      ["xml", "application/xml"]
    ]);
    for (const media of mediaMap.values()) {
      if (!extDefaults.has(media.ext)) {
        extDefaults.set(media.ext, media.mimeType);
      }
    }
    const defaultsXml = Array.from(extDefaults.entries()).map(([ext, mime]) => `  <Default Extension="${ext}" ContentType="${mime}"/>`).join("\n");
    const footerOverride = hasFooter ? '\n  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : "";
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
      '  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
    ];
    if (hasFooter) {
      rels.push(
        '  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'
      );
    }
    for (const media of mediaMap.values()) {
      rels.push(
        `  <Relationship Id="${media.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${media.target}"/>`
      );
    }
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${rels.join("\n")}
</Relationships>`;
  }
  function buildDocxBytes(paper, settings = {}, mediaMap = /* @__PURE__ */ new Map()) {
    const mode = settings.mode || "q";
    const includeQ = mode !== "a";
    const includeInlineA = mode === "qa" || mode === "a";
    const answersAtEnd = mode === "qe";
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
    const align = settings.contentAlign === "justify" ? "both" : "left";
    let drawingSeq = 1;
    const docFonts = pickWordFontNames(settings.font);
    const ctx = {
      registry: paper.formulaRegistry || /* @__PURE__ */ new Map(),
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
      }
    };
    const bodyBlocks = [];
    const title = settings.title !== void 0 && settings.title !== "" ? settings.title : paper.title || "\u8BD5\u5377";
    if (title) {
      bodyBlocks.push(
        buildParagraphXml(buildRunXml(title, { bold: true, halfPoints: titleHalfPt }, docFonts), {
          align: "center",
          spaceBefore: 0,
          spaceAfter: 240,
          lineTwips: 320
        })
      );
    }
    const appendAnswerAndParse = (targetList, question, extraPOpts = {}) => {
      const answerClean = stripMarkerPrefix(question.answerHtml, ["\u3010\u7B54\u6848\u3011"]);
      if (answerClean) {
        const ansAst = parseHtmlToAst(answerClean);
        const blocks = convertChildrenToBlocks(
          ansAst.children,
          ctx,
          { align, lineTwips, spaceAfter: 80, ...extraPOpts },
          buildRunXml("\u3010\u7B54\u6848\u3011", { bold: true }, docFonts)
        );
        targetList.push(...blocks);
      }
      if (includeParse) {
        const parseClean = stripMarkerPrefix(question.parseHtml, ["\u3010\u89E3\u6790\u3011", "\u3010\u8BE6\u89E3\u3011"]);
        if (parseClean) {
          const parseAst = parseHtmlToAst(parseClean);
          const blocks = convertChildrenToBlocks(
            parseAst.children,
            ctx,
            { align, lineTwips, spaceAfter: qSpaceAfterTwips },
            buildRunXml("\u3010\u89E3\u6790\u3011", { bold: true }, docFonts)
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
            keepNext: true
          })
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
          const bodyClean = stripMarkerPrefix(question.bodyHtml, ["\u3010\u9898\u6587\u3011"]);
          const bodyAst = parseHtmlToAst(bodyClean);
          const qBlocks = convertChildrenToBlocks(
            bodyAst.children,
            ctx,
            { align, lineTwips, spaceAfter: includeInlineA ? 80 : qSpaceAfterTwips },
            buildRunXml(`${question.index}. `, { bold: true }, docFonts)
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
              bodyBlocks.push(buildParagraphXml("", { lineTwips: Math.round(lineTwips * 1.15), spaceAfter: 60 }));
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
            buildParagraphXml(buildRunXml(`\u7B2C ${question.index} \u9898`, { bold: true }, docFonts), {
              spaceBefore: 120,
              spaceAfter: 60,
              keepNext: true
            })
          );
          appendAnswerAndParse(bodyBlocks, question);
        }
        if (answersAtEnd && (question.answerHtml || question.parseHtml)) {
          if (aEdit?.breakBefore) {
            endAnswersBlocks.push(buildParagraphXml('<w:r><w:br w:type="page"/></w:r>', { spaceAfter: 0 }));
          }
          endAnswersBlocks.push(
            buildParagraphXml(buildRunXml(`\u7B2C ${question.index} \u9898\u89E3\u6790`, { bold: true }, docFonts), {
              spaceBefore: 120,
              spaceAfter: 60,
              keepNext: true
            })
          );
          appendAnswerAndParse(endAnswersBlocks, question);
        }
      }
    }
    if (answersAtEnd && endAnswersBlocks.length) {
      bodyBlocks.push(buildParagraphXml('<w:r><w:br w:type="page"/></w:r>', { spaceAfter: 0 }));
      bodyBlocks.push(
        buildParagraphXml(buildRunXml("\u53C2\u8003\u7B54\u6848\u4E0E\u89E3\u6790", { bold: true, halfPoints: sectionHalfPt }, docFonts), {
          align: "center",
          spaceBefore: 120,
          spaceAfter: 180,
          keepNext: true
        })
      );
      bodyBlocks.push(...endAnswersBlocks);
    }
    const footerRefXml = showPageNumber ? '<w:footerReference w:type="default" r:id="rId2"/>' : "";
    const sectPrXml = `<w:sectPr>${footerRefXml}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${Math.round(mTop * TWIPS_PER_MM)}" w:right="${Math.round(mRight * TWIPS_PER_MM)}" w:bottom="${Math.round(mBottom * TWIPS_PER_MM)}" w:left="${Math.round(mLeft * TWIPS_PER_MM)}" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr>`;
    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}" xmlns:m="${M_NS}" xmlns:wp="${WP_NS}" xmlns:a="${A_NS}" xmlns:pic="${PIC_NS}">
  <w:body>
    ${bodyBlocks.join("\n    ")}
    ${sectPrXml}
  </w:body>
</w:document>`;
    const zipEntries = [
      { name: "[Content_Types].xml", data: buildContentTypesXml(mediaMap, showPageNumber) },
      { name: "_rels/.rels", data: buildRootRelsXml() },
      { name: "word/_rels/document.xml.rels", data: buildDocumentRelsXml(mediaMap, showPageNumber) },
      { name: "word/styles.xml", data: buildStylesXml(settings) },
      { name: "word/document.xml", data: documentXml }
    ];
    if (showPageNumber) {
      zipEntries.push({
        name: "word/footer1.xml",
        data: buildFooterXml(settings.pageFont || settings.font, settings.pageSize || "12px", settings.pageBold !== false)
      });
    }
    for (const media of mediaMap.values()) {
      zipEntries.push({ name: media.zipPath, data: media.bytes });
    }
    return createZipBytes(zipEntries);
  }
  async function generateDocxBlob(paper, settings = {}, options = {}) {
    const requiredItems = extractRequiredMediaItems(paper, settings);
    const mediaMap = await collectMediaAssets(requiredItems, {
      fetcher: options.fetcher,
      concurrency: options.concurrency || 6,
      onProgress: options.onProgress
    });
    const bytes = buildDocxBytes(paper, settings, mediaMap);
    return {
      blob: new Blob([bytes], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      }),
      bytes,
      stats: {
        embeddedMedia: mediaMap.size,
        requestedMedia: requiredItems.length,
        sizeBytes: bytes.length
      }
    };
  }
  async function downloadDocxDocument(paper, settings = {}, options = {}) {
    const { blob, stats } = await generateDocxBlob(paper, settings, options);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${sanitizeFileName(settings.title || paper.title)}.docx`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5e3);
    return stats;
  }

  // src/exporter/word.js
  function renderAnswerBlock(question, transformFn, registry, includeParse) {
    const parts = [];
    const answerClean = stripMarkerPrefix(question.answerHtml, ["\u3010\u7B54\u6848\u3011"]);
    if (answerClean) {
      parts.push(`<div class="xkw-word-answer"><strong>\u3010\u7B54\u6848\u3011</strong>${transformFn(answerClean, { mode: "native", registry })}</div>`);
    }
    if (includeParse) {
      const parseClean = stripMarkerPrefix(question.parseHtml, ["\u3010\u89E3\u6790\u3011"]);
      if (parseClean) {
        parts.push(`<div class="xkw-word-parse"><strong>\u3010\u89E3\u6790\u3011</strong>${transformFn(parseClean, { mode: "native", registry })}</div>`);
      }
    }
    return parts.join("\n");
  }
  function buildBodyFragments(paper, settings, transformFn) {
    const mode = settings.mode || "q";
    const includeQ = mode !== "a";
    const includeInlineA = mode === "qa" || mode === "a";
    const answersAtEnd = mode === "qe";
    const includeParse = settings.includeParse !== false;
    const registry = paper.formulaRegistry || /* @__PURE__ */ new Map();
    const title = settings.title || paper.title || "\u8BD5\u5377";
    const chunks = [];
    if (title) {
      chunks.push(`<h1 class="xkw-word-title">${escapeXmlText(title)}</h1>`);
    }
    const endAnswers = [];
    for (const section of paper.sections || []) {
      if (includeQ) {
        chunks.push(`<h2 class="xkw-word-section">${escapeXmlText(section.title)}</h2>`);
      }
      for (const question of section.questions || []) {
        const bodyClean = stripMarkerPrefix(question.bodyHtml, ["\u3010\u9898\u6587\u3011"]);
        const answerHtml = renderAnswerBlock(question, transformFn, registry, includeParse);
        if (includeQ) {
          const front = question.frontExplain ? `<div class="xkw-word-explain">${transformFn(question.frontExplain, { mode: "native", registry })}</div>` : "";
          const stem = transformFn(bodyClean, { mode: "native", registry });
          const after = question.afterExplain ? `<div class="xkw-word-explain">${transformFn(question.afterExplain, { mode: "native", registry })}</div>` : "";
          const inlineAns = includeInlineA ? answerHtml : "";
          chunks.push(
            `<div class="xkw-word-question">${front}<p class="xkw-word-stem"><strong>${question.index}.</strong> ${stem}</p>${after}${inlineAns}</div>`
          );
        } else if (includeInlineA && answerHtml) {
          chunks.push(
            `<div class="xkw-word-question"><p class="xkw-word-ans-head"><strong>\u7B2C ${question.index} \u9898</strong></p>${answerHtml}</div>`
          );
        }
        if (answersAtEnd && answerHtml) {
          endAnswers.push(
            `<div class="xkw-word-question"><p class="xkw-word-ans-head"><strong>\u7B2C ${question.index} \u9898\u89E3\u6790</strong></p>${answerHtml}</div>`
          );
        }
      }
    }
    if (answersAtEnd && endAnswers.length > 0) {
      chunks.push('<br clear="all" style="page-break-before:always;" />');
      chunks.push('<h2 class="xkw-word-section">\u53C2\u8003\u7B54\u6848\u4E0E\u89E3\u6790</h2>');
      chunks.push(...endAnswers);
    }
    return chunks.join("\n");
  }
  function buildWordClipboardHtml(paper, settings = {}) {
    const font = settings.font || '"Times New Roman", "\u5B8B\u4F53", SimSun, "Songti SC", serif';
    const size = settings.size || "16px";
    const lineHeight = settings.lineHeight || "1.5";
    const bodyHtml = buildBodyFragments(paper, settings, transformFormulaHtml);
    return `<div style="font-family:${font};font-size:${size};line-height:${lineHeight};color:#000;">${bodyHtml}</div>`;
  }
  async function copyWordRichText(paper, settings = {}) {
    const html = buildWordClipboardHtml(paper, settings);
    const temp = document.createElement("div");
    temp.innerHTML = html;
    const plain = temp.textContent || "";
    if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      const item = new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([plain], { type: "text/plain" })
      });
      await navigator.clipboard.write([item]);
      return true;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(plain);
      return true;
    }
    return false;
  }

  // src/exporter/markdown.js
  function sanitizeFileName2(name = "\u8BD5\u5377") {
    return String(name || "\u8BD5\u5377").replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "\u8BD5\u5377";
  }
  function buildMarkdownDocument(paper, settings = {}) {
    const mode = settings.mode || "q";
    const includeQ = mode !== "a";
    const includeInlineA = mode === "qa" || mode === "a";
    const answersAtEnd = mode === "qe";
    const includeParse = settings.includeParse !== false;
    const registry = paper.formulaRegistry || /* @__PURE__ */ new Map();
    const title = settings.title || paper.title || "\u8BD5\u5377";
    const lines = [`# ${title}`, ""];
    const metaParts = [paper.grade, paper.area, paper.paperType, paper.year && `${paper.year}\u5E74`].filter(Boolean);
    if (metaParts.length) {
      lines.push(`> ${metaParts.join(" \xB7 ")} \xB7 \u5171 ${paper.questionCount} \u9898`, "");
    }
    const endAnswers = [];
    for (const section of paper.sections || []) {
      if (includeQ) {
        lines.push(`## ${section.title}`, "");
      }
      for (const question of section.questions || []) {
        const bodyText = transformFormulaToMarkdown(stripMarkerPrefix(question.bodyHtml, ["\u3010\u9898\u6587\u3011"]), { registry });
        const answerText = transformFormulaToMarkdown(stripMarkerPrefix(question.answerHtml, ["\u3010\u7B54\u6848\u3011"]), { registry });
        const parseText = includeParse ? transformFormulaToMarkdown(stripMarkerPrefix(question.parseHtml, ["\u3010\u89E3\u6790\u3011"]), { registry }) : "";
        if (includeQ) {
          lines.push(`**${question.index}.** ${bodyText}`, "");
          if (includeInlineA) {
            if (answerText) lines.push(`> **\u7B54\u6848**\uFF1A${answerText}`, "");
            if (parseText) lines.push(`> **\u89E3\u6790**\uFF1A
>
> ${parseText.replace(/\n/g, "\n> ")}`, "");
          }
        } else if (includeInlineA) {
          lines.push(`### \u7B2C ${question.index} \u9898`, "");
          if (answerText) lines.push(`**\u7B54\u6848**\uFF1A${answerText}`, "");
          if (parseText) lines.push(`**\u89E3\u6790**\uFF1A

${parseText}`, "");
        }
        if (answersAtEnd && (answerText || parseText)) {
          const block = [`### \u7B2C ${question.index} \u9898\u89E3\u6790`, ""];
          if (answerText) block.push(`**\u7B54\u6848**\uFF1A${answerText}`, "");
          if (parseText) block.push(`**\u89E3\u6790**\uFF1A

${parseText}`, "");
          endAnswers.push(block.join("\n"));
        }
      }
    }
    if (answersAtEnd && endAnswers.length) {
      lines.push("---", "", "## \u53C2\u8003\u7B54\u6848\u4E0E\u89E3\u6790", "", ...endAnswers);
    }
    return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  function downloadMarkdownDocument(paper, settings = {}) {
    const content = buildMarkdownDocument(paper, settings);
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${sanitizeFileName2(settings.title || paper.title)}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5e3);
  }
  async function copyMarkdownText(paper, settings = {}) {
    const content = buildMarkdownDocument(paper, settings);
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content);
      return true;
    }
    return false;
  }

  // src/ui/toast.js
  var TOAST_STYLE_ID = "xkw-toast-style";
  var TOAST_ID = "xkw-toast-banner";
  var TOAST_CSS = `
  #${TOAST_ID} {
    position: fixed !important;
    top: calc(68px + env(safe-area-inset-top, 0px)) !important;
    left: 50% !important;
    transform: translateX(-50%) !important;
    z-index: 2147483640 !important;
    max-width: min(420px, calc(100vw - 28px)) !important;
    background: rgba(15, 23, 42, 0.92) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    color: #f8fafc !important;
    border: 1px solid rgba(255, 255, 255, 0.12) !important;
    padding: 9px 16px !important;
    border-radius: 14px !important;
    font-size: 12.5px !important;
    font-weight: 500 !important;
    line-height: 1.45 !important;
    text-align: center !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.28) !important;
    pointer-events: none !important;
    transition: opacity 0.2s ease !important;
  }
`;
  var hideTimer = null;
  function showToast(message, durationMs = 2600) {
    injectStyle(TOAST_CSS, TOAST_STYLE_ID);
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = TOAST_ID;
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = "1";
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (toast) toast.style.opacity = "0";
      setTimeout(() => toast?.remove(), 220);
    }, durationMs);
  }
  function hideToast() {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    const toast = document.getElementById(TOAST_ID);
    if (toast) {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 180);
    }
  }

  // src/preview/document-builder.js
  function wrapBreakLines(html = "") {
    if (!/<br\s*\/?>/i.test(html)) return html;
    const segments = String(html).split(/<br\s*\/?>/i).map((seg) => seg.trim()).filter(Boolean);
    if (segments.length <= 1) return html;
    return segments.map((seg) => `<div class="xkw-line">${seg}</div>`).join("");
  }
  function buildAnswerHtml(question, options) {
    const { formulaMode, registry, includeParse } = options;
    const parts = [];
    const answerClean = stripMarkerPrefix(question.answerHtml, ["\u3010\u7B54\u6848\u3011"]);
    if (answerClean) {
      const rendered = wrapBreakLines(transformFormulaHtml(answerClean, { mode: formulaMode, registry }));
      parts.push(`<div class="xkw-answer-row"><span class="xkw-tag-label">\u3010\u7B54\u6848\u3011</span><div class="xkw-answer-content">${rendered}</div></div>`);
    }
    if (includeParse) {
      const parseClean = stripMarkerPrefix(question.parseHtml, ["\u3010\u89E3\u6790\u3011", "\u3010\u8BE6\u89E3\u3011"]);
      if (parseClean) {
        const rendered = wrapBreakLines(transformFormulaHtml(parseClean, { mode: formulaMode, registry }));
        parts.push(`<div class="xkw-parse-row"><span class="xkw-tag-label">\u3010\u89E3\u6790\u3011</span><div class="xkw-parse-content">${rendered}</div></div>`);
      }
    }
    if (!parts.length) return "";
    return `<div class="xkw-answer-block">${parts.join("")}</div>`;
  }
  function buildPreviewContentHtml(paper, settings = {}) {
    const mode = settings.mode || "q";
    const formulaMode = settings.formulaMode || "native";
    const includeQ = mode !== "a";
    const includeInlineA = mode === "qa" || mode === "a";
    const answersAtEnd = mode === "qe";
    const includeParse = settings.includeParse !== false;
    const title = settings.title !== void 0 && settings.title !== "" ? settings.title : paper.title || "\u8BD5\u5377";
    const registry = paper.formulaRegistry || /* @__PURE__ */ new Map();
    const chunks = [];
    chunks.push(
      `<div class="xkw-print-title" data-document-title="true"${title ? "" : ' style="display:none;"'}>${escapeXmlText(title)}</div>`
    );
    const endAnswers = [];
    for (const section of paper.sections || []) {
      if (includeQ) {
        chunks.push(`<div class="xkw-section-title">${escapeXmlText(section.title)}</div>`);
      }
      for (const question of section.questions || []) {
        const answerHtml = buildAnswerHtml(question, { formulaMode, registry, includeParse });
        if (includeQ) {
          const bodyClean = stripMarkerPrefix(question.bodyHtml, ["\u3010\u9898\u6587\u3011"]);
          const bodyRendered = transformFormulaHtml(bodyClean, { mode: formulaMode, registry });
          const frontHtml = question.frontExplain ? `<div class="xkw-explain">${transformFormulaHtml(question.frontExplain, { mode: formulaMode, registry })}</div>` : "";
          const afterHtml = question.afterExplain ? `<div class="xkw-explain">${transformFormulaHtml(question.afterExplain, { mode: formulaMode, registry })}</div>` : "";
          const inlineAns = includeInlineA ? answerHtml : "";
          chunks.push(
            `<div class="q-wrapper" data-block-id="question-${question.index}" data-block-label="${escapeHtmlAttr(`\u7B2C ${question.index} \u9898`)}" tabindex="0" aria-label="${escapeHtmlAttr(`\u7B2C ${question.index} \u9898`)}"><div class="xkw-question">${frontHtml}<div class="xkw-question-layout"><span class="xkw-question-number">${question.index}.</span><div class="xkw-question-body">${bodyRendered}${afterHtml}${inlineAns}</div></div></div></div>`
          );
        } else if (includeInlineA && answerHtml) {
          chunks.push(
            `<div class="q-wrapper" data-block-id="answer-${question.index}" data-block-label="${escapeHtmlAttr(`\u7B2C ${question.index} \u9898\u89E3\u6790`)}" tabindex="0" aria-label="${escapeHtmlAttr(`\u7B2C ${question.index} \u9898\u89E3\u6790`)}"><div class="xkw-answer-item"><div class="xkw-answer-title">\u7B2C ${question.index} \u9898\u89E3\u6790</div>${answerHtml}</div></div>`
          );
        }
        if (answersAtEnd && answerHtml) {
          endAnswers.push(
            `<div class="q-wrapper" data-block-id="answer-${question.index}" data-block-label="${escapeHtmlAttr(`\u7B2C ${question.index} \u9898\u89E3\u6790`)}" tabindex="0" aria-label="${escapeHtmlAttr(`\u7B2C ${question.index} \u9898\u89E3\u6790`)}"><div class="xkw-answer-item"><div class="xkw-answer-title">\u7B2C ${question.index} \u9898\u89E3\u6790</div>${answerHtml}</div></div>`
          );
        }
      }
    }
    if (answersAtEnd && endAnswers.length) {
      chunks.push(`<div class="xkw-section-title" data-answers-section="true">\u53C2\u8003\u7B54\u6848\u4E0E\u89E3\u6790</div>`);
      chunks.push(...endAnswers);
    }
    return chunks.join("\n");
  }

  // src/preview/styles.js
  function buildPreviewStyles(initialSettings) {
    const margins = String(initialSettings.pageMargins || "18,15,22,15").split(",").map((val) => Number(val));
    const [mTop, mRight, mBottom, mLeft] = margins.length === 4 && margins.every((val) => Number.isFinite(val)) ? margins : [18, 15, 22, 15];
    return `
    :root {
      --doc-font: ${initialSettings.font};
      --doc-size: ${initialSettings.size};
      --doc-line-height: ${initialSettings.lineHeight};
      --title-size: ${initialSettings.titleSize};
      --margin-top: ${mTop}mm;
      --margin-right: ${mRight}mm;
      --margin-bottom: ${mBottom}mm;
      --margin-left: ${mLeft}mm;
      --question-spacing: ${Number(initialSettings.questionSpacing) || 10}px;
      --paragraph-spacing: ${Number(initialSettings.paragraphSpacing) || 8}px;
      --number-gap: ${Number(initialSettings.numberGap) || 0.55}em;
      --content-align: ${initialSettings.contentAlign === "justify" ? "justify" : "left"};
      --answer-row-height: ${Number(initialSettings.answerRowHeight) || 1.8}em;
      --page-gap: ${Number(initialSettings.pageGap) || 20}px;
      --page-font: ${initialSettings.pageFont || initialSettings.font};
      --page-size: ${initialSettings.pageSize || "12px"};
      --page-weight: ${initialSettings.pageBold ? "700" : "400"};
      --editor-width: ${Number(initialSettings.editorPanelWidth) || 340}px;
      --toolbar-h: 52px;
    }

    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #1f242d;
      color: #1f2937;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      -webkit-tap-highlight-color: transparent;
    }

    /* Top Toolbar */
    .preview-toolbar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: var(--toolbar-h);
      background: rgba(15, 23, 42, 0.96);
      backdrop-filter: blur(16px) saturate(160%);
      -webkit-backdrop-filter: blur(16px) saturate(160%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      color: #f8fafc;
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 12px;
      padding: 0 16px;
      z-index: 1000;
      box-shadow: 0 4px 18px rgba(2, 6, 23, 0.32), inset 0 -1px 0 rgba(255, 255, 255, 0.06);
    }
    .toolbar-group {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .toolbar-group-left { justify-self: start; }
    .toolbar-group-zoom { justify-self: center; }
    .toolbar-group-right { justify-self: end; }
    .toolbar-segment {
      display: inline-flex;
      align-items: center;
      height: 34px;
      padding: 2px;
      gap: 2px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      border-radius: 10px;
    }
    .tb-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 34px;
      padding: 0 11px;
      margin: 0;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.07);
      color: #e2e8f0;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.12s ease, filter 0.15s ease;
    }
    .tb-btn:active { transform: scale(0.96); }
    .tb-btn svg { width: 14px; height: 14px; flex-shrink: 0; display: block; }
    .toolbar-segment .tb-btn {
      height: 28px;
      padding: 0 10px;
      border: none;
      border-radius: 7px;
      background: transparent;
    }
    .toolbar-segment .tb-btn[data-zoom="out"],
    .toolbar-segment .tb-btn[data-zoom="in"] {
      width: 28px;
      padding: 0;
      font-size: 15px;
    }
    .toolbar-segment .tb-btn[data-zoom="auto"] {
      min-width: 78px;
    }
    .tb-btn:hover { background: rgba(255, 255, 255, 0.14); color: #ffffff; }
    .tb-btn.active {
      background: #2563eb;
      color: #ffffff;
      border-color: rgba(147, 197, 253, 0.35);
      box-shadow: 0 2px 8px rgba(37, 99, 235, 0.35);
    }
    #editor-toggle.active {
      background: rgba(59, 130, 246, 0.22);
      color: #bfdbfe;
      border-color: rgba(96, 165, 250, 0.5);
      box-shadow: none;
    }
    #editor-toggle.active:hover {
      background: rgba(59, 130, 246, 0.3);
      color: #ffffff;
    }
    .tb-btn-primary {
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      border-color: rgba(147, 197, 253, 0.3);
      color: #ffffff;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
    }
    .tb-btn-primary:hover { filter: brightness(1.08); }
    .tb-btn-accent {
      background: linear-gradient(135deg, #059669 0%, #0d9488 100%);
      border-color: rgba(110, 231, 183, 0.3);
      color: #ffffff;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
    }
    .tb-btn-accent:hover { filter: brightness(1.08); }
    .tb-btn-close {
      width: 34px;
      padding: 0;
      font-size: 17px;
    }
    .tb-btn-close:hover { background: #dc2626; border-color: #dc2626; color: #ffffff; }
    .preview-page-count {
      height: 34px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 600;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      color: #cbd5e1;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 0 11px;
      border-radius: 9px;
      white-space: nowrap;
    }

    /* Hidden staging area for source blocks */
    #source-content {
      position: fixed;
      left: -99999px;
      top: 0;
      visibility: hidden;
      pointer-events: none;
      width: calc(210mm - var(--margin-left) - var(--margin-right));
    }

    /* Workspace */
    .preview-workspace {
      position: fixed;
      top: var(--toolbar-h);
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      overflow: hidden;
    }
    .page-viewport {
      flex: 1;
      min-width: 0;
      height: 100%;
      overflow: auto;
      padding: 22px 18px 72px;
      outline: none;
      -webkit-overflow-scrolling: touch;
    }
    .paper-container {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: flex-start;
      gap: var(--page-gap);
      margin: 0 auto;
    }
    .paper-container.layout-single {
      flex-direction: column;
      align-items: center;
      flex-wrap: nowrap;
    }
    .paper-shell {
      position: relative;
      flex-shrink: 0;
    }
    .paper {
      width: 210mm;
      height: 297mm;
      background: #ffffff;
      border-radius: 2px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.38), 0 2px 6px rgba(0, 0, 0, 0.2);
      position: relative;
      transform-origin: top left;
      overflow: hidden;
    }
    .paper-content {
      position: absolute;
      top: var(--margin-top);
      right: var(--margin-right);
      bottom: var(--margin-bottom);
      left: var(--margin-left);
      overflow: hidden;
      font-family: var(--doc-font);
      font-size: var(--doc-size);
      line-height: var(--doc-line-height);
      color: #000000;
      text-align: var(--content-align);
      word-break: break-word;
    }
    .paper-footer {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 7mm;
      text-align: center;
      font-family: var(--page-font);
      font-size: var(--page-size);
      font-weight: var(--page-weight);
      color: #222222;
      pointer-events: none;
    }
    body.hide-page-numbers .paper-footer { display: none; }

    /* Printable Paper Typography */
    .xkw-print-title {
      text-align: center;
      font-family: var(--doc-font);
      font-size: var(--title-size);
      font-weight: 700;
      line-height: 1.35;
      margin: 0 0 14px;
      color: #000000;
    }
    .xkw-section-title {
      font-family: var(--doc-font);
      font-size: 1.04em;
      font-weight: 700;
      margin: 12px 0 8px;
      color: #000000;
    }
    .q-wrapper {
      position: relative;
      margin: 0 0 var(--question-spacing);
      border-radius: 4px;
      outline: 2px solid transparent;
      outline-offset: 2px;
      transition: outline-color 0.14s ease, background-color 0.14s ease;
    }
    .q-wrapper:hover { outline-color: rgba(37, 99, 235, 0.35); }
    .q-wrapper.active-block {
      outline-color: #2563eb;
      background-color: rgba(37, 99, 235, 0.03);
    }
    .xkw-question-layout {
      display: flex;
      align-items: flex-start;
      gap: var(--number-gap);
    }
    .xkw-question-number {
      flex-shrink: 0;
      font-weight: 600;
    }
    .xkw-question-body {
      flex: 1;
      min-width: 0;
    }
    .xkw-question-body p,
    .xkw-answer-block p {
      margin: 0 0 var(--paragraph-spacing);
    }
    .xkw-question-body p:last-child,
    .xkw-answer-block p:last-child {
      margin-bottom: 0;
    }
    .xkw-question-body table[name="optionsTable"] {
      width: 100% !important;
      border-collapse: collapse;
      margin-top: 4px;
      table-layout: fixed;
    }
    .xkw-question-body table[name="optionsTable"] td {
      padding: 2px 8px 2px 0;
      vertical-align: top;
    }
    .xkw-figure-img {
      max-width: 100%;
      height: auto;
      vertical-align: middle;
    }
    .xkw-formula-svg {
      vertical-align: middle;
      display: inline-block;
    }
    .xkw-formula-mathml {
      display: inline;
      vertical-align: baseline;
    }
    math.xkw-mathml {
      font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", serif;
      font-size: 1.03em;
      line-height: 1;
    }
    .xkw-formula-latex {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.88em;
      background: #eff6ff;
      color: #1e40af;
      padding: 1px 4px;
      border-radius: 4px;
    }
    .zh-latin-gap {
      display: inline-block;
      width: 0.16em;
    }
    .xkw-answer-block {
      margin-top: 6px;
      padding-top: 4px;
      border-top: 1px dashed #d1d5db;
    }
    .xkw-answer-row, .xkw-parse-row {
      display: flex;
      align-items: flex-start;
      gap: 4px;
      margin-top: 4px;
    }
    .xkw-tag-label {
      flex-shrink: 0;
      font-weight: 700;
      color: #111827;
    }
    .xkw-answer-content, .xkw-parse-content {
      flex: 1;
      min-width: 0;
    }
    .xkw-line {
      margin: 0 0 3px;
    }
    .xkw-line:last-child {
      margin-bottom: 0;
    }
    .q-wrapper-continued {
      padding-left: 1.4em;
    }
    .xkw-answer-title {
      font-weight: 700;
      margin-bottom: 4px;
    }
    .xkw-answer-space {
      display: block;
      width: 100%;
      height: calc(var(--answer-lines, 0) * var(--answer-row-height));
      border: 1px dashed rgba(37, 99, 235, 0.25);
      border-radius: 4px;
      margin-top: 4px;
      background: repeating-linear-gradient(
        to bottom,
        transparent 0,
        transparent calc(var(--answer-row-height) - 1px),
        rgba(37, 99, 235, 0.1) calc(var(--answer-row-height) - 1px),
        rgba(37, 99, 235, 0.1) var(--answer-row-height)
      );
    }
    .manual-break-badge {
      font-size: 11px;
      color: #dc2626;
      border-top: 1.5px dashed #ef4444;
      text-align: center;
      padding-top: 2px;
      margin: 4px 0;
      user-select: none;
    }

    /* Right Editor Drawer */
    .editor-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(3px);
      -webkit-backdrop-filter: blur(3px);
      z-index: 940;
    }
    .editor-sheet-grabber {
      display: none;
      width: 38px;
      height: 4px;
      border-radius: 999px;
      background: #cbd5e1;
      margin: 8px auto 2px;
      flex-shrink: 0;
    }
    .editor-panel {
      position: relative;
      width: var(--editor-width);
      flex-shrink: 0;
      height: 100%;
      background: #ffffff;
      border-left: 1px solid #d1d5db;
      display: flex;
      flex-direction: column;
      box-shadow: -4px 0 18px rgba(0, 0, 0, 0.12);
      z-index: 50;
    }
    body:not(.editor-open) .editor-panel { display: none; }
    .editor-resize-handle {
      position: absolute;
      top: 0;
      bottom: 0;
      left: -4px;
      width: 8px;
      cursor: col-resize;
      z-index: 60;
    }
    .editor-resize-handle:hover { background: rgba(37, 99, 235, 0.2); }
    .editor-header {
      height: var(--toolbar-h);
      flex-shrink: 0;
      padding: 0 14px;
      border-bottom: 1px solid #e5e7eb;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .editor-title {
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .editor-close-btn {
      width: 32px;
      height: 32px;
      padding: 0;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
      color: #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 17px;
      line-height: 1;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .editor-close-btn:hover { background: #e2e8f0; color: #0f172a; }
    .editor-tabs {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
      padding: 4px;
      margin: 10px 14px 0;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 11px;
      flex-shrink: 0;
    }
    .editor-tab-btn {
      height: 32px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: #475569;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .editor-tab-btn.active {
      background: #ffffff;
      color: #1d4ed8;
      border-color: #dbeafe;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
    }
    .editor-body {
      flex: 1;
      overflow-y: auto;
      padding: 14px 14px 20px;
      -webkit-overflow-scrolling: touch;
    }
    .editor-section {
      margin-bottom: 16px;
      padding-bottom: 14px;
      border-bottom: 1px solid #f1f5f9;
    }
    .editor-section:last-child { border-bottom: none; margin-bottom: 0; }
    .editor-section-title {
      font-size: 11.5px;
      font-weight: 700;
      color: #64748b;
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .editor-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .editor-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      font-weight: 500;
      color: #475569;
    }
    .editor-field.wide { grid-column: 1 / -1; }
    .editor-input, .editor-select {
      height: 36px;
      padding: 0 10px;
      border: 1px solid #cbd5e1;
      border-radius: 9px;
      font-size: 12.5px;
      color: #0f172a;
      background: #ffffff;
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    .editor-select {
      appearance: none;
      -webkit-appearance: none;
      padding-right: 30px;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2364748b' d='M2.22 4.22a.75.75 0 0 1 1.06 0L6 6.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L2.22 5.28a.75.75 0 0 1 0-1.06Z'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 10px center;
      background-size: 12px 12px;
    }
    .editor-input:focus, .editor-select:focus {
      outline: none;
      border-color: #2563eb;
      box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
    }
    .editor-check {
      height: 36px;
      padding: 0 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12.5px;
      font-weight: 500;
      color: #1e293b;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 9px;
      cursor: pointer;
      user-select: none;
    }
    .editor-check.wide { grid-column: 1 / -1; }
    .editor-check input[type="checkbox"] {
      appearance: none;
      -webkit-appearance: none;
      position: relative;
      width: 34px;
      height: 20px;
      border-radius: 999px;
      background: #cbd5e1;
      cursor: pointer;
      flex-shrink: 0;
      margin: 0;
      transition: background 0.16s ease;
    }
    .editor-check input[type="checkbox"]::after {
      content: "";
      position: absolute;
      top: 2px;
      left: 2px;
      width: 16px;
      height: 16px;
      border-radius: 999px;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
      transition: transform 0.16s ease;
    }
    .editor-check input[type="checkbox"]:checked { background: #2563eb; }
    .editor-check input[type="checkbox"]:checked::after { transform: translateX(14px); }
    .editor-presets {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .preset-btn {
      height: 38px;
      text-align: center;
      padding: 0 10px;
      border: 1px solid #e2e8f0;
      border-radius: 9px;
      background: #f8fafc;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      color: #1e293b;
      transition: all 0.14s ease;
    }
    .preset-btn:hover { background: #f1f5f9; border-color: #cbd5e1; }
    .preset-btn.active { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.16); }
    .editor-footer {
      padding: 12px 14px;
      border-top: 1px solid #e5e7eb;
      background: #f8fafc;
    }
    .editor-action-btn {
      width: 100%;
      height: 40px;
      padding: 0 14px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
      color: #0f172a;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
      margin-bottom: 8px;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 7px;
      transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease, filter 0.14s ease;
    }
    .editor-action-btn svg { width: 15px; height: 15px; flex-shrink: 0; display: block; }
    .editor-action-btn:last-child { margin-bottom: 0; }
    .editor-action-btn:active { transform: scale(0.98); }
    .editor-action-btn:hover { background: #f1f5f9; border-color: #94a3b8; }
    .editor-action-btn.primary {
      background: linear-gradient(135deg, #059669 0%, #0d9488 100%);
      border-color: #0f766e;
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(5, 150, 105, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.2);
    }
    .editor-action-btn.primary:hover { filter: brightness(1.06); }
    .formula-stat-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 8px;
      font-size: 11.5px;
      color: #64748b;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
      text-align: center;
      margin-bottom: 12px;
      font-variant-numeric: tabular-nums;
    }
    .formula-stat-card strong {
      display: block;
      font-size: 17px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }

    /* Per-question Floating Toolbar */
    .question-float-toolbar {
      position: fixed;
      z-index: 900;
      display: none;
      align-items: center;
      gap: 5px;
      height: 40px;
      background: rgba(15, 23, 42, 0.94);
      backdrop-filter: blur(16px) saturate(160%);
      -webkit-backdrop-filter: blur(16px) saturate(160%);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #f8fafc;
      padding: 0 8px;
      border-radius: 12px;
      box-shadow: 0 12px 30px rgba(2, 6, 23, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.12);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }
    .question-float-toolbar.visible { display: inline-flex; }
    .qtb-btn {
      height: 28px;
      padding: 0 9px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.06);
      color: #f8fafc;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.14s ease, border-color 0.14s ease;
    }
    .qtb-btn:hover { background: rgba(255, 255, 255, 0.16); }
    .qtb-btn.active { background: #2563eb; border-color: #2563eb; }
    .qtb-btn.danger:hover { background: #dc2626; border-color: #dc2626; }
    .qtb-label {
      height: 28px;
      display: inline-flex;
      align-items: center;
      font-weight: 700;
      color: #93c5fd;
      padding: 0 5px;
      line-height: 1;
    }
    .qtb-count {
      height: 28px;
      min-width: 34px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      color: #e2e8f0;
      line-height: 1;
    }

    @keyframes xkwSheetUp {
      from { transform: translateY(24px); opacity: 0.7; }
      to { transform: translateY(0); opacity: 1; }
    }

    @media screen and (max-width: 820px) {
      .preview-toolbar {
        display: flex;
        justify-content: space-between;
        padding: 0 10px;
        gap: 6px;
      }
      .tb-btn { height: 34px; padding: 0 10px; font-size: 12px; }
      .toolbar-group-layout, .toolbar-group-zoom { display: none; }
      .page-viewport { padding: 12px 10px 76px; }
      body.editor-open .editor-backdrop { display: block; }
      .editor-sheet-grabber { display: block; }
      .editor-resize-handle { display: none; }
      .editor-panel {
        position: fixed;
        top: auto;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100% !important;
        height: auto;
        max-height: 78vh;
        border-left: none;
        border-radius: 20px 20px 0 0;
        box-shadow: 0 -12px 36px rgba(15, 23, 42, 0.35);
        z-index: 950;
        padding-bottom: env(safe-area-inset-bottom, 0px);
        animation: xkwSheetUp 0.18s ease-out;
      }
      .editor-input, .editor-select { height: 38px; font-size: 13px; }
      .editor-tab-btn { height: 34px; font-size: 12.5px; }
      .editor-action-btn { height: 42px; font-size: 13px; }
      .question-float-toolbar.visible {
        top: auto !important;
        left: 10px !important;
        right: 10px !important;
        bottom: calc(12px + env(safe-area-inset-bottom, 0px)) !important;
        height: 40px;
        justify-content: flex-start;
        flex-wrap: nowrap;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        gap: 4px;
        padding: 0 6px;
        border-radius: 14px;
      }
      .question-float-toolbar .qft-label { padding: 0 5px; font-size: 11px; flex-shrink: 0; }
      .question-float-toolbar .qft-btn { padding: 0 7px; font-size: 11.5px; flex-shrink: 0; }
      .question-float-toolbar .qft-count { min-width: 28px; font-size: 11.5px; flex-shrink: 0; }
    }
    @media screen and (max-width: 560px) {
      .tb-btn-md-quick { display: none; }
      .tb-label-desktop { display: none; }
      .preview-page-count { height: 34px; font-size: 11.5px; padding: 0 9px; }
      .tb-btn { padding: 0 9px; height: 34px; font-size: 12px; gap: 4px; }
      .tb-btn-close { width: 34px; padding: 0; }
    }

    @media print {
      html, body {
        width: 210mm !important;
        height: auto !important;
        overflow: visible !important;
        background: #ffffff !important;
      }
      .preview-toolbar,
      .editor-panel,
      .question-float-toolbar,
      .manual-break-badge,
      #source-content {
        display: none !important;
      }
      .preview-workspace {
        position: static !important;
        display: block !important;
        overflow: visible !important;
      }
      .page-viewport {
        overflow: visible !important;
        padding: 0 !important;
      }
      .paper-container {
        display: block !important;
        gap: 0 !important;
      }
      .paper-shell {
        width: 210mm !important;
        height: 297mm !important;
        margin: 0 !important;
        break-after: page;
        page-break-after: always;
      }
      .paper-shell:last-child {
        break-after: auto;
        page-break-after: auto;
      }
      .paper {
        transform: none !important;
        box-shadow: none !important;
      }
      .q-wrapper { outline: none !important; background: transparent !important; }
      .xkw-answer-space { border: none !important; background: transparent !important; }
    }
  `;
  }

  // src/preview/template.js
  function renderOptions(list, valueKey = "value", labelKey = "label") {
    return list.map((item) => {
      const val = typeof item === "string" ? item : item[valueKey];
      const label = typeof item === "string" ? item : item[labelKey];
      return `<option value="${escapeHtmlAttr(val)}">${escapeXmlText(label)}</option>`;
    }).join("");
  }
  function buildPreviewDocumentHtml(paper, settings, studioScriptCode = "") {
    const contentHtml = buildPreviewContentHtml(paper, settings);
    const stylesCss = buildPreviewStyles(settings);
    const stateJson = JSON.stringify({
      settings,
      paperMeta: {
        paperId: paper.paperId,
        bankId: paper.bankId,
        title: paper.title,
        questionCount: paper.questionCount,
        formulaStats: paper.formulaStats
      }
    }).replace(/</g, "\\u003c");
    const presetButtons = Object.entries(LAYOUT_PRESETS).map(
      ([key, preset]) => `<button type="button" class="preset-btn" data-layout-preset="${escapeHtmlAttr(key)}"><span>${escapeXmlText(preset.label)}</span></button>`
    ).join("");
    const safeScript = String(studioScriptCode).replace(/<\/script/gi, "<\\/script");
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeXmlText(settings.title || paper.title || "A4 \u8BD5\u5377\u6392\u7248\u9884\u89C8")}</title>
  <style>${stylesCss}</style>
</head>
<body>
  <div class="preview-toolbar" role="toolbar" aria-label="\u8BD5\u5377\u6392\u7248\u5DE5\u5177\u680F">
    <div class="toolbar-group toolbar-group-left">
      <div class="toolbar-segment toolbar-group-layout" role="group" aria-label="\u9875\u9762\u6392\u5E03">
        <button type="button" class="tb-btn" data-layout="single">\u5355\u9875</button>
        <button type="button" class="tb-btn" data-layout="double">\u53CC\u9875</button>
      </div>
      <span class="preview-page-count" id="preview-page-count">\u6392\u7248\u4E2D\u2026</span>
    </div>
    <div class="toolbar-group toolbar-group-zoom">
      <div class="toolbar-segment" role="group" aria-label="\u7F29\u653E">
        <button type="button" class="tb-btn" data-zoom="out" title="\u7F29\u5C0F">\u2212</button>
        <button type="button" class="tb-btn" id="zoom-value" data-zoom="auto" title="\u81EA\u52A8\u9002\u5E94">\u81EA\u52A8</button>
        <button type="button" class="tb-btn" data-zoom="in" title="\u653E\u5927">+</button>
      </div>
    </div>
    <div class="toolbar-group toolbar-group-right">
      <button type="button" class="tb-btn tb-btn-accent" id="btn-export-word" title="\u5BFC\u51FA Word">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.5L9.5 0H4Zm5 1.5L12.5 5H9.5a.5.5 0 0 1-.5-.5V1.5ZM4.6 7.5h1.2l.8 3.2.9-3.2h1l.9 3.2.8-3.2h1.2l-1.4 5h-1.1l-.9-3.1-.9 3.1H6l-1.4-5Z"/></svg>
        <span>DOCX</span>
      </button>
      <button type="button" class="tb-btn tb-btn-md-quick" id="btn-export-md" title="\u5BFC\u51FA Markdown">MD</button>
      <button type="button" class="tb-btn" id="editor-toggle" title="\u6392\u7248\u5DE5\u5177">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M11.5 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM9.05 3a2.5 2.5 0 0 1 4.9 0H16v1h-2.05a2.5 2.5 0 0 1-4.9 0H0V3h9.05ZM4.5 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM2.05 8a2.5 2.5 0 0 1 4.9 0H16v1H6.95a2.5 2.5 0 0 1-4.9 0H0V8h2.05Zm9.45 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm-2.45 1a2.5 2.5 0 0 1 4.9 0H16v1h-2.05a2.5 2.5 0 0 1-4.9 0H0v-1h9.05Z"/></svg>
        <span>\u6392\u7248<span class="tb-label-desktop">\u5DE5\u5177</span></span>
      </button>
      <button type="button" class="tb-btn tb-btn-primary" id="btn-print" title="\u6253\u5370">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 1a2 2 0 0 0-2 2v2h2V3h6v2h2V3a2 2 0 0 0-2-2H5Zm-1 9h8v5H4v-5Zm1 1v3h6v-3H5ZM2 5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1V9h10v4h1a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H2Z"/></svg>
        <span>\u6253\u5370</span>
      </button>
      <button type="button" class="tb-btn tb-btn-close" id="btn-close" title="\u5173\u95ED">\xD7</button>
    </div>
  </div>

  <div id="source-content">${contentHtml}</div>

  <div class="preview-workspace">
    <main class="page-viewport" id="page-viewport" tabindex="0">
      <div class="paper-container" id="paper-container"></div>
    </main>

    <div class="editor-backdrop" id="editor-backdrop" aria-hidden="true"></div>
    <aside class="editor-panel" id="editor-panel" aria-label="\u6392\u7248\u4E0E\u516C\u5F0F\u5DE5\u5177">
      <div class="editor-sheet-grabber" aria-hidden="true"></div>
      <div class="editor-resize-handle" id="editor-resize-handle"></div>
      <div class="editor-header">
        <div class="editor-title">
          <span>\u6392\u7248\u5DE5\u5177</span>
        </div>
        <button type="button" class="editor-close-btn" id="editor-close" aria-label="\u5173\u95ED\u9762\u677F">\xD7</button>
      </div>
      <div class="editor-tabs" role="tablist">
        <button type="button" class="editor-tab-btn" data-editor-tab="document">\u6587\u6863</button>
        <button type="button" class="editor-tab-btn" data-editor-tab="page">\u9875\u9762</button>
        <button type="button" class="editor-tab-btn" data-editor-tab="formula">\u5BFC\u51FA</button>
      </div>
      <div class="editor-body">
        <div data-editor-pane="document">
          <section class="editor-section">
            <div class="editor-section-title">\u5185\u5BB9\u4E0E\u89E3\u6790</div>
            <div class="editor-grid">
              <label class="editor-field wide">\u6253\u5370\u5185\u5BB9
                <select class="editor-select" id="setting-mode">${renderOptions(PRINT_MODES)}</select>
              </label>
              <label class="editor-check wide">
                <span>\u5305\u542B\u8BE6\u7EC6\u89E3\u6790</span>
                <input type="checkbox" id="setting-include-parse">
              </label>
              <label class="editor-field wide">\u8BD5\u5377\u6807\u9898
                <input class="editor-input" id="setting-title" type="text">
              </label>
              <label class="editor-field">\u6807\u9898\u5B57\u53F7
                <select class="editor-select" id="setting-title-size">
                  <option value="20px">20px</option>
                  <option value="24px">24px</option>
                  <option value="28px">28px</option>
                  <option value="32px">32px</option>
                </select>
              </label>
              <label class="editor-field">\u9898\u95F4\u8DDD (px)
                <input class="editor-input" id="setting-spacing" type="number" min="0" max="32" step="1">
              </label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">\u6B63\u6587\u5B57\u4F53\u4E0E\u6392\u5E03</div>
            <div class="editor-grid">
              <label class="editor-field wide">\u5B57\u4F53
                <select class="editor-select" id="setting-font">${renderOptions(FONT_OPTIONS)}</select>
              </label>
              <label class="editor-field">\u5B57\u53F7
                <select class="editor-select" id="setting-size">${renderOptions(SIZE_OPTIONS)}</select>
              </label>
              <label class="editor-field">\u884C\u8DDD
                <select class="editor-select" id="setting-line-height">${renderOptions(LINE_HEIGHT_OPTIONS)}</select>
              </label>
              <label class="editor-field">\u6BB5\u95F4\u8DDD (px)
                <input class="editor-input" id="setting-paragraph-spacing" type="number" min="0" max="24" step="1">
              </label>
              <label class="editor-field">\u5BF9\u9F50
                <select class="editor-select" id="setting-align">
                  <option value="left">\u5DE6\u5BF9\u9F50</option>
                  <option value="justify">\u4E24\u7AEF\u5BF9\u9F50</option>
                </select>
              </label>
              <label class="editor-field wide">\u9898\u53F7\u95F4\u8DDD (em)
                <input class="editor-input" id="setting-number-gap" type="number" min="0.2" max="2" step="0.05">
              </label>
            </div>
          </section>
        </div>

        <div data-editor-pane="page" hidden>
          <section class="editor-section">
            <div class="editor-section-title">\u5E38\u7528\u7248\u5F0F\u9884\u8BBE</div>
            <div class="editor-presets">${presetButtons}</div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">\u9875\u8FB9\u8DDD (mm)</div>
            <div class="editor-grid">
              <label class="editor-field">\u4E0A<input class="editor-input" id="setting-margin-top" type="number" min="8" max="55" step="0.5"></label>
              <label class="editor-field">\u53F3<input class="editor-input" id="setting-margin-right" type="number" min="8" max="55" step="0.5"></label>
              <label class="editor-field">\u4E0B<input class="editor-input" id="setting-margin-bottom" type="number" min="8" max="55" step="0.5"></label>
              <label class="editor-field">\u5DE6<input class="editor-input" id="setting-margin-left" type="number" min="8" max="55" step="0.5"></label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">\u9875\u7801\u4E0E\u7B54\u9898\u533A</div>
            <div class="editor-grid">
              <label class="editor-field">\u7B54\u9898\u884C\u9AD8 (em)<input class="editor-input" id="setting-answer-row-height" type="number" min="1" max="6" step="0.1"></label>
              <label class="editor-field">\u9875\u9762\u95F4\u8DDD (px)<input class="editor-input" id="setting-page-gap" type="number" min="8" max="48" step="1"></label>
              <label class="editor-check wide"><span>\u663E\u793A\u9875\u7801</span><input type="checkbox" id="setting-page-number"></label>
              <label class="editor-field wide">\u9875\u7801\u5B57\u4F53<select class="editor-select" id="setting-page-font">${renderOptions(FONT_OPTIONS)}</select></label>
              <label class="editor-field">\u9875\u7801\u5B57\u53F7
                <select class="editor-select" id="setting-page-size">
                  <option value="10px">10px</option>
                  <option value="12px">12px</option>
                  <option value="14px">14px</option>
                  <option value="16px">16px</option>
                </select>
              </label>
              <label class="editor-check"><span>\u9875\u7801\u52A0\u7C97</span><input type="checkbox" id="setting-page-bold"></label>
            </div>
          </section>
        </div>

        <div data-editor-pane="formula" hidden>
          <section class="editor-section">
            <div class="editor-section-title">\u8BD5\u5377\u7EDF\u8BA1\u4E0E\u516C\u5F0F</div>
            <div class="formula-stat-card">
              <div><strong>${paper.questionCount}</strong>\u603B\u9898\u6570</div>
              <div><strong>${paper.formulaStats.mathmlCount}</strong>MathML</div>
              <div><strong>${paper.formulaStats.latexCount}</strong>LaTeX</div>
            </div>
            <div class="editor-grid">
              <label class="editor-field wide">\u516C\u5F0F\u6E32\u67D3\u5F15\u64CE
                <select class="editor-select" id="setting-formula-mode">${renderOptions(FORMULA_MODES)}</select>
              </label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">\u4E0B\u8F7D\u63A5\u7BA1</div>
            <div class="editor-grid">
              <label class="editor-check wide"><span>\u63A5\u7BA1\u539F\u751F\u4E0B\u8F7D\u6309\u94AE</span><input type="checkbox" id="setting-intercept-download"></label>
              <label class="editor-field wide">\u63A5\u7BA1\u52A8\u4F5C
                <select class="editor-select" id="setting-intercept-action">
                  <option value="studio">\u6253\u5F00\u6392\u7248\u9884\u89C8</option>
                  <option value="docx">\u76F4\u63A5\u5BFC\u51FA Word (.docx)</option>
                </select>
              </label>
            </div>
          </section>
          <section class="editor-section">
            <div class="editor-section-title">\u6587\u6863\u5BFC\u51FA</div>
            <button type="button" class="editor-action-btn primary" id="panel-export-word">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.5L9.5 0H4Zm5 1.5L12.5 5H9.5a.5.5 0 0 1-.5-.5V1.5ZM4.6 7.5h1.2l.8 3.2.9-3.2h1l.9 3.2.8-3.2h1.2l-1.4 5h-1.1l-.9-3.1-.9 3.1H6l-1.4-5Z"/></svg>
              <span>\u4E0B\u8F7D\u539F\u751F Word (.docx)</span>
            </button>
            <button type="button" class="editor-action-btn" id="panel-copy-word">\u590D\u5236 Word \u5BCC\u6587\u672C</button>
            <button type="button" class="editor-action-btn" id="panel-export-md">\u4E0B\u8F7D Markdown (.md)</button>
            <button type="button" class="editor-action-btn" id="panel-copy-md">\u590D\u5236 Markdown</button>
          </section>
        </div>
      </div>
      <div class="editor-footer">
        <button type="button" class="editor-action-btn" id="editor-reset">\u6062\u590D\u9ED8\u8BA4</button>
      </div>
    </aside>
  </div>

  <div class="question-float-toolbar" id="question-float-toolbar" role="toolbar" aria-label="\u5F53\u524D\u9898\u76EE\u6392\u7248\u5DE5\u5177">
    <span class="qtb-label" id="question-toolbar-label">\u7B2C 1 \u9898</span>
    <button type="button" class="qtb-btn" data-qaction="remove-line" title="\u51CF\u5C11\u4E00\u884C\u7B54\u9898\u7A7A\u95F4">\u2212</button>
    <span class="qtb-count" id="question-line-count">0 \u884C</span>
    <button type="button" class="qtb-btn" data-qaction="add-line" title="\u589E\u52A0\u4E00\u884C\u7B54\u9898\u7A7A\u95F4">+</button>
    <button type="button" class="qtb-btn" data-qaction="add-4" title="\u589E\u52A0\u56DB\u884C\u7B54\u9898\u7A7A\u95F4">+4\u884C</button>
    <button type="button" class="qtb-btn" data-qaction="break-before">\u524D\u5206\u9875</button>
    <button type="button" class="qtb-btn" data-qaction="break-after">\u540E\u5206\u9875</button>
    <button type="button" class="qtb-btn danger" data-qaction="clear" title="\u6E05\u9664\u672C\u9898\u6392\u7248\u6807\u8BB0">\u6E05\u9664</button>
  </div>

  <script type="application/json" id="xkw-studio-state">${stateJson}<\/script>
  <script>${safeScript}<\/script>
</body>
</html>`;
  }

  // src/preview/overlay.js
  var OVERLAY_ID = "xkw-preview-overlay";
  var PreviewOverlayController = class {
    constructor(studioScriptCode = "") {
      this.studioScriptCode = studioScriptCode;
      this.currentPaper = null;
      this.isExportingDocx = false;
      this.boundMessageHandler = (event) => this.handleMessage(event);
      window.addEventListener("message", this.boundMessageHandler);
    }
    open(paper, overrides = {}) {
      if (!paper || !paper.questionCount) {
        showToast("\u672A\u68C0\u6D4B\u5230\u8BD5\u5377\u6570\u636E");
        return;
      }
      this.currentPaper = paper;
      const settings = loadSettings({
        title: paper.title,
        ...overrides
      });
      saveSettings(settings);
      const htmlContent = buildPreviewDocumentHtml(paper, settings, this.studioScriptCode);
      this.mountIframe(htmlContent);
    }
    mountIframe(htmlContent) {
      document.getElementById(OVERLAY_ID)?.remove();
      const overlay = document.createElement("div");
      overlay.id = OVERLAY_ID;
      overlay.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;background:rgba(0,0,0,0.85);z-index:2147483600;";
      const iframe = document.createElement("iframe");
      iframe.style.cssText = "width:100%;height:100%;border:none;display:block;background:#3f444c;";
      iframe.srcdoc = htmlContent;
      overlay.appendChild(iframe);
      document.body.appendChild(overlay);
    }
    close() {
      document.getElementById(OVERLAY_ID)?.remove();
    }
    destroy() {
      this.close();
      window.removeEventListener("message", this.boundMessageHandler);
    }
    async handleMessage(event) {
      const data = event?.data;
      if (!data || typeof data.type !== "string" || !data.type.startsWith("xkw:")) return;
      if (data.type === "xkw:close") {
        this.close();
        return;
      }
      if (data.type === "xkw:saveSettings") {
        saveSettings(data.settings || {});
        return;
      }
      if (data.type === "xkw:rebuild" && this.currentPaper) {
        this.open(this.currentPaper, data.settings || {});
        return;
      }
      if (!this.currentPaper) return;
      const mergedSettings = loadSettings({ title: this.currentPaper.title, ...data.settings || {} });
      if (data.type === "xkw:exportWord") {
        if (this.isExportingDocx) {
          showToast("\u6B63\u5728\u751F\u6210 .docx\u2026");
          return;
        }
        this.isExportingDocx = true;
        showToast("\u6B63\u5728\u751F\u6210 .docx\u2026", 15e3);
        try {
          const stats = await downloadDocxDocument(this.currentPaper, mergedSettings, {
            onProgress({ completed, total }) {
              if (total > 0 && (completed === total || completed % 5 === 0)) {
                showToast(`\u6B63\u5728\u751F\u6210 .docx ${completed}/${total}`, 15e3);
              }
            }
          });
          const sizeKb = (stats.sizeBytes / 1024).toFixed(1);
          showToast(`\u5DF2\u5BFC\u51FA .docx \xB7 ${sizeKb} KB`, 3200);
        } catch (err) {
          showToast(`\u5BFC\u51FA\u5931\u8D25\uFF1A${err?.message || "\u8BF7\u91CD\u8BD5"}`, 4e3);
        } finally {
          this.isExportingDocx = false;
        }
      } else if (data.type === "xkw:copyWord") {
        const ok = await copyWordRichText(this.currentPaper, mergedSettings);
        showToast(ok ? "\u5DF2\u590D\u5236 Word \u5BCC\u6587\u672C" : "\u590D\u5236\u5931\u8D25");
      } else if (data.type === "xkw:exportMarkdown") {
        downloadMarkdownDocument(this.currentPaper, mergedSettings);
        showToast("\u5DF2\u5BFC\u51FA Markdown");
      } else if (data.type === "xkw:copyMarkdown") {
        const ok = await copyMarkdownText(this.currentPaper, mergedSettings);
        showToast(ok ? "\u5DF2\u590D\u5236 Markdown" : "\u590D\u5236\u5931\u8D25");
      }
    }
  };

  // src/router/guide.js
  var GUIDE_STYLE_ID = "xkw-pc-redirect-guide-style";
  var GUIDE_CARD_ID = "xkw-pc-redirect-guide-card";
  var GUIDE_PILL_ID = "xkw-pc-redirect-guide-pill";
  var GUIDE_CSS = `
  #${GUIDE_CARD_ID} {
    position: fixed !important;
    right: 24px !important;
    bottom: 24px !important;
    width: min(390px, calc(100vw - 32px)) !important;
    background: #ffffff !important;
    color: #1f2937 !important;
    border: 1px solid #dbeafe !important;
    border-radius: 14px !important;
    box-shadow: 0 18px 42px rgba(15, 23, 42, 0.18) !important;
    padding: 18px 20px !important;
    z-index: 2147483000 !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    line-height: 1.5 !important;
    box-sizing: border-box !important;
  }
  #${GUIDE_CARD_ID} * { box-sizing: border-box !important; }
  .xkw-guide-header {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 10px !important;
    margin-bottom: 8px !important;
  }
  .xkw-guide-badge {
    display: inline-flex !important;
    align-items: center !important;
    gap: 6px !important;
    font-size: 12px !important;
    font-weight: 600 !important;
    color: #1d4ed8 !important;
    background: #eff6ff !important;
    padding: 3px 10px !important;
    border-radius: 999px !important;
  }
  .xkw-guide-close {
    border: none !important;
    background: transparent !important;
    color: #9ca3af !important;
    font-size: 18px !important;
    line-height: 1 !important;
    cursor: pointer !important;
    padding: 2px 6px !important;
    border-radius: 6px !important;
  }
  .xkw-guide-close:hover { background: #f3f4f6 !important; color: #374151 !important; }
  .xkw-guide-title {
    font-size: 15px !important;
    font-weight: 700 !important;
    color: #111827 !important;
    margin: 0 0 12px !important;
  }
  .xkw-guide-check {
    display: flex !important;
    align-items: center !important;
    gap: 8px !important;
    font-size: 12px !important;
    color: #374151 !important;
    margin-bottom: 14px !important;
    cursor: pointer !important;
    user-select: none !important;
  }
  .xkw-guide-check input {
    width: 15px !important;
    height: 15px !important;
    accent-color: #2563eb !important;
    margin: 0 !important;
  }
  .xkw-guide-actions {
    display: flex !important;
    gap: 8px !important;
  }
  .xkw-guide-btn-primary {
    flex: 1 !important;
    background: #2563eb !important;
    color: #ffffff !important;
    border: none !important;
    border-radius: 8px !important;
    padding: 9px 14px !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    cursor: pointer !important;
    transition: background 0.15s ease !important;
  }
  .xkw-guide-btn-primary:hover { background: #1d4ed8 !important; }
  .xkw-guide-btn-secondary {
    background: #f3f4f6 !important;
    color: #374151 !important;
    border: 1px solid #e5e7eb !important;
    border-radius: 8px !important;
    padding: 9px 12px !important;
    font-size: 13px !important;
    cursor: pointer !important;
  }
  .xkw-guide-btn-secondary:hover { background: #e5e7eb !important; }
  #${GUIDE_PILL_ID} {
    position: fixed !important;
    right: 24px !important;
    bottom: 24px !important;
    z-index: 2147482999 !important;
    display: inline-flex !important;
    align-items: center !important;
    gap: 8px !important;
    background: #2563eb !important;
    color: #ffffff !important;
    border: none !important;
    border-radius: 999px !important;
    padding: 11px 18px !important;
    font-size: 14px !important;
    font-weight: 600 !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    box-shadow: 0 8px 24px rgba(37, 99, 235, 0.35) !important;
    cursor: pointer !important;
    transition: transform 0.15s ease, background 0.15s ease !important;
  }
  #${GUIDE_PILL_ID}:hover { background: #1d4ed8 !important; transform: translateY(-1px) !important; }
`;
  function removeExistingGuide() {
    document.getElementById(GUIDE_CARD_ID)?.remove();
    document.getElementById(GUIDE_PILL_ID)?.remove();
  }
  function renderCompactPill(targetUrl, isPaper) {
    removeExistingGuide();
    const pill = document.createElement("button");
    pill.id = GUIDE_PILL_ID;
    pill.type = "button";
    pill.textContent = isPaper ? "\u524D\u5F80 mzujuan \u6392\u7248\u5BFC\u51FA" : "\u524D\u5F80 mzujuan";
    pill.addEventListener("click", () => {
      window.location.href = targetUrl;
    });
    document.body.appendChild(pill);
  }
  function renderGuidanceCard(targetUrl, isPaper) {
    removeExistingGuide();
    const autoRedirect = Boolean(getValue("autoRedirectMobile", false));
    let redirectTimer = null;
    const card = document.createElement("div");
    card.id = GUIDE_CARD_ID;
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "\u5207\u6362\u81F3\u79FB\u52A8\u7AEF\u6293\u53D6\u5F15\u5BFC");
    const header = document.createElement("div");
    header.className = "xkw-guide-header";
    const badge = document.createElement("span");
    badge.className = "xkw-guide-badge";
    badge.textContent = isPaper ? "mzujuan \u79FB\u52A8\u7AEF" : "mzujuan";
    const closeBtn = document.createElement("button");
    closeBtn.className = "xkw-guide-close";
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "\u5173\u95ED\u5F15\u5BFC");
    closeBtn.textContent = "\xD7";
    header.append(badge, closeBtn);
    const title = document.createElement("div");
    title.className = "xkw-guide-title";
    title.textContent = autoRedirect ? "\u6B63\u5728\u8DF3\u8F6C\u81F3 mzujuan\u2026" : "\u5207\u6362\u81F3 mzujuan \u79FB\u52A8\u7AEF";
    const checkLabel = document.createElement("label");
    checkLabel.className = "xkw-guide-check";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = autoRedirect;
    const checkText = document.createElement("span");
    checkText.textContent = "\u81EA\u52A8\u8DF3\u8F6C";
    checkLabel.append(checkbox, checkText);
    const actions = document.createElement("div");
    actions.className = "xkw-guide-actions";
    const goBtn = document.createElement("button");
    goBtn.className = "xkw-guide-btn-primary";
    goBtn.type = "button";
    goBtn.textContent = "\u7ACB\u5373\u524D\u5F80";
    const laterBtn = document.createElement("button");
    laterBtn.className = "xkw-guide-btn-secondary";
    laterBtn.type = "button";
    laterBtn.textContent = autoRedirect ? "\u53D6\u6D88" : "\u6682\u4E0D";
    actions.append(goBtn, laterBtn);
    card.append(header, title, checkLabel, actions);
    document.body.appendChild(card);
    const cancelTimer = () => {
      if (redirectTimer !== null) {
        clearTimeout(redirectTimer);
        redirectTimer = null;
      }
    };
    checkbox.addEventListener("change", () => {
      setValue("autoRedirectMobile", checkbox.checked);
      if (!checkbox.checked) cancelTimer();
    });
    goBtn.addEventListener("click", () => {
      cancelTimer();
      setValue("autoRedirectMobile", checkbox.checked);
      window.location.href = targetUrl;
    });
    const dismiss = () => {
      cancelTimer();
      if (autoRedirect) {
        checkbox.checked = false;
        setValue("autoRedirectMobile", false);
      }
      renderCompactPill(targetUrl, isPaper);
    };
    closeBtn.addEventListener("click", dismiss);
    laterBtn.addEventListener("click", dismiss);
    if (autoRedirect && isPaper) {
      redirectTimer = setTimeout(() => {
        window.location.replace(targetUrl);
      }, 900);
    }
  }
  function initPcRedirectGuide() {
    injectStyle(GUIDE_CSS, GUIDE_STYLE_ID);
    let lastHref = "";
    const refresh = () => {
      if (window.location.href === lastHref) return;
      lastHref = window.location.href;
      const { targetUrl, isPaper } = resolveMobileTargetUrl(window.location.href, document);
      if (!targetUrl) return;
      if (isPaper) {
        renderGuidanceCard(targetUrl, true);
      } else {
        renderCompactPill(targetUrl, false);
      }
    };
    refresh();
    window.addEventListener("popstate", refresh);
    window.addEventListener("hashchange", refresh);
  }

  // src/router/mobile-hook.js
  var MOBILE_SPOOF_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
  var MOBILE_UA_REGEX = /Android|iPhone|SymbianOS|Windows Phone|iPad|iPod|Mobile/i;
  function isDesktopUserAgent(userAgent = "") {
    return !MOBILE_UA_REGEX.test(String(userAgent || ""));
  }
  function applyMobileNavigatorHook(targetWindow, options = {}) {
    if (!targetWindow || !targetWindow.navigator) return false;
    if (targetWindow.__XKW_MOBILE_UA_HOOKED__) return true;
    const currentUa = String(targetWindow.navigator.userAgent || "");
    if (!options.force && !isDesktopUserAgent(currentUa)) {
      return false;
    }
    const spoofUa = options.userAgent || MOBILE_SPOOF_UA;
    const navProto = targetWindow.Navigator?.prototype;
    const navObj = targetWindow.navigator;
    const defineGetter = (obj, prop, getter) => {
      if (!obj) return;
      try {
        Object.defineProperty(obj, prop, {
          get: getter,
          configurable: true
        });
      } catch {
      }
    };
    const mobileUaData = {
      mobile: true,
      platform: "iOS",
      brands: [
        { brand: "Safari", version: "17" },
        { brand: "Mobile Safari", version: "17" }
      ],
      getHighEntropyValues: async () => ({
        mobile: true,
        platform: "iOS",
        platformVersion: "17.4.0",
        model: "iPhone"
      }),
      toJSON() {
        return { mobile: true, platform: "iOS", brands: this.brands };
      }
    };
    defineGetter(navProto, "userAgent", () => spoofUa);
    defineGetter(navObj, "userAgent", () => spoofUa);
    defineGetter(navProto, "platform", () => "iPhone");
    defineGetter(navObj, "platform", () => "iPhone");
    defineGetter(navProto, "maxTouchPoints", () => 5);
    defineGetter(navObj, "maxTouchPoints", () => 5);
    if ("userAgentData" in navObj || navProto && "userAgentData" in navProto) {
      defineGetter(navProto, "userAgentData", () => mobileUaData);
      defineGetter(navObj, "userAgentData", () => mobileUaData);
    }
    try {
      targetWindow.__XKW_MOBILE_UA_HOOKED__ = true;
    } catch {
    }
    return true;
  }
  function buildInlineHookScript(spoofUa) {
    return `(() => {
    if (window.__XKW_MOBILE_UA_HOOKED__) return;
    if (/Android|iPhone|SymbianOS|Windows Phone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) return;
    const ua = ${JSON.stringify(spoofUa)};
    const def = (obj, prop, fn) => {
      if (!obj) return;
      try { Object.defineProperty(obj, prop, { get: fn, configurable: true }); } catch {}
    };
    const proto = window.Navigator && window.Navigator.prototype;
    def(proto, 'userAgent', () => ua);
    def(navigator, 'userAgent', () => ua);
    def(proto, 'platform', () => 'iPhone');
    def(navigator, 'platform', () => 'iPhone');
    def(proto, 'maxTouchPoints', () => 5);
    def(navigator, 'maxTouchPoints', () => 5);
    if ('userAgentData' in navigator || (proto && 'userAgentData' in proto)) {
      const uaData = {
        mobile: true,
        platform: 'iOS',
        brands: [{ brand: 'Safari', version: '17' }],
        getHighEntropyValues: async () => ({ mobile: true, platform: 'iOS', model: 'iPhone' }),
      };
      def(proto, 'userAgentData', () => uaData);
      def(navigator, 'userAgentData', () => uaData);
    }
    window.__XKW_MOBILE_UA_HOOKED__ = true;
  })();`;
  }
  function installMobileAntiPcRedirectHook(options = {}) {
    const pageWin = typeof globalThis.unsafeWindow !== "undefined" && globalThis.unsafeWindow ? globalThis.unsafeWindow : globalThis.window;
    let hooked = false;
    if (pageWin) {
      hooked = applyMobileNavigatorHook(pageWin, options) || hooked;
    }
    if (globalThis.window && globalThis.window !== pageWin) {
      hooked = applyMobileNavigatorHook(globalThis.window, options) || hooked;
    }
    const doc = globalThis.document;
    const needsMainWorldInject = !pageWin || !pageWin.__XKW_MOBILE_UA_HOOKED__ || isDesktopUserAgent(pageWin.navigator?.userAgent || "");
    if (doc && doc.documentElement && needsMainWorldInject) {
      try {
        const script = doc.createElement("script");
        script.textContent = buildInlineHookScript(options.userAgent || MOBILE_SPOOF_UA);
        doc.documentElement.prepend(script);
        script.remove();
        hooked = true;
      } catch {
      }
    }
    return hooked;
  }

  // src/ui/mobile-bar.js
  var BAR_STYLE_ID = "xkw-mobile-bar-style";
  var BAR_ID = "xkw-mobile-action-bar";
  var BAR_CSS = `
  #${BAR_ID} {
    position: fixed !important;
    left: 10px !important;
    right: 10px !important;
    bottom: calc(58px + env(safe-area-inset-bottom, 0px)) !important;
    max-width: 460px !important;
    margin: 0 auto !important;
    z-index: 2147482000 !important;
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) auto auto auto 36px !important;
    align-items: center !important;
    gap: 6px !important;
    padding: 6px !important;
    border-radius: 16px !important;
    background: rgba(15, 23, 42, 0.92) !important;
    backdrop-filter: blur(20px) saturate(180%) !important;
    -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
    border: 1px solid rgba(255, 255, 255, 0.14) !important;
    box-shadow: 0 16px 40px rgba(2, 6, 23, 0.42), 0 2px 8px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
    box-sizing: border-box !important;
    transition: transform 0.2s ease, opacity 0.2s ease !important;
  }
  #${BAR_ID} * { box-sizing: border-box !important; }
  #${BAR_ID}.xkw-dock-pc {
    grid-template-columns: auto auto auto auto auto 36px !important;
    max-width: none !important;
  }
  #${BAR_ID}.xkw-collapsed {
    display: flex !important;
    left: auto !important;
    right: 14px !important;
    width: 48px !important;
    height: 48px !important;
    padding: 0 !important;
    border-radius: 999px !important;
    align-items: center !important;
    justify-content: center !important;
    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
    border-color: rgba(147, 197, 253, 0.45) !important;
    box-shadow: 0 12px 28px rgba(37, 99, 235, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3) !important;
  }
  #${BAR_ID}.xkw-collapsed .xkw-dock-expanded { display: none !important; }
  #${BAR_ID}:not(.xkw-collapsed) .xkw-dock-expand-btn { display: none !important; }
  .xkw-dock-expand-btn {
    width: 48px !important;
    height: 48px !important;
    border: none !important;
    border-radius: 999px !important;
    background: transparent !important;
    color: #ffffff !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    cursor: pointer !important;
    padding: 0 !important;
    margin: 0 !important;
  }
  .xkw-dock-btn {
    min-width: 0 !important;
    height: 36px !important;
    padding: 0 11px !important;
    margin: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 6px !important;
    border: 1px solid rgba(255, 255, 255, 0.13) !important;
    border-radius: 10px !important;
    background: rgba(255, 255, 255, 0.08) !important;
    color: #f1f5f9 !important;
    font-size: 12.5px !important;
    font-weight: 600 !important;
    line-height: 1 !important;
    cursor: pointer !important;
    white-space: nowrap !important;
    font-variant-numeric: tabular-nums !important;
    transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease, filter 0.15s ease !important;
  }
  .xkw-dock-btn svg {
    width: 14px !important;
    height: 14px !important;
    flex-shrink: 0 !important;
    display: block !important;
  }
  .xkw-dock-btn:active { transform: scale(0.96) !important; }
  .xkw-dock-btn:hover { background: rgba(255, 255, 255, 0.16) !important; color: #ffffff !important; }
  .xkw-dock-btn.xkw-btn-primary {
    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
    border-color: rgba(147, 197, 253, 0.32) !important;
    color: #ffffff !important;
    box-shadow: 0 4px 14px rgba(37, 99, 235, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.2) !important;
  }
  .xkw-dock-btn.xkw-btn-primary:hover { filter: brightness(1.08) !important; }
  .xkw-dock-btn.xkw-btn-word {
    background: linear-gradient(135deg, #059669 0%, #0d9488 100%) !important;
    border-color: rgba(110, 231, 183, 0.32) !important;
    color: #ffffff !important;
    box-shadow: 0 4px 14px rgba(5, 150, 105, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.2) !important;
  }
  .xkw-dock-btn.xkw-btn-word:hover { filter: brightness(1.08) !important; }
  .xkw-dock-btn.xkw-btn-intercept.is-on {
    background: rgba(16, 185, 129, 0.16) !important;
    border-color: rgba(52, 211, 153, 0.38) !important;
    color: #a7f3d0 !important;
  }
  .xkw-dock-dot {
    width: 7px !important;
    height: 7px !important;
    border-radius: 999px !important;
    background: #64748b !important;
    flex-shrink: 0 !important;
  }
  .xkw-btn-intercept.is-on .xkw-dock-dot {
    background: #34d399 !important;
    box-shadow: 0 0 8px rgba(52, 211, 153, 0.85) !important;
  }
  .xkw-fab-badge {
    height: 18px !important;
    padding: 0 6px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    font-size: 10.5px !important;
    font-weight: 700 !important;
    line-height: 1 !important;
    background: rgba(255, 255, 255, 0.2) !important;
    border-radius: 999px !important;
  }
  .xkw-dock-collapse {
    width: 36px !important;
    padding: 0 !important;
    border-color: transparent !important;
    background: rgba(255, 255, 255, 0.05) !important;
    color: #cbd5e1 !important;
    font-size: 17px !important;
  }
  @media (min-width: 720px) {
    #${BAR_ID} {
      display: inline-flex !important;
      left: 50% !important;
      right: auto !important;
      bottom: 20px !important;
      transform: translateX(-50%) !important;
      max-width: none !important;
      padding: 6px !important;
      gap: 6px !important;
    }
    #${BAR_ID}.xkw-collapsed {
      left: auto !important;
      right: 76px !important;
      bottom: 20px !important;
      transform: none !important;
    }
    .xkw-dock-btn { padding: 0 13px !important; }
    .xkw-dock-collapse { width: 36px !important; padding: 0 !important; }
  }
  @media (max-width: 719px) {
    #${BAR_ID},
    #${BAR_ID}.xkw-dock-pc {
      grid-template-columns: minmax(0, 1fr) auto auto auto 36px !important;
      max-width: 460px !important;
    }
    .xkw-dock-btn { height: 38px !important; padding: 0 9px !important; font-size: 12px !important; }
    .xkw-dock-collapse { width: 36px !important; height: 38px !important; padding: 0 !important; }
    .xkw-btn-mobile-hide { display: none !important; }
  }
`;
  var ICON_STUDIO = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 1a2 2 0 0 0-2 2v2h2V3h6v2h2V3a2 2 0 0 0-2-2H5Zm-1 9h8v5H4v-5Zm1 1v3h6v-3H5ZM2 5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1V9h10v4h1a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H2Z"/></svg>';
  var ICON_DOCX = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.5L9.5 0H4Zm5 1.5L12.5 5H9.5a.5.5 0 0 1-.5-.5V1.5ZM4.6 7.5h1.2l.8 3.2.9-3.2h1l.9 3.2.8-3.2h1.2l-1.4 5h-1.1l-.9-3.1-.9 3.1H6l-1.4-5Z"/></svg>';
  var ICON_MOBILE = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.5 1A1.5 1.5 0 0 0 3 2.5v11A1.5 1.5 0 0 0 4.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 11.5 1h-7ZM8 12.25a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5Z"/></svg>';
  function startMobileAdCleaner() {
    const clean = () => {
      for (const selector of MOBILE_AD_SELECTORS) {
        document.querySelectorAll(selector).forEach((el) => el.remove());
      }
    };
    clean();
    const observer = new MutationObserver(clean);
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return () => observer.disconnect();
  }
  function mountMobileActionBar(options = {}, handlers = {}) {
    injectStyle(BAR_CSS, BAR_STYLE_ID);
    document.getElementById(BAR_ID)?.remove();
    const isLegacyPaper = typeof options?.questionCount === "number" && !options.host;
    const config = isLegacyPaper ? { questionCount: options.questionCount, host: "mobile" } : options;
    const questionCount = Number(config.questionCount) || 0;
    const isPc = config.host === "pc";
    let interceptEnabled = config.interceptEnabled !== false;
    const root = document.createElement("div");
    root.id = BAR_ID;
    if (isPc) root.classList.add("xkw-dock-pc");
    const expandBtn = document.createElement("button");
    expandBtn.type = "button";
    expandBtn.className = "xkw-dock-expand-btn";
    expandBtn.setAttribute("aria-label", "\u5C55\u5F00\u5DE5\u5177\u680F");
    expandBtn.innerHTML = ICON_STUDIO;
    expandBtn.addEventListener("click", () => root.classList.remove("xkw-collapsed"));
    const mainBtn = document.createElement("button");
    mainBtn.type = "button";
    mainBtn.className = "xkw-dock-btn xkw-btn-primary xkw-dock-expanded";
    mainBtn.innerHTML = ICON_STUDIO;
    const labelSpan = document.createElement("span");
    labelSpan.textContent = "\u6392\u7248\u9884\u89C8";
    mainBtn.append(labelSpan);
    if (questionCount > 0) {
      const badgeSpan = document.createElement("span");
      badgeSpan.className = "xkw-fab-badge";
      badgeSpan.textContent = String(questionCount);
      mainBtn.append(badgeSpan);
    }
    mainBtn.addEventListener("click", () => handlers.onOpenStudio?.());
    const wordBtn = document.createElement("button");
    wordBtn.type = "button";
    wordBtn.className = "xkw-dock-btn xkw-btn-word xkw-dock-expanded";
    wordBtn.innerHTML = `${ICON_DOCX}<span>DOCX</span>`;
    wordBtn.title = "\u5BFC\u51FA Word (.docx)";
    wordBtn.addEventListener("click", () => handlers.onExportWord?.());
    const mdBtn = document.createElement("button");
    mdBtn.type = "button";
    mdBtn.className = "xkw-dock-btn xkw-dock-expanded";
    mdBtn.textContent = "MD";
    mdBtn.title = "\u5BFC\u51FA Markdown";
    mdBtn.addEventListener("click", () => handlers.onExportMarkdown?.());
    const interceptBtn = document.createElement("button");
    interceptBtn.type = "button";
    interceptBtn.className = `xkw-dock-btn xkw-btn-intercept xkw-dock-expanded${interceptEnabled ? " is-on" : ""}`;
    const dot = document.createElement("span");
    dot.className = "xkw-dock-dot";
    const interceptLabel = document.createElement("span");
    interceptLabel.textContent = "\u63A5\u7BA1";
    interceptBtn.append(dot, interceptLabel);
    interceptBtn.title = "\u63A5\u7BA1\u539F\u751F\u4E0B\u8F7D\u6309\u94AE";
    interceptBtn.addEventListener("click", () => {
      interceptEnabled = !interceptEnabled;
      interceptBtn.classList.toggle("is-on", interceptEnabled);
      handlers.onToggleIntercept?.(interceptEnabled);
    });
    const collapseBtn = document.createElement("button");
    collapseBtn.type = "button";
    collapseBtn.className = "xkw-dock-btn xkw-dock-collapse xkw-dock-expanded";
    collapseBtn.setAttribute("aria-label", "\u6536\u8D77\u5DE5\u5177\u680F");
    collapseBtn.textContent = "\u2212";
    collapseBtn.addEventListener("click", () => root.classList.add("xkw-collapsed"));
    const elements = [expandBtn, mainBtn, wordBtn, mdBtn, interceptBtn];
    if (isPc && handlers.onOpenMobile) {
      const mobileBtn = document.createElement("button");
      mobileBtn.type = "button";
      mobileBtn.className = "xkw-dock-btn xkw-btn-mobile-hide xkw-dock-expanded";
      mobileBtn.innerHTML = `${ICON_MOBILE}<span>\u79FB\u52A8\u7248</span>`;
      mobileBtn.title = "\u524D\u5F80 mzujuan";
      mobileBtn.addEventListener("click", () => handlers.onOpenMobile?.());
      elements.push(mobileBtn);
    }
    elements.push(collapseBtn);
    root.append(...elements);
    document.body.appendChild(root);
    return root;
  }
  function unmountMobileActionBar() {
    document.getElementById(BAR_ID)?.remove();
  }

  // src/main.js
  var STUDIO_CLIENT_CODE = true ? '(() => {\n  // src/config/constants.js\n  var MOBILE_HOST = "mzujuan.xkw.com";\n  var MOBILE_ORIGIN = `https://${MOBILE_HOST}`;\n  var MOBILE_AD_SELECTORS = Object.freeze([\n    ".app-box",\n    ".default-app-box",\n    ".open-app-bar",\n    ".download-app-banner",\n    ".app-download-tip",\n    ".aside-pop.activity-btn",\n    ".ai-entry.fixed"\n  ]);\n  var FORMULA_MODES = Object.freeze([\n    { value: "native", label: "\\u539F\\u751F MathML" },\n    { value: "svg", label: "\\u77E2\\u91CF SVG" },\n    { value: "latex", label: "LaTeX \\u6E90\\u7801" }\n  ]);\n  var PRINT_MODES = Object.freeze([\n    { value: "q", label: "\\u4EC5\\u8BD5\\u9898" },\n    { value: "qa", label: "\\u8BD5\\u9898\\u4E0E\\u7B54\\u6848\\u89E3\\u6790" },\n    { value: "qe", label: "\\u7B54\\u6848\\u89E3\\u6790\\u9644\\u672B\\u5C3E" },\n    { value: "a", label: "\\u4EC5\\u7B54\\u6848\\u4E0E\\u89E3\\u6790" }\n  ]);\n  var FONT_OPTIONS = Object.freeze([\n    { value: \'"Times New Roman", SimSun, "Songti SC", serif\', label: "\\u5B8B\\u4F53 + \\u65B0\\u7F57\\u9A6C" },\n    { value: \'SimSun, "Songti SC", serif\', label: "\\u5B8B\\u4F53" },\n    { value: \'"Microsoft YaHei", "PingFang SC", sans-serif\', label: "\\u5FAE\\u8F6F\\u96C5\\u9ED1" },\n    { value: \'SimHei, "PingFang SC", sans-serif\', label: "\\u9ED1\\u4F53" },\n    { value: \'KaiTi, "Songti SC", serif\', label: "\\u6977\\u4F53" },\n    { value: \'FangSong, "Songti SC", serif\', label: "\\u4EFF\\u5B8B" },\n    { value: \'"Noto Serif SC", "Times New Roman", serif\', label: "\\u601D\\u6E90\\u5B8B\\u4F53" },\n    { value: \'"Noto Sans SC", "PingFang SC", sans-serif\', label: "\\u601D\\u6E90\\u9ED1\\u4F53" }\n  ]);\n  var SIZE_OPTIONS = Object.freeze([\n    "14px",\n    "15px",\n    "16px",\n    "17px",\n    "18px",\n    "20px",\n    "22px"\n  ]);\n  var LINE_HEIGHT_OPTIONS = Object.freeze([\n    { value: "1.2", label: "1.2" },\n    { value: "1.35", label: "1.35" },\n    { value: "1.5", label: "1.5" },\n    { value: "1.75", label: "1.75" },\n    { value: "2", label: "2.0" }\n  ]);\n  var LAYOUT_PRESETS = Object.freeze({\n    exam: {\n      label: "\\u8003\\u8BD5\\u6807\\u51C6",\n      settings: {\n        font: \'"Times New Roman", SimSun, "Songti SC", serif\',\n        size: "16px",\n        lineHeight: "1.5",\n        titleSize: "24px",\n        pageFont: \'"Times New Roman", SimSun, "Songti SC", serif\',\n        pageSize: "12px",\n        pageBold: true,\n        showPageNumber: true,\n        pageMargins: "18,15,22,15",\n        questionSpacing: "10",\n        paragraphSpacing: "8",\n        contentAlign: "left",\n        numberGap: "0.55",\n        answerRowHeight: "1.8",\n        pageGap: "20",\n        previewLayout: "double",\n        previewZoom: "auto"\n      }\n    },\n    "word-normal": {\n      label: "Word \\u666E\\u901A",\n      settings: { pageMargins: "25.4,25.4,25.4,25.4" }\n    },\n    "word-narrow": {\n      label: "Word \\u7A84",\n      settings: { pageMargins: "12.7,12.7,12.7,12.7" }\n    },\n    "word-moderate": {\n      label: "Word \\u9002\\u4E2D",\n      settings: { pageMargins: "25.4,19.05,25.4,19.05" }\n    },\n    compact: {\n      label: "\\u7D27\\u51D1\\u7701\\u7EB8",\n      settings: {\n        pageMargins: "12,12,16,12",\n        questionSpacing: "4",\n        paragraphSpacing: "4",\n        lineHeight: "1.35"\n      }\n    },\n    "word-wide": {\n      label: "Word \\u5BBD",\n      settings: { pageMargins: "25.4,50.8,25.4,50.8" }\n    }\n  });\n  var DEFAULT_SETTINGS = Object.freeze({\n    mode: "q",\n    formulaMode: "native",\n    font: \'"Times New Roman", SimSun, "Songti SC", serif\',\n    size: "16px",\n    lineHeight: "1.5",\n    title: "",\n    titleSize: "24px",\n    pageFont: \'"Times New Roman", SimSun, "Songti SC", serif\',\n    pageSize: "12px",\n    pageBold: true,\n    showPageNumber: true,\n    pageMargins: "18,15,22,15",\n    layoutPreset: "exam",\n    questionSpacing: "10",\n    previewLayout: "double",\n    previewZoom: "auto",\n    paragraphSpacing: "8",\n    contentAlign: "left",\n    numberGap: "0.55",\n    answerRowHeight: "1.8",\n    pageGap: "20",\n    editorPanelWidth: "340",\n    editorPanelTab: "document",\n    editorOpen: true,\n    includeParse: true,\n    autoRedirectMobile: false,\n    interceptNativeDownload: true,\n    interceptAction: "studio"\n  });\n  var PERSISTABLE_SETTING_KEYS = Object.freeze([\n    "mode",\n    "formulaMode",\n    "font",\n    "size",\n    "lineHeight",\n    "titleSize",\n    "pageFont",\n    "pageSize",\n    "pageBold",\n    "showPageNumber",\n    "pageMargins",\n    "layoutPreset",\n    "questionSpacing",\n    "previewLayout",\n    "previewZoom",\n    "paragraphSpacing",\n    "contentAlign",\n    "numberGap",\n    "answerRowHeight",\n    "pageGap",\n    "editorPanelWidth",\n    "editorPanelTab",\n    "editorOpen",\n    "includeParse",\n    "autoRedirectMobile",\n    "interceptNativeDownload",\n    "interceptAction"\n  ]);\n\n  // src/preview/pagination.js\n  var OVERFLOW_TOLERANCE = 0.75;\n  function applyCjkLatinSpacing(root) {\n    const cjkRegex = /[\\u3400-\\u9fff\\uf900-\\ufaff]/;\n    const containers = root.querySelectorAll(".xkw-question-body, .xkw-answer-item, .xkw-section-title");\n    containers.forEach((container) => {\n      const textNodes = [];\n      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {\n        acceptNode(node) {\n          const parent = node.parentElement;\n          if (!parent || !node.textContent || !/[A-Za-z]/.test(node.textContent) || !cjkRegex.test(node.textContent)) {\n            return NodeFilter.FILTER_REJECT;\n          }\n          return parent.closest("script, style, svg, math, code, pre, .zh-latin-gap") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;\n        }\n      });\n      let current;\n      while (current = walker.nextNode()) {\n        textNodes.push(current);\n      }\n      textNodes.forEach((textNode) => {\n        const raw = textNode.textContent;\n        const marked = raw.replace(/([\\u3400-\\u9fff\\uf900-\\ufaff])(?=[A-Za-z])/g, "$1\\0").replace(/([A-Za-z])(?=[\\u3400-\\u9fff\\uf900-\\ufaff])/g, "$1\\0");\n        if (marked === raw) return;\n        const frag = document.createDocumentFragment();\n        marked.split("\\0").forEach((part, idx, arr) => {\n          if (part) frag.appendChild(document.createTextNode(part));\n          if (idx < arr.length - 1) {\n            const gap = document.createElement("span");\n            gap.className = "zh-latin-gap";\n            gap.setAttribute("aria-hidden", "true");\n            frag.appendChild(gap);\n          }\n        });\n        textNode.replaceWith(frag);\n      });\n    });\n  }\n  function scaleFormulaSvgs(root, bodySizePx) {\n    const ratio = Math.max(0.75, Math.min(2.2, (Number(bodySizePx) || 16) / 14));\n    root.querySelectorAll("img.xkw-formula-svg").forEach((img) => {\n      const baseW = Number(img.dataset.baseWidth) || img.naturalWidth || Number(img.getAttribute("width")) || 0;\n      const baseH = Number(img.dataset.baseHeight) || img.naturalHeight || Number(img.getAttribute("height")) || 0;\n      if (baseW > 0 && baseH > 0) {\n        img.dataset.baseWidth = String(baseW);\n        img.dataset.baseHeight = String(baseH);\n        img.style.width = `${(baseW * ratio).toFixed(2)}px`;\n        img.style.height = `${(baseH * ratio).toFixed(2)}px`;\n      }\n    });\n  }\n  function createPageNode() {\n    const shell = document.createElement("div");\n    shell.className = "paper-shell";\n    const paper = document.createElement("div");\n    paper.className = "paper";\n    const content = document.createElement("div");\n    content.className = "paper-content";\n    const footer = document.createElement("div");\n    footer.className = "paper-footer";\n    paper.append(content, footer);\n    shell.appendChild(paper);\n    return { shell, paper, content, footer };\n  }\n  function nodeOverflows(node, contentEl) {\n    const contentRect = contentEl.getBoundingClientRect();\n    const nodeRect = node.getBoundingClientRect();\n    return nodeRect.bottom > contentRect.bottom + OVERFLOW_TOLERANCE;\n  }\n  function findSplitElement(wrapper, pageBottom) {\n    const candidates = wrapper.querySelectorAll(\n      ".xkw-line, p, tr, .xkw-answer-row, .xkw-parse-row, .xkw-answer-space, .xkw-explain"\n    );\n    let firstOverflow = null;\n    for (const el of candidates) {\n      const rect = el.getBoundingClientRect();\n      if (rect.height <= 0) continue;\n      if (rect.bottom > pageBottom + OVERFLOW_TOLERANCE) {\n        firstOverflow = el;\n        if (el.classList.contains("xkw-line") || el.tagName === "TR" || el.tagName === "P") {\n          return el;\n        }\n      }\n    }\n    return firstOverflow;\n  }\n  function splitWrapperAtElement(wrapper, splitEl) {\n    const wrapperRect = wrapper.getBoundingClientRect();\n    const splitRect = splitEl.getBoundingClientRect();\n    if (splitRect.top <= wrapperRect.top + 4) {\n      return null;\n    }\n    const range = document.createRange();\n    range.setStartBefore(splitEl);\n    range.setEndAfter(wrapper.lastChild);\n    const extracted = range.extractContents();\n    if (!extracted.textContent.trim() && !extracted.querySelector("img, math, .xkw-answer-space")) {\n      return null;\n    }\n    const nextWrapper = document.createElement("div");\n    nextWrapper.className = wrapper.className;\n    nextWrapper.classList.add("q-wrapper-continued");\n    if (wrapper.dataset.blockId) nextWrapper.dataset.blockId = wrapper.dataset.blockId;\n    if (wrapper.dataset.blockLabel) nextWrapper.dataset.blockLabel = wrapper.dataset.blockLabel;\n    nextWrapper.tabIndex = 0;\n    nextWrapper.appendChild(extracted);\n    return nextWrapper;\n  }\n  function paginateDocument({ sourceRoot, paperContainer, blockEdits = {}, onPageCount }) {\n    paperContainer.innerHTML = "";\n    const pages = [];\n    const appendNewPage = () => {\n      const page = createPageNode();\n      paperContainer.appendChild(page.shell);\n      pages.push(page);\n      return page;\n    };\n    let currentPage = appendNewPage();\n    const queue = Array.from(sourceRoot.children).map((el) => el.cloneNode(true));\n    let iterations = 0;\n    const maxIterations = Math.max(400, queue.length * 16);\n    while (queue.length > 0 && iterations < maxIterations) {\n      iterations += 1;\n      const block = queue.shift();\n      const blockId = block.dataset?.blockId || "";\n      const edit = blockId ? blockEdits[blockId] : null;\n      if (edit?.lines > 0 && !block.querySelector(".xkw-answer-space")) {\n        const space = document.createElement("div");\n        space.className = "xkw-answer-space";\n        space.style.setProperty("--answer-lines", String(edit.lines));\n        block.appendChild(space);\n      }\n      if (edit?.breakBefore && currentPage.content.children.length > 0) {\n        const marker = document.createElement("div");\n        marker.className = "manual-break-badge";\n        marker.textContent = "\\u2193 \\u624B\\u52A8\\u5206\\u9875 \\u2193";\n        currentPage.content.appendChild(marker);\n        currentPage = appendNewPage();\n      }\n      currentPage.content.appendChild(block);\n      if (nodeOverflows(block, currentPage.content)) {\n        const contentHeight = currentPage.content.getBoundingClientRect().height;\n        const blockHeight = block.getBoundingClientRect().height;\n        const shouldSplitInPlace = block.classList.contains("q-wrapper") && blockHeight > contentHeight * 0.65 && currentPage.content.children.length > 1;\n        if (shouldSplitInPlace) {\n          const pageBottom = currentPage.content.getBoundingClientRect().bottom;\n          const splitTarget = findSplitElement(block, pageBottom);\n          if (splitTarget && splitTarget !== block) {\n            const remainder = splitWrapperAtElement(block, splitTarget);\n            if (remainder) {\n              queue.unshift(remainder);\n            } else {\n              currentPage.content.removeChild(block);\n              currentPage = appendNewPage();\n              currentPage.content.appendChild(block);\n            }\n          } else {\n            currentPage.content.removeChild(block);\n            currentPage = appendNewPage();\n            currentPage.content.appendChild(block);\n          }\n        } else if (currentPage.content.children.length > 1) {\n          currentPage.content.removeChild(block);\n          currentPage = appendNewPage();\n          currentPage.content.appendChild(block);\n        }\n        const splitDepth = Number(block.dataset?.splitDepth || 0);\n        if (nodeOverflows(block, currentPage.content) && block.classList.contains("q-wrapper") && splitDepth < 12) {\n          const pageBottom = currentPage.content.getBoundingClientRect().bottom;\n          const splitTarget = findSplitElement(block, pageBottom);\n          if (splitTarget && splitTarget !== block) {\n            const remainder = splitWrapperAtElement(block, splitTarget);\n            if (remainder) {\n              remainder.dataset.splitDepth = String(splitDepth + 1);\n              queue.unshift(remainder);\n            }\n          }\n        }\n      }\n      if (edit?.breakAfter && queue.length > 0) {\n        const marker = document.createElement("div");\n        marker.className = "manual-break-badge";\n        marker.textContent = "\\u2193 \\u624B\\u52A8\\u5206\\u9875 \\u2193";\n        currentPage.content.appendChild(marker);\n        currentPage = appendNewPage();\n      }\n    }\n    const total = pages.length;\n    pages.forEach((page, idx) => {\n      page.footer.textContent = `\\u7B2C ${idx + 1} \\u9875 / \\u5171 ${total} \\u9875`;\n    });\n    onPageCount?.(total);\n    return pages;\n  }\n\n  // src/preview/studio-client.js\n  var PAPER_WIDTH_PX = 210 * (96 / 25.4);\n  var PAPER_HEIGHT_PX = 297 * (96 / 25.4);\n  var ZOOM_STEPS = [0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];\n  function bootstrapStudio() {\n    const stateNode = document.getElementById("xkw-studio-state");\n    if (!stateNode) return;\n    const initialState = JSON.parse(stateNode.textContent || "{}");\n    const settings = { ...initialState.settings || {} };\n    const blockEdits = { ...settings.documentEdits || {} };\n    const sourceContent = document.getElementById("source-content");\n    const paperContainer = document.getElementById("paper-container");\n    const pageViewport = document.getElementById("page-viewport");\n    const pageCountEl = document.getElementById("preview-page-count");\n    const zoomValueEl = document.getElementById("zoom-value");\n    const editorToggleBtn = document.getElementById("editor-toggle");\n    const editorResizeHandle = document.getElementById("editor-resize-handle");\n    const questionToolbar = document.getElementById("question-float-toolbar");\n    const questionLabelEl = document.getElementById("question-toolbar-label");\n    const questionLineCountEl = document.getElementById("question-line-count");\n    let activeBlockId = "";\n    let currentScale = 1;\n    let saveTimer = 0;\n    let renderFrame = 0;\n    function notifyHost(payload) {\n      window.parent.postMessage(payload, "*");\n    }\n    function scheduleSave() {\n      clearTimeout(saveTimer);\n      saveTimer = setTimeout(() => {\n        notifyHost({\n          type: "xkw:saveSettings",\n          settings: { ...settings, documentEdits: blockEdits }\n        });\n      }, 220);\n    }\n    function requestRebuild() {\n      notifyHost({\n        type: "xkw:rebuild",\n        settings: { ...settings, documentEdits: blockEdits }\n      });\n    }\n    function applyCssVars() {\n      const root = document.documentElement.style;\n      const [top, right, bottom, left] = String(settings.pageMargins || "18,15,22,15").split(",").map((val) => Math.max(8, Math.min(55, Number(val) || 15)));\n      root.setProperty("--doc-font", settings.font);\n      root.setProperty("--doc-size", settings.size);\n      root.setProperty("--doc-line-height", String(settings.lineHeight));\n      root.setProperty("--title-size", settings.titleSize);\n      root.setProperty("--margin-top", `${top}mm`);\n      root.setProperty("--margin-right", `${right}mm`);\n      root.setProperty("--margin-bottom", `${bottom}mm`);\n      root.setProperty("--margin-left", `${left}mm`);\n      root.setProperty("--question-spacing", `${Number(settings.questionSpacing) || 10}px`);\n      root.setProperty("--paragraph-spacing", `${Number(settings.paragraphSpacing) || 8}px`);\n      root.setProperty("--number-gap", `${Number(settings.numberGap) || 0.55}em`);\n      root.setProperty("--content-align", settings.contentAlign === "justify" ? "justify" : "left");\n      root.setProperty("--answer-row-height", `${Number(settings.answerRowHeight) || 1.8}em`);\n      root.setProperty("--page-gap", `${Number(settings.pageGap) || 20}px`);\n      root.setProperty("--page-font", settings.pageFont || settings.font);\n      root.setProperty("--page-size", settings.pageSize || "12px");\n      root.setProperty("--page-weight", settings.pageBold ? "700" : "400");\n      root.setProperty("--editor-width", `${Math.max(280, Math.min(520, Number(settings.editorPanelWidth) || 340))}px`);\n      document.body.classList.toggle("hide-page-numbers", !settings.showPageNumber);\n      const titleNode = sourceContent.querySelector(\'[data-document-title="true"]\');\n      if (titleNode) {\n        titleNode.textContent = settings.title || "";\n        titleNode.style.display = settings.title ? "" : "none";\n      }\n      scaleFormulaSvgs(sourceContent, parseFloat(settings.size) || 16);\n    }\n    function computeAutoScale() {\n      const isNarrow = window.innerWidth <= 820;\n      const horizontalPad = isNarrow ? 20 : 48;\n      const viewportWidth = Math.max(260, pageViewport.clientWidth - horizontalPad);\n      const gap = Number(settings.pageGap) || 20;\n      const columns = settings.previewLayout === "double" && viewportWidth > 760 ? 2 : 1;\n      const needed = columns * PAPER_WIDTH_PX + (columns - 1) * gap;\n      return Math.max(0.28, Math.min(1.25, viewportWidth / needed));\n    }\n    function applyViewScale() {\n      const isSingle = settings.previewLayout === "single";\n      paperContainer.classList.toggle("layout-single", isSingle);\n      document.querySelectorAll("[data-layout]").forEach((btn) => {\n        btn.classList.toggle("active", btn.dataset.layout === settings.previewLayout);\n      });\n      currentScale = settings.previewZoom === "auto" ? computeAutoScale() : Math.max(0.3, Math.min(2, Number(settings.previewZoom) || 1));\n      if (zoomValueEl) {\n        zoomValueEl.textContent = settings.previewZoom === "auto" ? `\\u81EA\\u52A8 ${Math.round(currentScale * 100)}%` : `${Math.round(currentScale * 100)}%`;\n      }\n      const scaledW = `${(PAPER_WIDTH_PX * currentScale).toFixed(1)}px`;\n      const scaledH = `${(PAPER_HEIGHT_PX * currentScale).toFixed(1)}px`;\n      paperContainer.querySelectorAll(".paper-shell").forEach((shell) => {\n        shell.style.width = scaledW;\n        shell.style.height = scaledH;\n        const paper = shell.querySelector(".paper");\n        if (paper) {\n          paper.style.transform = `scale(${currentScale})`;\n        }\n      });\n      positionQuestionToolbar();\n    }\n    function renderPages() {\n      applyCssVars();\n      paginateDocument({\n        sourceRoot: sourceContent,\n        paperContainer,\n        blockEdits,\n        onPageCount(total) {\n          if (pageCountEl) pageCountEl.textContent = `\\u5171 ${total} \\u9875`;\n        }\n      });\n      scaleFormulaSvgs(paperContainer, parseFloat(settings.size) || 16);\n      bindQuestionInteractions();\n      applyViewScale();\n    }\n    function scheduleRender() {\n      cancelAnimationFrame(renderFrame);\n      renderFrame = requestAnimationFrame(renderPages);\n    }\n    function hideQuestionToolbar() {\n      activeBlockId = "";\n      questionToolbar.classList.remove("visible");\n      paperContainer.querySelectorAll(".q-wrapper.active-block").forEach((el) => el.classList.remove("active-block"));\n    }\n    function updateQuestionToolbarState() {\n      if (!activeBlockId) {\n        questionToolbar.classList.remove("visible");\n        return;\n      }\n      const edit = blockEdits[activeBlockId] || { lines: 0, breakBefore: false, breakAfter: false };\n      const block = paperContainer.querySelector(`.q-wrapper[data-block-id="${CSS.escape(activeBlockId)}"]`);\n      if (!block) {\n        hideQuestionToolbar();\n        return;\n      }\n      questionLabelEl.textContent = block.dataset.blockLabel || activeBlockId;\n      questionLineCountEl.textContent = `${edit.lines || 0} \\u884C`;\n      questionToolbar.querySelector(\'[data-qaction="break-before"]\')?.classList.toggle("active", Boolean(edit.breakBefore));\n      questionToolbar.querySelector(\'[data-qaction="break-after"]\')?.classList.toggle("active", Boolean(edit.breakAfter));\n      questionToolbar.classList.add("visible");\n      positionQuestionToolbar();\n    }\n    function positionQuestionToolbar() {\n      if (!activeBlockId || !questionToolbar.classList.contains("visible")) return;\n      const block = paperContainer.querySelector(`.q-wrapper[data-block-id="${CSS.escape(activeBlockId)}"]`);\n      if (!block) return;\n      const rect = block.getBoundingClientRect();\n      const tbRect = questionToolbar.getBoundingClientRect();\n      const top = Math.max(58, rect.top - tbRect.height - 8);\n      const left = Math.max(12, Math.min(window.innerWidth - tbRect.width - 12, rect.left));\n      questionToolbar.style.top = `${top}px`;\n      questionToolbar.style.left = `${left}px`;\n    }\n    function bindQuestionInteractions() {\n      paperContainer.querySelectorAll(".q-wrapper").forEach((wrapper) => {\n        const id = wrapper.dataset.blockId || "";\n        if (id && id === activeBlockId) wrapper.classList.add("active-block");\n        wrapper.addEventListener("click", (event) => {\n          event.stopPropagation();\n          paperContainer.querySelectorAll(".q-wrapper.active-block").forEach((el) => el.classList.remove("active-block"));\n          activeBlockId = id;\n          paperContainer.querySelectorAll(`.q-wrapper[data-block-id="${CSS.escape(id)}"]`).forEach((el) => el.classList.add("active-block"));\n          updateQuestionToolbarState();\n        });\n      });\n    }\n    function mutateActiveBlock(action) {\n      if (!activeBlockId) return;\n      const edit = {\n        lines: 0,\n        breakBefore: false,\n        breakAfter: false,\n        ...blockEdits[activeBlockId] || {}\n      };\n      if (action === "add-line") edit.lines = Math.min(24, edit.lines + 1);\n      if (action === "add-4") edit.lines = Math.min(24, edit.lines + 4);\n      if (action === "remove-line") edit.lines = Math.max(0, edit.lines - 1);\n      if (action === "break-before") edit.breakBefore = !edit.breakBefore;\n      if (action === "break-after") edit.breakAfter = !edit.breakAfter;\n      if (action === "clear") {\n        delete blockEdits[activeBlockId];\n      } else {\n        blockEdits[activeBlockId] = edit;\n      }\n      scheduleSave();\n      renderPages();\n      updateQuestionToolbarState();\n    }\n    function setEditorTab(tab) {\n      settings.editorPanelTab = tab;\n      document.querySelectorAll("[data-editor-tab]").forEach((btn) => {\n        btn.classList.toggle("active", btn.dataset.editorTab === tab);\n      });\n      document.querySelectorAll("[data-editor-pane]").forEach((pane) => {\n        pane.hidden = pane.dataset.editorPane !== tab;\n      });\n      scheduleSave();\n    }\n    function setEditorOpen(open) {\n      settings.editorOpen = Boolean(open);\n      document.body.classList.toggle("editor-open", settings.editorOpen);\n      editorToggleBtn?.classList.toggle("active", settings.editorOpen);\n      applyViewScale();\n      scheduleSave();\n    }\n    function syncControlsFromSettings() {\n      const [top, right, bottom, left] = String(settings.pageMargins || "18,15,22,15").split(",");\n      const map = {\n        "setting-mode": settings.mode,\n        "setting-formula-mode": settings.formulaMode,\n        "setting-title": settings.title,\n        "setting-title-size": settings.titleSize,\n        "setting-spacing": settings.questionSpacing,\n        "setting-font": settings.font,\n        "setting-size": settings.size,\n        "setting-line-height": settings.lineHeight,\n        "setting-paragraph-spacing": settings.paragraphSpacing,\n        "setting-align": settings.contentAlign,\n        "setting-number-gap": settings.numberGap,\n        "setting-margin-top": top || "18",\n        "setting-margin-right": right || "15",\n        "setting-margin-bottom": bottom || "22",\n        "setting-margin-left": left || "15",\n        "setting-answer-row-height": settings.answerRowHeight,\n        "setting-page-gap": settings.pageGap,\n        "setting-page-font": settings.pageFont,\n        "setting-page-size": settings.pageSize,\n        "setting-intercept-action": settings.interceptAction || "studio"\n      };\n      for (const [id, val] of Object.entries(map)) {\n        const el = document.getElementById(id);\n        if (el) el.value = String(val ?? "");\n      }\n      const chkParse = document.getElementById("setting-include-parse");\n      if (chkParse) chkParse.checked = settings.includeParse !== false;\n      const chkPageNum = document.getElementById("setting-page-number");\n      if (chkPageNum) chkPageNum.checked = settings.showPageNumber !== false;\n      const chkPageBold = document.getElementById("setting-page-bold");\n      if (chkPageBold) chkPageBold.checked = Boolean(settings.pageBold);\n      const chkIntercept = document.getElementById("setting-intercept-download");\n      if (chkIntercept) chkIntercept.checked = settings.interceptNativeDownload !== false;\n      document.querySelectorAll("[data-layout-preset]").forEach((btn) => {\n        btn.classList.toggle("active", btn.dataset.layoutPreset === settings.layoutPreset);\n      });\n    }\n    function bindControls() {\n      document.querySelectorAll("[data-layout]").forEach((btn) => {\n        btn.addEventListener("click", () => {\n          settings.previewLayout = btn.dataset.layout;\n          applyViewScale();\n          scheduleSave();\n        });\n      });\n      document.querySelectorAll("[data-zoom]").forEach((btn) => {\n        btn.addEventListener("click", () => {\n          const action = btn.dataset.zoom;\n          if (action === "auto") {\n            settings.previewZoom = "auto";\n          } else {\n            const idx = ZOOM_STEPS.findIndex((step) => step >= currentScale - 0.01);\n            const nextIdx = action === "in" ? Math.min(ZOOM_STEPS.length - 1, (idx === -1 ? ZOOM_STEPS.length - 1 : idx) + 1) : Math.max(0, (idx === -1 ? ZOOM_STEPS.length - 1 : idx) - 1);\n            settings.previewZoom = String(ZOOM_STEPS[nextIdx]);\n          }\n          applyViewScale();\n          scheduleSave();\n        });\n      });\n      pageViewport.addEventListener(\n        "wheel",\n        (event) => {\n          if (!event.ctrlKey && !event.metaKey) return;\n          event.preventDefault();\n          const delta = event.deltaY < 0 ? 0.08 : -0.08;\n          const next = Math.max(0.35, Math.min(2, currentScale + delta));\n          settings.previewZoom = next.toFixed(2);\n          applyViewScale();\n          scheduleSave();\n        },\n        { passive: false }\n      );\n      pageViewport.addEventListener("scroll", positionQuestionToolbar);\n      pageViewport.addEventListener("click", () => hideQuestionToolbar());\n      window.addEventListener("resize", applyViewScale);\n      editorToggleBtn?.addEventListener("click", () => setEditorOpen(!settings.editorOpen));\n      document.getElementById("editor-close")?.addEventListener("click", () => setEditorOpen(false));\n      document.getElementById("editor-backdrop")?.addEventListener("click", () => setEditorOpen(false));\n      document.getElementById("btn-print")?.addEventListener("click", () => window.print());\n      document.getElementById("btn-close")?.addEventListener("click", () => notifyHost({ type: "xkw:close" }));\n      const exportActions = [\n        ["btn-export-word", "xkw:exportWord"],\n        ["panel-export-word", "xkw:exportWord"],\n        ["panel-copy-word", "xkw:copyWord"],\n        ["btn-export-md", "xkw:exportMarkdown"],\n        ["panel-export-md", "xkw:exportMarkdown"],\n        ["panel-copy-md", "xkw:copyMarkdown"]\n      ];\n      exportActions.forEach(([id, msgType]) => {\n        document.getElementById(id)?.addEventListener("click", () => {\n          notifyHost({ type: msgType, settings: { ...settings, documentEdits: blockEdits } });\n        });\n      });\n      document.querySelectorAll("[data-editor-tab]").forEach((btn) => {\n        btn.addEventListener("click", () => setEditorTab(btn.dataset.editorTab));\n      });\n      questionToolbar.querySelectorAll("[data-qaction]").forEach((btn) => {\n        btn.addEventListener("click", (event) => {\n          event.stopPropagation();\n          mutateActiveBlock(btn.dataset.qaction);\n        });\n      });\n      const rebuildIds = ["setting-mode", "setting-formula-mode", "setting-include-parse"];\n      rebuildIds.forEach((id) => {\n        document.getElementById(id)?.addEventListener("change", (event) => {\n          const el = event.target;\n          if (id === "setting-mode") settings.mode = el.value;\n          if (id === "setting-formula-mode") settings.formulaMode = el.value;\n          if (id === "setting-include-parse") settings.includeParse = el.checked;\n          requestRebuild();\n        });\n      });\n      const liveBindings = [\n        ["setting-title", "title", "input"],\n        ["setting-title-size", "titleSize", "change"],\n        ["setting-spacing", "questionSpacing", "input"],\n        ["setting-font", "font", "change"],\n        ["setting-size", "size", "change"],\n        ["setting-line-height", "lineHeight", "change"],\n        ["setting-paragraph-spacing", "paragraphSpacing", "input"],\n        ["setting-align", "contentAlign", "change"],\n        ["setting-number-gap", "numberGap", "input"],\n        ["setting-answer-row-height", "answerRowHeight", "input"],\n        ["setting-page-gap", "pageGap", "input"],\n        ["setting-page-font", "pageFont", "change"],\n        ["setting-page-size", "pageSize", "change"]\n      ];\n      liveBindings.forEach(([id, key, eventName]) => {\n        document.getElementById(id)?.addEventListener(eventName, (event) => {\n          settings[key] = event.target.value;\n          scheduleSave();\n          scheduleRender();\n        });\n      });\n      const marginIds = ["setting-margin-top", "setting-margin-right", "setting-margin-bottom", "setting-margin-left"];\n      marginIds.forEach((id) => {\n        document.getElementById(id)?.addEventListener("input", () => {\n          settings.pageMargins = marginIds.map((mId) => document.getElementById(mId)?.value || "15").join(",");\n          settings.layoutPreset = "custom";\n          scheduleSave();\n          scheduleRender();\n        });\n      });\n      document.getElementById("setting-page-number")?.addEventListener("change", (event) => {\n        settings.showPageNumber = event.target.checked;\n        applyCssVars();\n        scheduleSave();\n      });\n      document.getElementById("setting-page-bold")?.addEventListener("change", (event) => {\n        settings.pageBold = event.target.checked;\n        applyCssVars();\n        scheduleSave();\n      });\n      document.getElementById("setting-intercept-download")?.addEventListener("change", (event) => {\n        settings.interceptNativeDownload = event.target.checked;\n        scheduleSave();\n      });\n      document.getElementById("setting-intercept-action")?.addEventListener("change", (event) => {\n        settings.interceptAction = event.target.value === "docx" ? "docx" : "studio";\n        scheduleSave();\n      });\n      document.querySelectorAll("[data-layout-preset]").forEach((btn) => {\n        btn.addEventListener("click", () => {\n          const key = btn.dataset.layoutPreset;\n          const preset = LAYOUT_PRESETS[key];\n          if (!preset) return;\n          Object.assign(settings, preset.settings, { layoutPreset: key });\n          syncControlsFromSettings();\n          scheduleSave();\n          scheduleRender();\n        });\n      });\n      document.getElementById("editor-reset")?.addEventListener("click", () => {\n        Object.assign(settings, LAYOUT_PRESETS.exam.settings, { layoutPreset: "exam" });\n        syncControlsFromSettings();\n        scheduleSave();\n        scheduleRender();\n      });\n      let dragging = false;\n      editorResizeHandle?.addEventListener("mousedown", (event) => {\n        event.preventDefault();\n        dragging = true;\n      });\n      window.addEventListener("mousemove", (event) => {\n        if (!dragging) return;\n        const width = Math.max(280, Math.min(520, window.innerWidth - event.clientX));\n        settings.editorPanelWidth = String(Math.round(width));\n        document.documentElement.style.setProperty("--editor-width", `${Math.round(width)}px`);\n        applyViewScale();\n      });\n      window.addEventListener("mouseup", () => {\n        if (!dragging) return;\n        dragging = false;\n        scheduleSave();\n      });\n    }\n    applyCjkLatinSpacing(sourceContent);\n    syncControlsFromSettings();\n    bindControls();\n    setEditorTab(settings.editorPanelTab || "document");\n    setEditorOpen(window.innerWidth > 900 && settings.editorOpen !== false);\n    renderPages();\n    const imgs = Array.from(sourceContent.querySelectorAll("img"));\n    let pending = imgs.filter((img) => !img.complete).length;\n    if (pending > 0) {\n      const onSettled = () => {\n        pending -= 1;\n        if (pending <= 0) scheduleRender();\n      };\n      imgs.forEach((img) => {\n        if (!img.complete) {\n          img.addEventListener("load", onSettled, { once: true });\n          img.addEventListener("error", onSettled, { once: true });\n        }\n      });\n    }\n  }\n  if (document.readyState === "loading") {\n    document.addEventListener("DOMContentLoaded", bootstrapStudio);\n  } else {\n    bootstrapStudio();\n  }\n})();\n' : "";
  function bootstrapStudioApp(hostMode) {
    const isMobile = hostMode === "mobile";
    const stopAdCleaner = isMobile ? startMobileAdCleaner() : () => {
    };
    const previewController = new PreviewOverlayController(STUDIO_CLIENT_CODE);
    let isExportingDocx = false;
    let isResolvingPaper = false;
    const resolvePaper = async () => {
      if (isResolvingPaper) {
        showToast("\u6B63\u5728\u52A0\u8F7D\u8BD5\u5377\u6570\u636E\u2026");
        return null;
      }
      const quick = isMobile ? crawlCurrentMobilePaper(window, document) : null;
      if (quick && quick.questionCount > 0 && quick.source !== "dom-fallback") {
        return quick;
      }
      isResolvingPaper = true;
      showToast("\u6B63\u5728\u901A\u8FC7\u534F\u8BAE\u83B7\u53D6\u5B8C\u6574\u8BD5\u5377\u2026", 1e4);
      try {
        const resolved = await resolveCurrentPaperMultiStrategy(window, document);
        if (!resolved || !resolved.questionCount) {
          showToast("\u672A\u68C0\u6D4B\u5230\u8BD5\u5377\u6570\u636E");
          return null;
        }
        if (resolved.protocolWarning === "WAF_SLIDER_REQUIRED") {
          showToast("\u534F\u8BAE\u6682\u9700\u9A8C\u8BC1\uFF0C\u70B9\u300C\u79FB\u52A8\u7248\u300D\u53EF\u7A33\u5B9A\u83B7\u53D6\u5B8C\u6574\u539F\u751F\u516C\u5F0F\u4E0E\u89E3\u6790", 4e3);
        } else {
          hideToast();
        }
        return resolved;
      } catch (err) {
        showToast(err?.message || "\u52A0\u8F7D\u8BD5\u5377\u5931\u8D25", 3600);
        return null;
      } finally {
        isResolvingPaper = false;
      }
    };
    const openStudio = async () => {
      const paper = await resolvePaper();
      if (!paper) return;
      previewController.open(paper);
    };
    const exportWord = async () => {
      if (isExportingDocx) {
        showToast("\u6B63\u5728\u751F\u6210 .docx\u2026");
        return;
      }
      const paper = await resolvePaper();
      if (!paper) return;
      isExportingDocx = true;
      const settings = loadSettings({ title: paper.title });
      showToast("\u6B63\u5728\u751F\u6210 .docx\u2026", 15e3);
      try {
        const stats = await downloadDocxDocument(paper, settings, {
          onProgress({ completed, total }) {
            if (total > 0 && (completed === total || completed % 5 === 0)) {
              showToast(`\u6B63\u5728\u751F\u6210 .docx ${completed}/${total}`, 15e3);
            }
          }
        });
        const sizeKb = (stats.sizeBytes / 1024).toFixed(1);
        showToast(`\u5DF2\u5BFC\u51FA .docx \xB7 ${sizeKb} KB`, 3200);
      } catch (err) {
        showToast(`\u5BFC\u51FA\u5931\u8D25\uFF1A${err?.message || "\u8BF7\u91CD\u8BD5"}`, 4e3);
      } finally {
        isExportingDocx = false;
      }
    };
    const exportMarkdown = async () => {
      const paper = await resolvePaper();
      if (!paper) return;
      const settings = loadSettings({ title: paper.title });
      downloadMarkdownDocument(paper, settings);
      showToast("\u5DF2\u5BFC\u51FA Markdown");
    };
    const stopInterceptor = installDownloadInterceptor({
      isEnabled: () => loadSettings().interceptNativeDownload !== false,
      onIntercept() {
        const currentSettings = loadSettings();
        showToast("\u5DF2\u63A5\u7BA1\u8BD5\u5377\u4E0B\u8F7D");
        if (currentSettings.interceptAction === "docx") {
          exportWord();
        } else {
          openStudio();
        }
      }
    });
    const mountForCurrentPaper = () => {
      const currentSettings = loadSettings();
      const { targetUrl, isPaper } = resolveMobileTargetUrl(window.location.href, document);
      if (!isMobile && !isPaper) {
        unmountMobileActionBar();
        initPcRedirectGuide();
        return;
      }
      if (!isMobile && isPaper && currentSettings.autoRedirectMobile && targetUrl) {
        window.location.replace(targetUrl);
        return;
      }
      const localPaper = isMobile ? crawlCurrentMobilePaper(window, document) : null;
      if (isMobile && (!localPaper || localPaper.questionCount === 0) && !isPaper) {
        unmountMobileActionBar();
        return;
      }
      const questionCount = localPaper?.questionCount || document.querySelectorAll(".exam-item__cnt").length || 0;
      mountMobileActionBar(
        {
          host: hostMode,
          questionCount,
          interceptEnabled: currentSettings.interceptNativeDownload !== false
        },
        {
          onOpenStudio: openStudio,
          onExportWord: exportWord,
          onExportMarkdown: exportMarkdown,
          onToggleIntercept(nextEnabled) {
            saveSettings({ interceptNativeDownload: nextEnabled });
            showToast(nextEnabled ? "\u5DF2\u5F00\u542F\u4E0B\u8F7D\u63A5\u7BA1" : "\u5DF2\u5173\u95ED\u4E0B\u8F7D\u63A5\u7BA1");
          },
          onOpenMobile: !isMobile && targetUrl ? () => {
            window.location.href = targetUrl;
          } : null
        }
      );
    };
    mountForCurrentPaper();
    setTimeout(mountForCurrentPaper, 600);
    const stopSpa = observeSpaNavigation(() => {
      mountForCurrentPaper();
      setTimeout(mountForCurrentPaper, 500);
    });
    return () => {
      stopAdCleaner();
      stopInterceptor();
      stopSpa();
      previewController.destroy();
      unmountMobileActionBar();
    };
  }
  function bootstrap() {
    if (typeof window.__XKW_STUDIO_CLEANUP__ === "function") {
      try {
        window.__XKW_STUDIO_CLEANUP__();
      } catch {
      }
    }
    const hostname = window.location.hostname;
    if (isPcHost(hostname)) {
      window.__XKW_STUDIO_CLEANUP__ = bootstrapStudioApp("pc");
      return;
    }
    if (isMobileHost(hostname)) {
      window.__XKW_STUDIO_CLEANUP__ = bootstrapStudioApp("mobile");
    }
  }
  if (document.readyState === "loading") {
    if (isMobileHost(window.location.hostname)) {
      installMobileAntiPcRedirectHook();
    }
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  } else {
    if (isMobileHost(window.location.hostname)) {
      installMobileAntiPcRedirectHook();
    }
    bootstrap();
  }
})();
