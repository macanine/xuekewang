const ALICFW_XOR_MASK = 0x4f2b3a41;
const ALICFW_SEED_MOD = 0x1f7480;
const ALICFW_VERSION = 'v1.200309.1';

function multiplyUint32(left, right) {
  const low = (left & 0xffff) * right;
  const high = (((left >>> 16) * right) & 0xffff) << 16;
  return (low + high) & 0xffffffff;
}

export function murmur3Hash32(input, seed) {
  const text = String(input);
  let state = seed >>> 0;
  const constOne = 0xcc9e2d51;
  const constTwo = 0x1b873593;
  const remainder = text.length & 3;
  const fullBytes = text.length - remainder;
  let offset = 0;

  while (offset < fullBytes) {
    let chunk =
      (text.charCodeAt(offset) & 0xff) |
      ((text.charCodeAt(offset + 1) & 0xff) << 8) |
      ((text.charCodeAt(offset + 2) & 0xff) << 16) |
      ((text.charCodeAt(offset + 3) & 0xff) << 24);
    offset += 4;

    chunk = multiplyUint32(chunk, constOne);
    chunk = (chunk << 15) | (chunk >>> 17);
    chunk = multiplyUint32(chunk, constTwo);

    state ^= chunk;
    state = (state << 13) | (state >>> 19);
    const mixed = multiplyUint32(state, 5);
    state = ((mixed & 0xffff) + 0x6b64) + ((((mixed >>> 16) + 0xe654) & 0xffff) << 16);
  }

  let tail = 0;
  if (remainder === 3) {
    tail ^= (text.charCodeAt(offset + 2) & 0xff) << 16;
  }
  if (remainder >= 2) {
    tail ^= (text.charCodeAt(offset + 1) & 0xff) << 8;
  }
  if (remainder >= 1) {
    tail ^= text.charCodeAt(offset) & 0xff;
    tail = multiplyUint32(tail, constOne);
    tail = (tail << 15) | (tail >>> 17);
    tail = multiplyUint32(tail, constTwo);
    state ^= tail;
  }

  state ^= text.length;
  state ^= state >>> 16;
  state = multiplyUint32(state, 0x85ebca6b);
  state ^= state >>> 13;
  state = multiplyUint32(state, 0xc2b2ae35);
  state ^= state >>> 16;
  return state >>> 0;
}

export function parseAlicfwChallenge(html) {
  if (typeof html !== 'string' || !html.includes('parm_0') || !html.includes('parm_1')) {
    return null;
  }
  const paramZero = html.match(/name=["']parm_0["'][^>]*value=\s*["']?(\d+)["']?/i)?.[1];
  const paramOne = html.match(/name=["']parm_1["'][^>]*value=\s*["']?(\d+)["']?/i)?.[1];
  if (!paramZero || !paramOne) return null;
  return { paramZero, paramOne };
}

export function buildAlicfwCookies(challenge, host, viewport = {}) {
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
    alicfw_gfver: ALICFW_VERSION,
  };
}

export function isWafSliderPage(html) {
  if (typeof html !== 'string') return false;
  return (
    html.includes('aliyun_waf_aa') ||
    html.includes('aliyunCaptcha') ||
    html.includes('滑动验证页面')
  );
}
