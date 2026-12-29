import { buildFormulaPngUrl, buildFormulaSvgUrl, extractFormulaHash } from '../formula/decoder.js';

const TEXT_DECODER = new TextDecoder('utf-8');

function readUint16BE(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint16LE(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32BE(bytes, offset) {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

export function inspectImageBytes(bytes) {
  if (!bytes || bytes.length < 10) return null;

  // PNG
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return {
      ext: 'png',
      mimeType: 'image/png',
      widthPx: readUint32BE(bytes, 16),
      heightPx: readUint32BE(bytes, 20),
    };
  }

  // GIF
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return {
      ext: 'gif',
      mimeType: 'image/gif',
      widthPx: readUint16LE(bytes, 6),
      heightPx: readUint16LE(bytes, 8),
    };
  }

  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = bytes[offset + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      if (marker === 0xd9 || marker === 0xda) break;
      const segLen = readUint16BE(bytes, offset + 2);
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        return {
          ext: 'jpeg',
          mimeType: 'image/jpeg',
          heightPx: readUint16BE(bytes, offset + 5),
          widthPx: readUint16BE(bytes, offset + 7),
        };
      }
      offset += 2 + Math.max(2, segLen);
    }
    return { ext: 'jpeg', mimeType: 'image/jpeg', widthPx: 200, heightPx: 120 };
  }

  // SVG
  const headText = TEXT_DECODER.decode(bytes.slice(0, Math.min(bytes.length, 512))).trim();
  if (headText.startsWith('<svg') || headText.includes('<svg')) {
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
      ext: 'svg',
      mimeType: 'image/svg+xml',
      widthPx: widthPx || 40,
      heightPx: heightPx || 18,
    };
  }

  return null;
}

export function fetchBinaryViaGm(url, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    if (typeof globalThis.GM_xmlhttpRequest !== 'function') {
      reject(new Error('GM_xmlhttpRequest unavailable'));
      return;
    }
    globalThis.GM_xmlhttpRequest({
      method: 'GET',
      url,
      responseType: 'arraybuffer',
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
      },
    });
  });
}

export async function fetchBinaryBytes(url, timeoutMs = 15000) {
  if (typeof globalThis.GM_xmlhttpRequest === 'function') {
    return fetchBinaryViaGm(url, timeoutMs);
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function rasterizeSvgToHiDpiPng(svgBytes, logicalW, logicalH, scale = 3) {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL?.createObjectURL !== 'function') {
    return null;
  }
  const blob = new Blob([svgBytes], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('SVG load failed'));
      el.src = blobUrl;
    });
    const width = Math.max(1, Math.round(logicalW || img.naturalWidth || 40));
    const height = Math.max(1, Math.round(logicalH || img.naturalHeight || 18));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) return null;
    return {
      bytes: new Uint8Array(await pngBlob.arrayBuffer()),
      ext: 'png',
      mimeType: 'image/png',
      widthPx: width,
      heightPx: height,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

async function fetchSingleMediaAsset(item, fetcher) {
  const hash = item.isFormula ? extractFormulaHash(item.url) : '';

  // For stem-only formulas, prefer fetching vector SVG and rasterizing at 3x HiDPI PNG for razor-sharp print quality
  if (hash) {
    const svgUrl = buildFormulaSvgUrl(hash);
    const pngUrl = buildFormulaPngUrl(hash);
    if (typeof document !== 'undefined') {
      try {
        const svgBytes = await fetcher(svgUrl);
        const info = inspectImageBytes(svgBytes);
        const raster = await rasterizeSvgToHiDpiPng(svgBytes, info?.widthPx, info?.heightPx, 3);
        if (raster) return raster;
      } catch {
        // Fall back to pre-rendered PNG from CDN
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

  if (info.ext === 'svg') {
    const raster = await rasterizeSvgToHiDpiPng(rawBytes, info.widthPx, info.heightPx, 3);
    if (raster) return raster;
  }

  return { bytes: rawBytes, ...info };
}

export async function collectMediaAssets(items = [], options = {}) {
  const {
    fetcher = fetchBinaryBytes,
    concurrency = 6,
    onProgress = null,
  } = options;

  const uniqueMap = new Map();
  for (const item of items) {
    if (item?.url && !uniqueMap.has(item.url)) {
      uniqueMap.set(item.url, item);
    }
  }

  const uniqueList = Array.from(uniqueMap.values());
  const mediaMap = new Map();
  let completed = 0;
  let nextIndex = 0;
  let rIdSeq = 2; // rId1 is reserved for styles.xml, rId2 for footer1.xml if present (start media at rId10)
  rIdSeq = 10;

  const worker = async () => {
    while (nextIndex < uniqueList.length) {
      const currentIdx = nextIndex;
      nextIndex += 1;
      const item = uniqueList[currentIdx];
      try {
        const asset = await fetchSingleMediaAsset(item, fetcher);
        if (asset && asset.bytes?.length > 0 && asset.ext !== 'svg') {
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
            isFormula: Boolean(item.isFormula),
          });
        }
      } catch {
        // Skip unreachable image gracefully rather than failing the whole export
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
