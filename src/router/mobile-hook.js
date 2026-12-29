export const MOBILE_SPOOF_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

const MOBILE_UA_REGEX = /Android|iPhone|SymbianOS|Windows Phone|iPad|iPod|Mobile/i;

export function isDesktopUserAgent(userAgent = '') {
  return !MOBILE_UA_REGEX.test(String(userAgent || ''));
}

export function applyMobileNavigatorHook(targetWindow, options = {}) {
  if (!targetWindow || !targetWindow.navigator) return false;
  if (targetWindow.__XKW_MOBILE_UA_HOOKED__) return true;

  const currentUa = String(targetWindow.navigator.userAgent || '');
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
        configurable: true,
      });
    } catch {
      // ignore non-configurable property errors
    }
  };

  const mobileUaData = {
    mobile: true,
    platform: 'iOS',
    brands: [
      { brand: 'Safari', version: '17' },
      { brand: 'Mobile Safari', version: '17' },
    ],
    getHighEntropyValues: async () => ({
      mobile: true,
      platform: 'iOS',
      platformVersion: '17.4.0',
      model: 'iPhone',
    }),
    toJSON() {
      return { mobile: true, platform: 'iOS', brands: this.brands };
    },
  };

  defineGetter(navProto, 'userAgent', () => spoofUa);
  defineGetter(navObj, 'userAgent', () => spoofUa);
  defineGetter(navProto, 'platform', () => 'iPhone');
  defineGetter(navObj, 'platform', () => 'iPhone');
  defineGetter(navProto, 'maxTouchPoints', () => 5);
  defineGetter(navObj, 'maxTouchPoints', () => 5);

  if ('userAgentData' in navObj || (navProto && 'userAgentData' in navProto)) {
    defineGetter(navProto, 'userAgentData', () => mobileUaData);
    defineGetter(navObj, 'userAgentData', () => mobileUaData);
  }

  try {
    targetWindow.__XKW_MOBILE_UA_HOOKED__ = true;
  } catch {
    // ignore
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

export function installMobileAntiPcRedirectHook(options = {}) {
  const pageWin =
    typeof globalThis.unsafeWindow !== 'undefined' && globalThis.unsafeWindow
      ? globalThis.unsafeWindow
      : globalThis.window;

  let hooked = false;
  if (pageWin) {
    hooked = applyMobileNavigatorHook(pageWin, options) || hooked;
  }
  if (globalThis.window && globalThis.window !== pageWin) {
    hooked = applyMobileNavigatorHook(globalThis.window, options) || hooked;
  }

  // Belt-and-suspenders: synchronously inject into main world if running in an isolated world without unsafeWindow
  const doc = globalThis.document;
  const needsMainWorldInject =
    !pageWin || !pageWin.__XKW_MOBILE_UA_HOOKED__ || isDesktopUserAgent(pageWin.navigator?.userAgent || '');
  if (doc && doc.documentElement && needsMainWorldInject) {
    try {
      const script = doc.createElement('script');
      script.textContent = buildInlineHookScript(options.userAgent || MOBILE_SPOOF_UA);
      doc.documentElement.prepend(script);
      script.remove();
      hooked = true;
    } catch {
      // ignore CSP / DOM errors
    }
  }

  return hooked;
}
