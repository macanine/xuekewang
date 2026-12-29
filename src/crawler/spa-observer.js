export function observeSpaNavigation(callback) {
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

  window.addEventListener('popstate', notify);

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
    window.removeEventListener('popstate', notify);
    observer.disconnect();
    if (debounceTimer) clearTimeout(debounceTimer);
  };
}
