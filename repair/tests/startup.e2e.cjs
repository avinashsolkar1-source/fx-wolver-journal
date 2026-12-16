const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(20000);
  const pageErrors = [];
  const failedScripts = [];
  const failedRequests = [];
  const scriptRequests = [];
  const scriptResponses = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('request', request => {
    if (request.resourceType() === 'script') scriptRequests.push(request.url());
  });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));
  page.on('response', response => {
    if (response.request().resourceType() === 'script') {
      scriptResponses.push({ url: response.url(), status: response.status() });
      if (response.status() >= 400) failedScripts.push({ url: response.url(), status: response.status() });
    }
  });

  try {
    const response = await page.goto('https://fx-wolver-journal.fxwolver.workers.dev/', {
      waitUntil: 'commit',
      timeout: 20000
    });
    if (!response || !response.ok()) {
      throw new Error('Production page returned HTTP ' + (response && response.status()));
    }
    // Verify the exact asset revision from the HTML script URLs below.
    // The Worker response header is not authoritative when an edge-cached header is stale.

    let domReady = true;
    try { await page.waitForLoadState('domcontentloaded', { timeout: 15000 }); }
    catch (_) { domReady = false; }
    if (!domReady) {
      const all = ['startup-rescue.js','intro.js','supabase.js','config.js','api.js','app.js','auth.js','admin.js','plans.js','target-chart.js','feature-matrix.js','csv-import.js','risk-tools.js','journal-enhancements.js'];
      const core = ['startup-rescue.js','intro.js','supabase.js','config.js','api.js','app.js','auth.js'];
      const extensions = ['startup-rescue.js','admin.js','plans.js','target-chart.js','feature-matrix.js','csv-import.js','risk-tools.js','journal-enhancements.js'];
      const variants = [];
      const cases = [
        { name: 'all-scripts-blocked', allow: [] },
        { name: 'core-stack-only', allow: core },
        { name: 'extensions-stack-only', allow: extensions },
        ...['admin.js','plans.js','target-chart.js','feature-matrix.js','csv-import.js','risk-tools.js','journal-enhancements.js','intro.js','auth.js','app.js'].map(name => ({ name: 'all-except-' + name, allow: all.filter(x => x !== name) }))
      ];
      for (const variant of cases) {
        const context = await browser.newContext();
        const probe = await context.newPage();
        await probe.route('**/js/**', route => {
          const name = new URL(route.request().url()).pathname.split('/').pop();
          if (variant.allow.includes(name)) return route.continue();
          return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* blocked for isolation test */' });
        });
        let reached = false, probeError = null;
        try {
          await probe.goto('https://fx-wolver-journal.fxwolver.workers.dev/', { waitUntil: 'commit', timeout: 12000 });
          await probe.waitForLoadState('domcontentloaded', { timeout: 5000 });
          reached = true;
        } catch (error) { probeError = error.message; }
        variants.push({ variant: variant.name, domReady: reached, error: probeError });
        await context.close();
      }
      const diagnostic = await Promise.race([
        page.evaluate(() => ({
          readyState: document.readyState,
          body: document.body?.innerText?.slice(0, 500) || '',
          scripts: Array.from(document.scripts).map(s => s.src || '[inline]'),
          loadedScripts: performance.getEntriesByType('resource')
            .filter(x => x.initiatorType === 'script').map(x => x.name)
        })).catch(e => ({ evaluationError: e.message })),
        new Promise(resolve => setTimeout(() => resolve({ evaluationError: 'renderer did not answer diagnostics within 3s' }), 3000))
      ]);
      throw new Error('DOM did not become ready after HTTP response: ' + JSON.stringify({ diagnostic, variants, scriptRequests, scriptResponses, failedRequests, failedScripts, pageErrors }));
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
    const configReady = await page.evaluate(() => !!(window.FXW_CONFIG && window.FXW_CONFIG.SUPABASE_URL && window.FXW_CONFIG.SUPABASE_ANON_KEY));
    if (!configReady) throw new Error('Supabase browser configuration did not load.');
    // The app client is a top-level lexical binding, not window.supabaseClient.
    // Wait beyond the rescue's 5s threshold and ensure no false outage is shown.
    await page.waitForTimeout(5500);
    const falseOutage = await page.locator('#authMsg').innerText().catch(() => '');
    if (/Secure sign-in service did not load/i.test(falseOutage)) {
      throw new Error('Startup rescue incorrectly reports that the loaded Supabase SDK is missing.');
    }

    // Verify the Sign Up tab and submit button really invoke the form handler.
    const signupTab = page.locator('#authTabs button').filter({ hasText: /sign up|signup|register|create account/i }).first();
    await signupTab.click();
    await page.locator('#sName').fill('Startup Probe');
    await page.locator('#sEmail').fill('fxw-signup-probe@example.invalid');
    await page.locator('#sPass').fill('short7');
    await page.locator('#sPass2').fill('short7');
    await page.locator('#signupForm button[type="submit"]').first().click();
    await page.waitForFunction(() => {
      const message = document.querySelector('#authMsg');
      return !!message && !message.hidden && /at least 8 characters/i.test(message.textContent);
    }, { timeout: 10000 });
    const signupValidation = await page.locator('#authMsg').innerText();
    if (!/at least 8 characters/i.test(signupValidation)) {
      throw new Error('Sign Up submit button did not show its validation message: ' + signupValidation);
    }
    const desktopButtonWidth = await page.locator('#loginBtn').evaluate(el => {
      const button = el.getBoundingClientRect();
      const form = el.closest('form').getBoundingClientRect();
      return { button: button.width, form: form.width };
    });
    if (desktopButtonWidth.button < desktopButtonWidth.form * 0.75) {
      throw new Error('Login button is not full width: ' + JSON.stringify(desktopButtonWidth));
    }
    await page.locator('#authTabs button').filter({ hasText: /sign in|login|log in/i }).first().click();

    // Prove the real Auth endpoint responds and the login form is wired.
    // This uses a reserved .invalid address and does not touch a real account.
    await page.locator('#lEmail').fill('fxw-startup-probe@example.invalid');
    await page.locator('#lPass').fill('NotARealPassword-Startup-Probe');
    await page.locator('#loginBtn').click();
    await page.waitForFunction(() => {
      const message = document.querySelector('#authMsg');
      return !!message && !message.hidden && !!message.textContent.trim() &&
        message.textContent.trim() !== 'Signing in…';
    }, { timeout: 20000 });
    const authProbe = await page.locator('#authMsg').innerText();
    if (/network request failed|failed to fetch|load failed/i.test(authProbe)) {
      throw new Error('Supabase Auth endpoint was not reachable from the production browser: ' + authProbe);
    }

    // Exercise a complete authenticated journal boot without touching a real account.
    // Supabase Auth and RPCs are intercepted with a deterministic test user and
    // malformed legacy rows, so this covers the exact post-login transition.
    const authContext = await browser.newContext({ viewport: { width: 1365, height: 900 } });
    const authPage = await authContext.newPage();
    const testUserId = '00000000-0000-4000-8000-000000000123';
    const jwtPart = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const testJwt = jwtPart({ alg: 'HS256', typ: 'JWT' }) + '.' +
      jwtPart({ sub: testUserId, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now()/1000)+3600 }) + '.signature';
    await authPage.route('**/auth/v1/token**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        access_token: testJwt, token_type: 'bearer', expires_in: 3600,
        refresh_token: 'fxw-test-refresh-token',
        user: { id: testUserId, aud: 'authenticated', role: 'authenticated',
          email: 'fxw-e2e@example.invalid', app_metadata: { provider: 'email', providers: ['email'] },
          user_metadata: { full_name: 'FXWOLVER E2E' }, created_at: new Date().toISOString() }
      })
    }));
    const mockJournal = new Map([['journal_trades:legacy-invalid-date', {
      client_id: 'journal_trades:legacy-invalid-date', data: {
        id: 'legacy-invalid-date', date: 'not-a-real-date', symbol: 'constructor',
        direction: '__proto__', setup: 'toString', session: '__proto__',
        pnl: 0, tags: [], loggedAt: null
      }, deleted: false
    }]]);
    await authPage.route('**/rest/v1/rpc/**', async route => {
      const rpc = new URL(route.request().url()).pathname.split('/').pop();
      let data = null;
      if (rpc === 'fxw_journal_pull') data = Array.from(mockJournal.values());
      else if (rpc === 'fxw_journal_push') {
        const payload = route.request().postDataJSON()?.p_entries || [];
        for (const entry of payload) mockJournal.set(entry.client_id, {
          client_id: entry.client_id, data: entry.data || {}, deleted: entry.deleted === true
        });
      }
      else if (rpc === 'fxw_role') data = 'user';
      else if (rpc === 'fxw_access_my_entitlement') data = { status: 'none' };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    const authErrors = [];
    authPage.on('pageerror', error => authErrors.push(error.message));
    await authPage.goto('https://fx-wolver-journal.fxwolver.workers.dev/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await authPage.waitForFunction(() => !document.querySelector('#authScreen')?.hidden, { timeout: 20000 });
    await authPage.locator('#lEmail').fill('fxw-e2e@example.invalid');
    await authPage.locator('#lPass').fill('Mocked-E2E-Password-123');
    await authPage.locator('#loginBtn').click();
    await authPage.waitForFunction(() => {
      const app = document.querySelector('#appRoot');
      return !!app && !app.hidden && getComputedStyle(app).display !== 'none';
    }, { timeout: 20000 });
    const authLayout = await authPage.locator('#loginBtn').evaluate(el => {
      const b = el.getBoundingClientRect(), f = el.closest('form').getBoundingClientRect();
      return { buttonWidth: b.width, formWidth: f.width, centerOffset: Math.abs((b.left+b.right-f.left-f.right)/2) };
    });
    if (authLayout.buttonWidth < authLayout.formWidth * 0.90 || authLayout.centerOffset > 2) {
      throw new Error('Login button is not centered and full-width: ' + JSON.stringify(authLayout));
    }
    if (authErrors.length) throw new Error('Authenticated journal startup browser errors: ' + authErrors.join(' | '));

    // Regression coverage: exact section count, right-side history, cloud CRUD, reload persistence and mobile layout.
    // Exercise all eight Trading & Life Studio sections against a deterministic
    // Supabase RPC mock. This verifies the cloud data-layer contract without
    // reading or modifying any real user's records.
    await authPage.waitForFunction(() => {
      const e = document.querySelector('#fxwStudioLauncher');
      return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
    }, { timeout: 10000 });
    await authPage.locator('#fxwStudioLauncher').click();
    await authPage.waitForFunction(() => {
      const e = document.querySelector('#fxwStudioOverlay');
      return !!e && !e.hidden;
    }, { timeout: 10000 });
    const studioSections = await authPage.locator('[data-studio-section]').count();
    const studioLayout = await authPage.evaluate(() => { const main=document.querySelector('.fxw-studio-main').getBoundingClientRect(); const history=document.querySelector('.fxw-studio-history-column').getBoundingClientRect(); return {mainRight:main.right,historyLeft:history.left}; });
    if (studioLayout.historyLeft <= studioLayout.mainRight) throw new Error('Saved history is not positioned in the right-hand desktop column: ' + JSON.stringify(studioLayout));
    if (studioSections !== 8) throw new Error('Trading & Life Studio must contain exactly eight sections; found ' + studioSections);
    const journalHeading = await authPage.locator('#fxwStudioForm h3').textContent();
    if (journalHeading !== 'Create a new journal entry') throw new Error('Journal creation heading is incorrect: ' + journalHeading);
    if (!(await authPage.locator('#fxwStudioForm .fxw-studio-progress').count())) throw new Error('Journal completeness meter is missing.');
    for (const selector of ['#fxwStudioDraftStatus','#fxwStudioForm button:has-text("Copy draft")','#fxwStudioForm button:has-text("Download draft (.md)")']) {
      if (!(await authPage.locator(selector).count())) throw new Error('Missing journal productivity tool: '+selector);
    }
    const [draftDownload] = await Promise.all([authPage.waitForEvent('download'),authPage.locator('#fxwStudioForm button:has-text("Download draft (.md)")').click()]);
    if (!draftDownload.suggestedFilename().endsWith('-draft.md')) throw new Error('Draft Markdown export filename is incorrect.');
    const profileCleanup = await authPage.evaluate(() => {
      const scope=document.createElement('section');scope.id='profileModal';
      scope.innerHTML='<h2>Profile</h2><section id="fxwCsvImport"><div class="fxw-ci-kicker">Trade data import</div><h3>Import trades from CSV</h3><div>⇩ Drop your broker CSV here</div><input id="profileCsvUpload" type="file" accept=".csv"></section><section class="card" id="legacyImportCard"><div>Trade data import</div><h3>Import trades from CSV</h3><div>⇩ Drop your broker CSV here</div><input id="legacyCardCsv" type="file" accept=".csv"></section><div class="full"><label>Import CSV trade history</label><input id="profileLegacyCsvUpload" type="file" accept=".csv"></div><div class="full"><label>Profile photo</label><input id="profilePhotoUpload" type="file" accept="image/*"></div>';
      document.body.appendChild(scope);
      window.FXWProfileCsvCleanup?.run();
      return {profileCsv:!!scope.querySelector('#profileCsvUpload'),legacyCsv:!!scope.querySelector('#profileLegacyCsvUpload'),cardCsv:!!scope.querySelector('#legacyCardCsv'),photo:!!scope.querySelector('#profilePhotoUpload'),panel:!!scope.querySelector('#fxwCsvImport')||!!scope.querySelector('#legacyImportCard'),remainingFiles:[...scope.querySelectorAll('input[type=file]')].map(x=>({id:x.id,accept:x.accept,parent:x.parentElement?.className}))};
    });
    if (profileCleanup.profileCsv || profileCleanup.legacyCsv || profileCleanup.cardCsv || profileCleanup.panel || !profileCleanup.photo) throw new Error('Profile CSV cleanup removed the wrong content: ' + JSON.stringify(profileCleanup));
    if (await authPage.locator('#fxwStudioForm input[type="file"]').count()) throw new Error('A file upload control must not appear in the journal writing form.');
    const matrixFeatures = await authPage.evaluate(() => window.FXWFeatureMatrix?.get()?.features?.map(x=>x.key)||[]);
    for (const key of ['trading_life_studio','emotion_tracker','trading_evolution','life_progress_tracker','cloud_journal_sync','saved_journal_history','journal_markdown_export']) {
      if (!matrixFeatures.includes(key)) throw new Error('Membership comparison is missing feature: ' + key);
    }
    const expectedSections = [
      'Trading Intelligence','Strategy DNA Lab','Trade Autopsy','What-If Simulator',
      'Trader Digital Twin','Psychology & Discipline','Life Growth Journal','Growth & Achievement Center'
    ];
    const actualSections = await authPage.locator('[data-studio-section]').allTextContents();
    for (const name of expectedSections) {
      if (!actualSections.some(label => label.includes(name))) throw new Error('Missing Studio section: ' + name);
    }
    for (let i = 0; i < expectedSections.length; i++) {
      await authPage.locator('[data-studio-section]').nth(i).click();
      await authPage.locator('#fxwStudioForm input[name="recordTitle"]').fill('E2E ' + expectedSections[i]);
      const firstTextArea = authPage.locator('#fxwStudioForm textarea').first();
      if (await firstTextArea.count()) await firstTextArea.fill('Automated cloud persistence verification.');
      await authPage.locator('#fxwStudioForm button[type="submit"]').click();
      await authPage.waitForFunction(() => document.querySelector('#fxwStudioStatus')?.textContent === 'Record saved to your account.', { timeout: 10000 });
    }
    const savedStudioRows = Array.from(mockJournal.values()).filter(row => row.client_id.startsWith('fxw_studio_records:') && !row.deleted);
    if (savedStudioRows.length !== 8) throw new Error('Expected eight saved cloud records, found ' + savedStudioRows.length);
    await authPage.locator('[data-studio-section]').nth(0).click();
    const historyPreview = await authPage.locator('#fxwStudioHistory .fxw-studio-record-preview').first().textContent();
    if (!historyPreview || !historyPreview.includes('Automated cloud persistence verification')) throw new Error('Saved history preview is missing the record content.');
    await authPage.locator('#fxwStudioHistory .fxw-studio-record-main').first().click();
    await authPage.waitForSelector('#fxwStudioDetail:not([hidden])');
    const [journalExport] = await Promise.all([authPage.waitForEvent('download'),authPage.locator('#fxwStudioDetailExport').click()]);
    if (!journalExport.suggestedFilename().endsWith('.md')) throw new Error('Journal Markdown export did not produce a Markdown file.');
    await authPage.locator('#fxwStudioDetailEdit').click();
    await authPage.locator('#fxwStudioForm input[name="recordTitle"]').fill('E2E Edited Trading Intelligence');
    await authPage.locator('#fxwStudioForm button[type="submit"]').click();
    await authPage.waitForFunction(() => document.querySelector('#fxwStudioStatus')?.textContent === 'Record saved to your account.', { timeout: 10000 });
    const edited = Array.from(mockJournal.values()).find(row => row.client_id.startsWith('fxw_studio_records:') && row.data?.title === 'E2E Edited Trading Intelligence');
    if (!edited) throw new Error('Studio edit did not persist through the journal RPC.');
    const beforeDelete = Array.from(mockJournal.values()).filter(row => row.client_id.startsWith('fxw_studio_records:') && !row.deleted).length;
    if (beforeDelete !== 8) throw new Error('Unexpected Studio record count before delete: ' + beforeDelete);
    await authPage.evaluate(() => { window.confirm = () => true; });
    await authPage.locator('#fxwStudioHistory .fxw-studio-mini.danger').first().click();
    await authPage.waitForFunction(() => document.querySelector('#fxwStudioStatus')?.textContent === 'Record deleted.', null, { timeout: 10000 });
    const visibleAfterDelete = await authPage.locator('#fxwStudioHistory .fxw-studio-record').count();
    if (visibleAfterDelete !== 0) throw new Error('Deleted section history should be empty: ' + visibleAfterDelete);
    const remaining = Array.from(mockJournal.values()).filter(row => row.client_id.startsWith('fxw_studio_records:') && !row.deleted);
    if (remaining.length !== 7) throw new Error('Studio delete did not persist through the journal RPC.');
    await authPage.reload({ waitUntil: 'domcontentloaded' });
    await authPage.waitForFunction(() => { const e=document.querySelector('#fxwStudioLauncher'); return !!e && getComputedStyle(e).display !== 'none'; }, null, { timeout: 15000 });
    await authPage.locator('#fxwStudioLauncher').click();
    await authPage.waitForFunction(() => document.querySelector('#fxwStudioOverlay') && !document.querySelector('#fxwStudioOverlay').hidden, null, { timeout: 10000 });
    await authPage.locator('[data-studio-section]').nth(1).click();
    await authPage.waitForFunction(() => document.querySelectorAll('#fxwStudioHistory .fxw-studio-record').length === 1, null, { timeout: 10000 });
    await authPage.setViewportSize({ width: 390, height: 844 });
    const mobileColumns = await authPage.locator('.fxw-studio-layout').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    if (mobileColumns !== 1) throw new Error('Studio did not collapse to a single column on mobile.');
    await authContext.close();

    // Verify that local scripts use cache-busting versions and that a second
    // visit (with browser cache populated) still opens the login UI. Functional
    // Studio assertions above verify the deployed feature behavior directly.
    const buildSha = process.env.GITHUB_SHA;
    const scriptCacheKeys = await page.evaluate(() => Array.from(document.scripts)
      .filter(script => script.src && new URL(script.src).pathname.startsWith('/js/'))
      .map(script => ({ file: new URL(script.src).pathname, version: new URL(script.src).searchParams.get('v') })));
    const missingCacheKeys = scriptCacheKeys.filter(item => !item.version);
    if (!buildSha || !scriptCacheKeys.length || missingCacheKeys.length) {
      throw new Error('Local script cache-busting is missing: ' + JSON.stringify({ buildSha, missingCacheKeys }));
    }
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => {
      const auth = document.querySelector('#authScreen');
      const login = document.querySelector('#loginBtn');
      const splash = document.querySelector('#splash');
      const visible = el => {
        if (!el) return false;
        const style = getComputedStyle(el), rect = el.getBoundingClientRect();
        return !el.hidden && style.display !== 'none' && style.visibility !== 'hidden' &&
          rect.width > 0 && rect.height > 0;
      };
      return visible(auth) && visible(login) &&
        (!splash || splash.hidden || getComputedStyle(splash).display === 'none' ||
          getComputedStyle(splash).visibility === 'hidden');
    }, { timeout: 20000 });

    await page.setViewportSize({ width: 720, height: 520 });
    await page.waitForTimeout(250);
    const screenshot = await page.screenshot({ type: 'jpeg', quality: 28, fullPage: false });
    console.log('FXW_SCREENSHOT_BASE64=' + screenshot.toString('base64'));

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

    const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mobilePage = await mobileContext.newPage();
    const mobileErrors = [];
    mobilePage.on('pageerror', error => mobileErrors.push(error.message));
    const mobileResponse = await mobilePage.goto('https://fx-wolver-journal.fxwolver.workers.dev/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!mobileResponse || !mobileResponse.ok()) throw new Error('Mobile production page returned HTTP ' + (mobileResponse && mobileResponse.status()));
    await mobilePage.waitForFunction(() => {
      const auth = document.querySelector('#authScreen');
      const login = document.querySelector('#loginBtn');
      const email = document.querySelector('#lEmail');
      const password = document.querySelector('#lPass');
      const splash = document.querySelector('#splash');
      const visible = el => {
        if (!el) return false;
        const style = getComputedStyle(el), rect = el.getBoundingClientRect();
        return !el.hidden && style.display !== 'none' && style.visibility !== 'hidden' &&
          rect.width > 0 && rect.height > 0;
      };
      return visible(auth) && visible(login) && visible(email) && visible(password) &&
        (!splash || splash.hidden || getComputedStyle(splash).display === 'none' ||
          getComputedStyle(splash).visibility === 'hidden');
    }, { timeout: 20000 });
    const mobileResult = await mobilePage.evaluate(() => ({
      viewport: { width: innerWidth, height: innerHeight },
      loginVisible: document.querySelector('#loginBtn').getBoundingClientRect().width > 0,
      emailVisible: document.querySelector('#lEmail').getBoundingClientRect().width > 0,
      passwordVisible: document.querySelector('#lPass').getBoundingClientRect().width > 0
    }));
    if (mobileErrors.length) throw new Error('Mobile browser JavaScript errors: ' + mobileErrors.join(' | '));
    await mobileContext.close();

    if (pageErrors.length) throw new Error('Browser JavaScript errors: ' + pageErrors.join(' | ') + '; failed requests: ' + JSON.stringify(failedRequests));
    if (failedScripts.length) throw new Error('Script load failures: ' + JSON.stringify(failedScripts));
    console.log('PRODUCTION STARTUP E2E PASSED', JSON.stringify({ desktop: result, mobile: mobileResult, sdkReady, authProbe, scriptCacheKeys, cachedReload: 'passed' }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error('PRODUCTION STARTUP E2E FAILED:', error);
  process.exit(1);
});
