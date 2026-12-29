import vm from 'node:vm';

function sliceNuxtExpression(html) {
  const marker = 'window.__NUXT__=';
  const startIndex = html.indexOf(marker);
  if (startIndex === -1) return '';
  const exprStart = startIndex + marker.length;
  const scriptEnd = html.indexOf('</script>', exprStart);
  if (scriptEnd === -1) return '';
  return html.slice(exprStart, scriptEnd).trim().replace(/;+$/, '');
}

export function extractNuxtPayloadFromHtml(html, fallbackMeta = {}) {
  const expression = sliceNuxtExpression(String(html || ''));
  if (!expression) return null;

  const sandbox = { window: {} };
  vm.runInNewContext(`window.__NUXT__ = (${expression});`, sandbox, { timeout: 1500 });
  const dataEntries = sandbox.window?.__NUXT__?.data;
  if (!Array.isArray(dataEntries)) return null;

  for (const entry of dataEntries) {
    if (entry?.paper && Array.isArray(entry.paper.quesList) && entry.paper.quesList.length > 0) {
      return {
        paper: entry.paper,
        bankId: String(entry.bankId || entry.paper.bankId || fallbackMeta.bankId || ''),
        paperId: String(entry.paper.id || fallbackMeta.paperId || ''),
        source: 'protocol-ssr',
      };
    }
  }
  return null;
}
