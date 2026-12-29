export const USERSCRIPT_META = Object.freeze({
  name: '组卷网/学科网移动端试卷打印与公式导出助手',
  namespace: 'https://github.com/macanine/xuekewang',
  version: '8.0.1',
  description:
    '支持 PC/移动端双端接管原生下载按钮，跨端纯协议提取 mzujuan 全卷试题与答案解析，原生 MathML/LaTeX/Word OMML 可编辑公式导出与 A4 排版预览',
  author: 'nuym, WorkingFishQ, xiaohuya',
  matches: ['*://zujuan.xkw.com/*', '*://mzujuan.xkw.com/*'],
  icon: 'https://mzujuan.xkw.com/favicon.ico',
  grants: ['unsafeWindow', 'GM_setValue', 'GM_getValue', 'GM_addStyle', 'GM_notification', 'GM_xmlhttpRequest'],
  connects: ['mzujuan.xkw.com', 'zujuan.xkw.com', 'staticzujuan.xkw.com', 'img.xkw.com', 'xkw.com'],
  updateURL: 'https://cdn.jsdmirror.com/gh/macanine/xuekewang@main/xuekewang.user.js',
  downloadURL: 'https://cdn.jsdmirror.com/gh/macanine/xuekewang@main/xuekewang.user.js',
  runAt: 'document-start',
  license: 'MITNC-1.0',
});

export function buildUserscriptHeader(meta = USERSCRIPT_META) {
  const lines = [
    '// ==UserScript==',
    `// @name         ${meta.name}`,
    `// @namespace    ${meta.namespace}`,
    `// @version      ${meta.version}`,
    `// @description  ${meta.description}`,
    `// @author       ${meta.author}`,
    ...meta.matches.map((pattern) => `// @match        ${pattern}`),
    `// @icon         ${meta.icon}`,
    ...meta.grants.map((grant) => `// @grant        ${grant}`),
    ...(meta.connects || []).map((domain) => `// @connect      ${domain}`),
    ...(meta.updateURL ? [`// @updateURL    ${meta.updateURL}`] : []),
    ...(meta.downloadURL ? [`// @downloadURL  ${meta.downloadURL}`] : []),
    `// @run-at       ${meta.runAt}`,
    `// @license      ${meta.license}`,
    '// ==/UserScript==',
    '',
  ];
  return lines.join('\n');
}
