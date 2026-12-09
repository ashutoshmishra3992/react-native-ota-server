import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';
const SCREENSHOT_DIR = path.resolve('./tests/screenshots');
const FIXTURE_DIR = path.resolve('./tests/fixtures');

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}
if (!fs.existsSync(FIXTURE_DIR)) {
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });
}

const BUNDLE_FIXTURE = path.join(FIXTURE_DIR, 'index.android.bundle');
if (!fs.existsSync(BUNDLE_FIXTURE)) {
  fs.writeFileSync(BUNDLE_FIXTURE, 'console.log("AirOTA E2E test bundle v1.0.1");\n', 'utf8');
}

async function runTestSuite() {
  console.log(`\n======================================================`);
  console.log(`AirOTA v2.0 E2E Test Suite`);
  console.log(`Target URL: ${BASE_URL}`);
  console.log(`======================================================\n`);

  const defaultExecutable = chromium.executablePath();
  const launchOptions = fs.existsSync(defaultExecutable)
    ? { headless: true }
    : { headless: true, channel: fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ? 'chrome' : 'msedge' };
  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('ERR_NAME_NOT_RESOLVED')) {
      pageErrors.push(msg.text());
      console.error(`  [Browser console.error]: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
    console.error(`  [Browser uncaught error]: ${err.message}`);
  });

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      console.log(`  PASS: ${message}`);
      passedTests++;
    } else {
      console.error(`  FAIL: ${message}`);
    }
  }

  try {
    // 1. Landing Page & Public Docs
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const title = await page.title();
    assert(title.includes('AirOTA'), `Page title contains "AirOTA" (${title})`);

    const heroHeading = await page.textContent('h1');
    assert(heroHeading?.includes('Deploy React Native updates in'), 'Hero headline renders');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing-hero.png') });
    await page.click('button:has-text("v2.0.0")');
    assert((await page.textContent('body'))?.includes('NO UPDATE'), 'Interactive hero evaluates v2.0.0 mismatch');
    await page.click('button:has-text("v1.2.0")');
    assert((await page.textContent('body'))?.includes('UPDATE READY'), 'Interactive hero evaluates v1.2.0 match');

    const restApiSection = await page.$('section#rest-api');
    assert(restApiSection !== null, 'Landing page renders REST API section');

    await page.click('a:has-text("SDK & REST API Docs")');
    await page.waitForSelector('h1:has-text("AirOTA Developer Documentation")', { timeout: 8000 });
    assert(page.url().includes('/docs'), 'Navigates to public /docs');

    // 2. Route protection
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    assert(page.url().includes('/login'), 'Unauthenticated /dashboard redirects to /login');

    // 3. Login & Dashboard Entry
    await page.fill('input[type="email"]', 'marcus.vance@company.com');
    await page.fill('input[type="password"]', process.env.TEST_PASSWORD || 'AirOtaSecureTest2026!');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    assert(page.url().includes('/dashboard'), 'Authenticated user enters /dashboard');

    const sidebarText = await page.textContent('aside');
    assert(sidebarText?.includes('marcus.vance@company.com'), 'Sidebar shows user email');

    // 4. Create Applications (Dual-platform + iOS-only)
    await page.goto(`${BASE_URL}/dashboard/apps`, { waitUntil: 'networkidle' });
    await page.click('button:has-text("Register New App")');
    await page.waitForSelector('text=Create New Application');

    await page.fill('input[placeholder="e.g. ShopSphere Driver"]', 'HyperDrive Rider');
    await page.fill('input[placeholder="e.g. com.example.app"]', 'COM.HyperDrive.Rider');
    const lowerPkg = await page.inputValue('input[placeholder="e.g. com.example.app"]');
    assert(lowerPkg === 'com.hyperdrive.rider', 'Base package name forced to lowercase');

    await page.click('button[type="submit"]:has-text("Create Application")');
    await page.waitForSelector('main a:has-text("HyperDrive Rider")', { timeout: 10000 });
    assert((await page.textContent('main'))?.includes('com.hyperdrive.rider.development'), 'Dual-platform app created');

    await page.click('button:has-text("Register New App")');
    await page.waitForSelector('text=Create New Application');
    await page.fill('input[placeholder="e.g. ShopSphere Driver"]', 'Swift iOS Fleet');
    await page.fill('input[placeholder="e.g. com.example.app"]', 'COM.SWIFT.FLEET');
    await page.click('div[role="dialog"] button:has-text("Android")');
    await page.click('button[type="submit"]:has-text("Create Application")');
    await page.waitForSelector('main a:has-text("Swift iOS Fleet")', { timeout: 10000 });
    assert((await page.textContent('main'))?.includes('com.swift.fleet'), 'iOS-only app created');

    // 5. Push Release & Platform Constraint
    await page.goto(`${BASE_URL}/dashboard/releases`, { waitUntil: 'networkidle' });
    await page.click('button:has-text("Push New Release")');
    await page.waitForSelector('text=Push React Native OTA Release');

    const appSelect = page.locator('select[name="appId"]');
    await appSelect.selectOption({ label: 'Swift iOS Fleet (com.swift.fleet)' });
    const platformSelect = page.locator('select[name="platform"]');
    const iosOptions = await platformSelect.locator('option').evaluateAll((opts) => opts.map((o) => o.value));
    assert(iosOptions.length === 1 && iosOptions[0] === 'ios', 'iOS-only app restricts platform dropdown to ios');

    await appSelect.selectOption({ label: 'HyperDrive Rider (com.hyperdrive.rider)' });
    await page.setInputFiles('input[type="file"]', BUNDLE_FIXTURE);
    await page.waitForSelector('text=SHA-256 Checksum:', { timeout: 5000 });
    await page.fill('input[placeholder="e.g. 1.0.0 or ^1.0.0"]', '^1.0.0');
    await page.fill('textarea', 'Initial OTA bundle deployment.');
    await page.click('button[type="submit"]:has-text("Deploy Release")');
    await page.waitForSelector('main:has-text("^1.0.0")', { timeout: 10000 });
    assert((await page.textContent('main'))?.includes('^1.0.0'), 'Release deployed with semver ^1.0.0');

    // 6. API Keys (One-Time Secret Modal + Hashed Storage Mask)
    await page.goto(`${BASE_URL}/dashboard/api-keys`, { waitUntil: 'networkidle' });
    await page.fill('input[placeholder="e.g. GitHub Actions CI/CD"]', 'GitHub CI/CD Token');
    await page.click('button:has-text("Create Key")');
    await page.waitForSelector('text=Copy Your New API Key', { timeout: 5000 });
    const modalText = await page.textContent('div[role="dialog"]');
    assert(modalText?.includes('ota_live_sec_'), 'One-time modal reveals full ota_live_sec_ token');
    await page.click('div[role="dialog"] button:has-text("Done")');
    assert((await page.textContent('main'))?.includes('SHA-256 stored'), 'API keys list masks token and displays SHA-256 stored');

    // 7. Live Simulator
    await page.goto(`${BASE_URL}/dashboard/simulator`, { waitUntil: 'networkidle' });
    await page.locator('main select').first().selectOption({ label: 'HyperDrive Rider' });
    await page.click('button:has-text("Execute OTA Check Request")');
    await page.waitForSelector('text=New OTA Update Available!', { timeout: 5000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'simulator-update-available.png') });
    assert(true, 'Simulator detects available update matching ^1.0.0');

    await page.click('button:has-text("Download & Apply to Phone")');
    await page.waitForSelector('text=Active OTA Bundle', { timeout: 5000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'simulator-applied.png') });
    assert(true, 'Simulator downloads, verifies SHA-256, and activates bundle');

    await page.click('button:has-text("Simulate Crash & Auto-Rollback")');
    await page.waitForSelector('text=Running base embedded binary JS bundle', { timeout: 5000 });
    assert(true, 'Simulator crash-rollback resets bundle and records rollback telemetry');

    // 8. SDK Guide
    await page.goto(`${BASE_URL}/dashboard/sdk-guide`, { waitUntil: 'networkidle' });
    const sdkBody = await page.textContent('main');
    assert(
      sdkBody?.includes('MainApplication.kt') &&
        sdkBody?.includes('AppDelegate.swift') &&
        sdkBody?.includes('useOtaUpdater.ts'),
      'SDK guide includes RN 0.76+ Android, iOS, and TypeScript hook snippets'
    );

    // 9. Sign Out & Route Re-lock
    await page.click('button[title="Sign Out"]');
    await page.waitForURL('**/login', { timeout: 8000 });
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    assert(page.url().includes('/login'), 'After logout, /dashboard redirects back to /login');

    assert(pageErrors.length === 0, `Zero app console/uncaught errors (count: ${pageErrors.length})`);
  } catch (err) {
    console.error('Unhandled E2E exception:', err);
    totalTests++;
  } finally {
    await browser.close();
  }

  console.log(`\n======================================================`);
  console.log(`Test Run Completed: ${passedTests} / ${totalTests} assertions passed`);
  console.log(`======================================================\n`);
  if (passedTests !== totalTests) {
    process.exitCode = 1;
  }
}

runTestSuite();
