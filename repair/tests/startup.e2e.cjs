const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  const pageErrors = [];
  const failedScripts = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', response => {
    if (response.request().resourceType() === 'script' && response.status() >= 400) {
      failedScripts.push({ url: response.url(), status: response.status() });
    }
  });

  try {
    const response = await page.goto('https://fx-wolver-journal.fxwolver.workers.dev/', {
      waitUntil: 'domcontentloaded',
      timeout: 45000
    });
    if (!response || !response.ok()) {
      throw new Error('Production page returned HTTP ' + (response && response.status()));
    }

    await page.waitForFunction(() => {
      const auth = document.querySelector('#authScreen');
      const splash = document.querySelector('#splash');
      const login = document.querySelector('#loginBtn');
      if (!auth || !login) return false;
      const visible = el => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return !el.hidden && s.display !== 'none' && s.visibility !== 'hidden' &&
          Number(s.opacity) > 0 && r.width > 0 && r.height > 0;
      };
      return visible(auth) && visible(login) &&
        (!splash || splash.hidden || getComputedStyle(splash).display === 'none' ||
          getComputedStyle(splash).visibility === 'hidden');
    }, { timeout: 20000 });

    const sdkReady = await page.evaluate(() =>
      !!(window.supabase && typeof window.supabase.createClient === 'function')
    );
    if (!sdkReady) throw new Error('Supabase browser SDK did not load; sign-in cannot work.');

    const result = await page.evaluate(() => ({
      title: document.title,
      loginVisible: (() => {
        const e = document.querySelector('#loginBtn');
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none';
      })(),
      splashHidden: (() => {
        const e = document.querySelector('#splash');
        return !e || e.hidden || getComputedStyle(e).display === 'none' ||
          getComputedStyle(e).visibility === 'hidden';
      })(),
      authVisible: (() => {
        const e = document.querySelector('#authScreen');
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none';
      })()
    }));

    if (pageErrors.length) throw new Error('Browser JavaScript errors: ' + pageErrors.join(' | '));
    if (failedScripts.length) throw new Error('Script load failures: ' + JSON.stringify(failedScripts));
    console.log('PRODUCTION STARTUP E2E PASSED', JSON.stringify({ ...result, sdkReady }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error('PRODUCTION STARTUP E2E FAILED:', error);
  process.exit(1);
});
