/* Preserve explicitly tagged campaign links through the public intro/devlog to Google Play or the playable demo.
   No cookies, localStorage, requests, referrer reading, or visitor identifiers. */
(() => {
  const keys = ['utm_source', 'utm_medium', 'utm_campaign'];
  const page = new URL(window.location.href);
  const params = page.searchParams;
  const tagged = keys.map(k => params.get(k) || '');
  // Only complete, unambiguous, compact marketing tags; reject arbitrary strings.
  if (keys.some(k => params.getAll(k).length !== 1)) return;
  if (!tagged.every(v => /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/.test(v))) return;
  if (!/^(mint_|kr[0-9]+_|ep[0-9]+_|onsen_|trailer_)/i.test(tagged[2])) return;
  const attribution = new URLSearchParams(keys.map((k, i) => [k, tagged[i]]));
  const app = 'io.github.graviton94.mintandfriends';
  const ownPages = /^\/mintandfriends\/(ko|en|ja|es|id|vi|de|tr)\/(?:devlog\/)?(?:index\.html)?$/;
  const playableDemo = /^\/mintandfriends\/play\/(?:index\.html)?$/;
  for (const link of document.querySelectorAll('a[href]')) {
    const raw = link.getAttribute('href');
    if (!raw || raw.startsWith('#')) continue;
    let url;
    try { url = new URL(raw, page); } catch (_) { continue; }
    if (url.origin === 'https://play.google.com' &&
        url.pathname === '/store/apps/details' && url.searchParams.get('id') === app) {
      for (const [key, value] of attribution) url.searchParams.set(key, value);
      url.searchParams.set('referrer', attribution.toString());
      link.setAttribute('href', url.href);
    } else if (url.origin === page.origin && (ownPages.test(url.pathname) || playableDemo.test(url.pathname))) {
      for (const [key, value] of attribution) url.searchParams.set(key, value);
      link.setAttribute('href', url.pathname + url.search + url.hash);
    }
  }
})();
