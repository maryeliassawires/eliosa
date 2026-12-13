import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const deployYml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'deploy.yml'), 'utf8');

test('Core site files exist (CNAME, .nojekyll, index.html, styles.css, script.js)', () => {
  const cname = fs.readFileSync(path.join(ROOT, 'CNAME'), 'utf8').trim();
  assert.equal(cname, 'eliosastudio.com');
  assert.ok(fs.existsSync(path.join(ROOT, '.nojekyll')), '.nojekyll must exist for GitHub Pages');
  assert.match(html, /<!DOCTYPE html>/i);
  assert.match(html, /<title>.*Eliosa Studio.*Books.*<\/title>/i);
  assert.match(html, /<meta name="description" content="[^"]{40,}"/i);
});

test('Structured data JSON-LD parses cleanly and lists all 5 books', () => {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'JSON-LD script block missing');
  const data = JSON.parse(match[1]);
  assert.ok(Array.isArray(data['@graph']), 'JSON-LD should expose @graph array');
  const titles = data['@graph'].map((b) => b.name);
  assert.equal(titles.length, 5);
  assert.ok(titles.some((t) => t.includes('Peace in the Wild')));
  assert.ok(titles.some((t) => t.includes('Mount Sinai & Saint Mary')));
  assert.ok(titles.some((t) => t.includes('Egypt, Italy & Byzantium')));
  const starry = data['@graph'].find((b) => b.name.includes('Starry Skies of Scripture'));
  assert.ok(starry, 'JSON-LD missing Starry Skies of Scripture (Book 4)');
  assert.equal(starry.numberOfPages, 92);
  assert.equal(starry.isPartOf?.position, 4);
  assert.ok(titles.some((t) => t.includes('2027 Daily Quiet Time')));
});

test('All internal #anchor links resolve to an existing element id in index.html', () => {
  const ids = new Set();
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    ids.add(m[1]);
  }
  const missing = [];
  for (const m of html.matchAll(/\bhref="#([^"]+)"/g)) {
    const target = m[1];
    if (!ids.has(target)) missing.push(target);
  }
  assert.deepEqual(missing, [], `Broken internal anchor links: ${missing.join(', ')}`);
});

test('All local image, CSS, JS, and download assets referenced in index.html exist and are non-empty', () => {
  const refs = new Set();
  for (const m of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    const raw = m[1].trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('mailto:')) {
      continue;
    }
    const clean = decodeURIComponent(raw.split('?')[0].split('#')[0]);
    if (clean) refs.add(clean);
  }
  assert.ok(refs.size > 15, 'Expected local asset references');
  const broken = [];
  for (const rel of refs) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
      broken.push(rel);
    }
  }
  assert.deepEqual(broken, [], `Missing or empty local assets: ${broken.join(', ')}`);
});

test('Every static <img> element has a non-empty alt attribute', () => {
  const missingAlt = [];
  for (const m of html.matchAll(/<img\b([^>]*)>/g)) {
    const attrs = m[1];
    if (/\bid="modalImg"/.test(attrs)) continue; // populated dynamically when opening lightbox
    const altMatch = attrs.match(/\balt="([^"]*)"/);
    if (!altMatch || altMatch[1].trim().length === 0) {
      missingAlt.push(attrs.slice(0, 80));
    }
  }
  assert.deepEqual(missingAlt, [], `Images missing alt text: ${missingAlt.join(' | ')}`);
});

test('Books showcase section contains all 4 new books + legacy coloring book with safe B&N links', () => {
  for (const key of ['book1', 'book2', 'book3', 'book4']) {
    const re = new RegExp(`<a\\b[^>]*data-bn-book="${key}"[^>]*>`, 'i');
    const match = html.match(re);
    assert.ok(match, `Missing Barnes & Noble CTA anchor for ${key}`);
    const tag = match[0];
    assert.match(tag, /href="https:\/\/www\.barnesandnoble\.com\/[^"]+"/i, `${key} must link to barnesandnoble.com over HTTPS`);
    assert.match(tag, /target="_blank"/i, `${key} should open in new tab`);
    assert.match(tag, /rel="noopener"/i, `${key} must include rel="noopener"`);
  }
  assert.match(html, /id="buyColoringBookBtn"[^>]*barnesandnoble\.com\/w\//i, 'Legacy coloring book link must remain intact');
  assert.match(html, /href="#books"[^>]*class="nav-link"/i, 'Top navigation must link to #books');
});

test('Direct digital downloads, value bundles strip, and Starry Skies spotlight render cleanly', () => {
  const expectedPrices = {
    book1: '$12.99',
    book2: '$7.99',
    book3: '$7.99',
    book4: '$17.99',
    book5: '$14.99',
    bundle3: '$21.99',
    bundle4: '$34.99',
  };
  for (const [key, price] of Object.entries(expectedPrices)) {
    const re = new RegExp(`<a\\b[^>]*data-digital-product="${key}"[^>]*>([\\s\\S]*?)<\\/a>`, 'i');
    const match = html.match(re);
    assert.ok(match, `Missing Instant PDF Download CTA anchor for ${key}`);
    const tag = match[0];
    assert.match(tag, /data-product-name="[^"]+"/i, `${key} missing data-product-name`);
    assert.ok(tag.includes(`data-product-price="${price}"`), `${key} should have data-product-price="${price}"`);
    assert.ok(match[1].includes(price), `${key} button label should display ${price}`);
  }
  assert.ok(html.includes('$28.97 value'), 'bundle3 compare-at value should equal $12.99 + $7.99 + $7.99 = $28.97');
  assert.ok(html.includes('$46.96 value'), 'bundle4 compare-at value should equal $28.97 + $17.99 = $46.96');
  assert.ok(html.includes('($14.99)'), 'Starry Skies spotlight should display $14.99 digital bundle price');
  assert.match(html, /Promo codes accepted at checkout/i, 'Trust note should mention promo codes accepted at checkout');
  assert.match(html, /PDF-stamped/i, 'Trust note should mention unique PDF-stamped download links');
  for (const id of ['digital-bundles', 'bundleStillness3', 'bundleSanctuary4', 'bookStarrySkies', 'digitalBook5Btn', 'notifyStarrySkiesBtn']) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing #${id}`);
  }
});

test('Public website code never exposes Google Drive URLs or legacy Drive-redirecting Stripe links', () => {
  assert.doesNotMatch(html, /drive\.google\.com/i, 'index.html must not leak drive.google.com URLs');
  assert.doesNotMatch(js, /drive\.google\.com/i, 'script.js must not leak drive.google.com URLs');
  assert.doesNotMatch(html, /buy\.stripe\.com/i, 'index.html must not contain legacy buy.stripe.com links');
  assert.doesNotMatch(js, /buy\.stripe\.com/i, 'script.js must not contain legacy buy.stripe.com links targeting locked Drive');
  const mapMatch = js.match(/const DIGITAL_STORE_LINKS = \{([\s\S]*?)\};/);
  assert.ok(mapMatch, 'script.js missing DIGITAL_STORE_LINKS config object');
  for (const m of mapMatch[1].matchAll(/(\w+):\s*'([^']*)'/g)) {
    const [, key, val] = m;
    if (val.trim()) {
      assert.match(
        val.trim(),
        /^https:\/\/payhip\.com\/(b|order)\/[A-Za-z0-9_-]+\/?$/i,
        `DIGITAL_STORE_LINKS.${key} must be an https://payhip.com/b/... URL`
      );
    }
  }
});

test('Free 10-page Sample Pack section and downloadable PDF are valid', () => {
  assert.match(html, /id="free-sample"/);
  assert.match(html, /id="samplePackForm"/);
  const directLinkMatch = html.match(/<a\b[^>]*id="sampleDirectDownloadLink"[^>]*>/);
  assert.ok(directLinkMatch, 'Missing #sampleDirectDownloadLink anchor');
  assert.match(directLinkMatch[0], /href="assets\/downloads\/Eliosa_Studio_Quiet_Sanctuary_Sample_Pack_10p\.pdf"/);

  const pdfPath = path.join(ROOT, 'assets', 'downloads', 'Eliosa_Studio_Quiet_Sanctuary_Sample_Pack_10p.pdf');
  const stat = fs.statSync(pdfPath);
  assert.ok(stat.size > 500_000, 'Sample Pack PDF unexpectedly small');
  assert.ok(stat.size < 10 * 1024 * 1024, 'Sample Pack PDF should stay under 10 MB for fast downloads & email');

  const fd = fs.openSync(pdfPath, 'r');
  const header = Buffer.alloc(5);
  fs.readSync(fd, header, 0, 5, 0);
  fs.closeSync(fd);
  assert.equal(header.toString('ascii'), '%PDF-', 'Sample Pack file must be a valid PDF');
});

test('styles.css has balanced braces and contains books, bundles, spotlight & sample-pack styles', () => {
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  assert.equal(opens, closes, `Unbalanced CSS braces: ${opens} opens vs ${closes} closes`);
  for (const sel of [
    '.books-section',
    '.books-grid',
    '.book-card',
    '.book-btn-digital',
    '.bundles-section',
    '.bundles-grid',
    '.bundle-card',
    '.starry-spotlight',
    '.sample-pack-banner',
    '.sample-form-row',
    '.sample-input',
  ]) {
    assert.ok(css.includes(sel), `styles.css missing ${sel}`);
  }
  const digitalRuleMatches = css.match(/\.book-btn-digital\s*\{/g) || [];
  assert.equal(digitalRuleMatches.length, 1, `Expected 1 .book-btn-digital block, found ${digitalRuleMatches.length}`);
  for (const variant of ['indigo', 'burgundy', 'emerald', 'sage']) {
    assert.match(css, new RegExp(`\\.book-card--${variant}\\s+\\.book-btn-primary\\s*\\{`), `Missing .book-card--${variant} .book-btn-primary override`);
  }
});

test('script.js passes Node syntax check', () => {
  execFileSync(process.execPath, ['--check', path.join(ROOT, 'script.js')]);
});

test('script.js behavioral flows work with synthetic test data (nav, inquiry prefill, sample pack signup)', async () => {
  function makeEl(id, extra = {}) {
    const listeners = {};
    const classes = new Set(extra.classes || []);
    const attrs = { ...(extra.attrs || {}) };
    return {
      id,
      value: extra.value || '',
      innerText: extra.innerText || '',
      textContent: extra.textContent || '',
      innerHTML: '',
      disabled: false,
      style: { display: '' },
      clicked: false,
      focused: false,
      scrolled: false,
      resetCalled: false,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c) => (classes.has(c) ? classes.delete(c) : classes.add(c)),
        contains: (c) => classes.has(c),
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      dispatch: (ev, eventObj = {}) => {
        const e = { preventDefault() {}, target: null, ...eventObj };
        for (const fn of listeners[ev] || []) fn(e);
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      closest: () => null,
      focus() { this.focused = true; },
      click() { this.clicked = true; },
      remove() {},
      reset() { this.resetCalled = true; },
      scrollIntoView() { this.scrolled = true; },
    };
  }

  const els = {
    mobileToggle: makeEl('mobileToggle'),
    navMenu: makeEl('navMenu'),
    contact: makeEl('contact'),
    inquiryInterest: makeEl('inquiryInterest'),
    inquiryMessage: makeEl('inquiryMessage'),
    inquiryName: makeEl('inquiryName', { value: 'Synthetic Test Reader' }),
    inquiryEmail: makeEl('inquiryEmail', { value: 'synthetic.reader@example.com' }),
    formEmailAddress: makeEl('formEmailAddress'),
    contactForm: makeEl('contactForm'),
    formSuccessMessage: makeEl('formSuccessMessage'),
    sendAnotherBtn: makeEl('sendAnotherBtn'),
    submitInquiryBtn: makeEl('submitInquiryBtn', { innerText: 'Send Inquiry' }),
    samplePackForm: makeEl('samplePackForm'),
    samplePackSuccess: makeEl('samplePackSuccess'),
    sampleSubmitBtn: makeEl('sampleSubmitBtn', { innerText: 'Get Free 10-Page Sample Pack' }),
    sampleName: makeEl('sampleName'),
    sampleEmail: makeEl('sampleEmail'),
    creedFreebieForm: makeEl('creedFreebieForm'),
    creedFreebieSuccess: makeEl('creedFreebieSuccess'),
    creedSubmitBtn: makeEl('creedSubmitBtn', { innerText: 'Get Free Orthodox Creed Printable (4 Pages)' }),
    creedName: makeEl('creedName'),
    creedEmail: makeEl('creedEmail'),
    toastMsg: makeEl('toastMsg'),
    currentYear: makeEl('currentYear', { textContent: '2026' }),
  };

  const bulkBtn = makeEl('bulk1', { attrs: { 'data-artwork': 'Bulk Order: Peace in the Wild (Book 1)' } });
  const iconBtn = makeEl('icon1', { attrs: { 'data-artwork': 'Christ Pantokrator' } });
  const notifyBtn = makeEl('notifyStarrySkiesBtn', {
    attrs: { 'data-artwork': 'Launch Notify / Early Access: Starry Skies of Scripture (Book 4 — Paperback & $14.99 Digital PDF)' },
  });
  const digitalBook1Btn = makeEl('digitalBook1Btn', {
    attrs: {
      'data-digital-product': 'book1',
      'data-product-name': 'Peace in the Wild — Digital PDF Bundle (Book 1)',
      'data-product-price': '$12.99',
    },
  });
  const digitalBundle3Btn = makeEl('digitalBundle3Btn', {
    attrs: {
      'data-digital-product': 'bundle3',
      'data-product-name': 'Stillness in Color: Complete 3-Book Digital Coloring Bundle',
      'data-product-price': '$21.99',
    },
  });
  const createdDownloads = [];
  const fetchCalls = [];
  let domReadyFn = null;

  class FakeFormData {
    constructor() { this.entries = []; }
    append(k, v) { this.entries.push([k, v]); }
  }

  const sandbox = {
    window: { scrollY: 0, addEventListener() {} },
    document: {
      body: {
        style: {},
        appendChild(node) { createdDownloads.push(node); },
      },
      addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') domReadyFn = fn; },
      getElementById: (id) => els[id] || null,
      querySelector: (sel) => (sel === '.site-header' ? makeEl('siteHeader') : null),
      querySelectorAll: (sel) => {
        if (sel === '.btn-inquire') return [bulkBtn, iconBtn, notifyBtn];
        if (sel === '[data-digital-product]') return [digitalBook1Btn, digitalBundle3Btn];
        return [];
      },
      createElement: (tag) => makeEl(`created-${tag}`),
    },
    FormData: FakeFormData,
    fetch: (url, opts) => {
      fetchCalls.push({ url, entries: Object.fromEntries(opts.body.entries) });
      return Promise.resolve({ ok: true });
    },
    setTimeout: (fn) => { fn(); return 1; },
    console,
    Date,
  };

  vm.runInNewContext(js, sandbox);
  assert.ok(domReadyFn, 'DOMContentLoaded listener registered');
  domReadyFn();

  // 1. Mobile nav toggle
  els.mobileToggle.dispatch('click');
  assert.equal(els.navMenu.classList.contains('open'), true);
  assert.equal(els.mobileToggle.getAttribute('aria-expanded'), 'true');

  // 2. Bulk book inquiry selects exact Google Form dropdown option "Painting Kits."
  bulkBtn.dispatch('click');
  assert.equal(els.inquiryInterest.value, 'Painting Kits.');
  assert.match(els.inquiryMessage.value, /bulk pricing/i);
  assert.equal(els.contact.scrolled, true);

  // 3. Standard icon inquiry selects "Sacred Icons or Prints"
  iconBtn.dispatch('click');
  assert.equal(els.inquiryInterest.value, 'Sacred Icons or Prints');

  // 3b. Launch notify inquiry takes precedence over "Digital" keyword in artwork title
  notifyBtn.dispatch('click');
  assert.equal(els.inquiryInterest.value, 'Painting Kits.');
  assert.match(els.inquiryMessage.value, /notify me as soon as/i);

  // 4. Sample Pack form blocks invalid email
  els.sampleName.value = 'Test';
  els.sampleEmail.value = 'not-an-email';
  els.samplePackForm.dispatch('submit');
  assert.equal(fetchCalls.length, 0);
  assert.match(els.toastMsg.innerText, /valid email/i);

  // 5. Sample Pack form submits synthetic email & triggers download
  els.sampleName.value = 'Synthetic Reader';
  els.sampleEmail.value = 'reader.test@example.com';
  els.samplePackForm.dispatch('submit');
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].entries['emailAddress'], 'reader.test@example.com');
  assert.equal(fetchCalls[0].entries['entry.1661348622'], 'Painting Kits.');
  assert.match(fetchCalls[0].entries['entry.1783411280'], /FREE SAMPLE PACK/);
  assert.equal(els.samplePackSuccess.style.display, 'flex');
  assert.equal(createdDownloads.length, 1);
  assert.equal(createdDownloads[0].clicked, true);
  assert.match(createdDownloads[0].href, /Eliosa_Studio_Quiet_Sanctuary_Sample_Pack_10p\.pdf$/);

  // 5b. Orthodox Creed Free Printable form blocks invalid email, then submits synthetic email & triggers download
  els.creedName.value = 'Test';
  els.creedEmail.value = 'invalid-email';
  els.creedFreebieForm.dispatch('submit');
  assert.equal(fetchCalls.length, 1);
  assert.match(els.toastMsg.innerText, /valid email/i);

  els.creedName.value = 'Synthetic Calligrapher';
  els.creedEmail.value = 'calligrapher.test@example.com';
  els.creedFreebieForm.dispatch('submit');
  assert.equal(fetchCalls.length, 2);
  assert.equal(fetchCalls[1].entries['emailAddress'], 'calligrapher.test@example.com');
  assert.equal(fetchCalls[1].entries['entry.1661348622'], 'Painting Kits.');
  assert.match(fetchCalls[1].entries['entry.1783411280'], /FREE CREED PRINTABLE/);
  assert.equal(els.creedFreebieSuccess.style.display, 'flex');
  assert.equal(createdDownloads.length, 2);
  assert.equal(createdDownloads[1].clicked, true);
  assert.match(createdDownloads[1].href, /Eliosa_Studio_Orthodox_Creed_Fingerprint_Calligraphy_Free_Printable\.pdf$/);

  // 6. Digital download fallback (when DIGITAL_STORE_LINKS entry is empty)
  const fallbackBook1Btn = makeEl('fallbackBook1Btn', {
    attrs: {
      'data-digital-product': 'book1',
      'data-product-name': 'Peace in the Wild — Digital PDF Bundle (Book 1)',
      'data-product-price': '$12.99',
    },
  });
  let fallbackReadyFn = null;
  const jsWithEmptyBook1 = js.replace(/book1:\s*'[^']*'/, "book1: ''");
  vm.runInNewContext(jsWithEmptyBook1, {
    ...sandbox,
    document: {
      ...sandbox.document,
      addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') fallbackReadyFn = fn; },
      querySelectorAll: (sel) => (sel === '[data-digital-product]' ? [fallbackBook1Btn] : []),
    },
  });
  fallbackReadyFn();
  assert.equal(fallbackBook1Btn.getAttribute('data-checkout-state'), 'request');
  assert.equal(fallbackBook1Btn.getAttribute('href'), '#contact');
  els.contact.scrolled = false;
  fallbackBook1Btn.dispatch('click');
  assert.equal(els.inquiryInterest.value, 'Painting Kits.');
  assert.match(els.inquiryMessage.value, /instant digital download/i);
  assert.match(els.inquiryMessage.value, /\$12\.99/);
  assert.equal(els.contact.scrolled, true);
  assert.match(els.toastMsg.innerText, /Payhip link/i);

  // 7. Live Payhip checkout mode accepts only https://payhip.com/(b|order)/... URLs
  const liveBook1Btn = makeEl('liveBook1Btn', {
    attrs: {
      'data-digital-product': 'book1',
      'data-product-name': 'Peace in the Wild — Digital PDF Bundle (Book 1)',
      'data-product-price': '$12.99',
    },
  });
  const badUrlBtn = makeEl('badUrlBtn', {
    attrs: {
      'data-digital-product': 'book2',
      'data-product-name': 'Mount Sinai — Digital PDF Bundle (Book 2)',
      'data-product-price': '$7.99',
    },
  });
  const legacyStripeBtn = makeEl('legacyStripeBtn', {
    attrs: {
      'data-digital-product': 'book3',
      'data-product-name': 'Egypt, Italy & Byzantium — Digital PDF Bundle (Book 3)',
      'data-product-price': '$7.99',
    },
  });
  let liveReadyFn = null;
  const jsWithPayhip = js
    .replace(/book1:\s*'[^']*'/, "book1: 'https://payhip.com/b/syntheticDemo1'")
    .replace(/book2:\s*'[^']*'/, "book2: 'https://example.com/not-payhip'")
    .replace(/book3:\s*'[^']*'/, "book3: 'https://buy.stripe.com/legacyOld123'");
  vm.runInNewContext(jsWithPayhip, {
    ...sandbox,
    document: {
      ...sandbox.document,
      addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') liveReadyFn = fn; },
      querySelectorAll: (sel) => (sel === '[data-digital-product]' ? [liveBook1Btn, badUrlBtn, legacyStripeBtn] : []),
    },
  });
  liveReadyFn();
  assert.equal(liveBook1Btn.getAttribute('data-checkout-state'), 'live');
  assert.equal(liveBook1Btn.getAttribute('href'), 'https://payhip.com/b/syntheticDemo1');
  assert.equal(liveBook1Btn.getAttribute('target'), '_blank');
  assert.equal(liveBook1Btn.getAttribute('rel'), 'noopener noreferrer');
  assert.equal(badUrlBtn.getAttribute('data-checkout-state'), 'request');
  assert.equal(badUrlBtn.getAttribute('href'), '#contact');
  assert.equal(legacyStripeBtn.getAttribute('data-checkout-state'), 'request');
  assert.equal(legacyStripeBtn.getAttribute('href'), '#contact');
});

test('All 7 DIGITAL_STORE_LINKS slots are wired with valid unique Payhip URLs', () => {
  const expectedKeys = ['book1', 'book2', 'book3', 'book4', 'book5', 'bundle3', 'bundle4'];
  const urls = new Set();
  for (const key of expectedKeys) {
    const match = js.match(new RegExp(`${key}:\\s*'([^']*)'`));
    assert.ok(match, `DIGITAL_STORE_LINKS.${key} missing from script.js`);
    const url = match[1].trim();
    assert.ok(url.length > 0, `DIGITAL_STORE_LINKS.${key} must be wired to a live Payhip URL`);
    assert.match(
      url,
      /^https:\/\/payhip\.com\/(b|order)\/[A-Za-z0-9_-]+\/?$/i,
      `DIGITAL_STORE_LINKS.${key} must be a valid https://payhip.com/b/... URL (got: ${url})`
    );
    assert.equal(urls.has(url), false, `Duplicate Payhip link detected for ${key}: ${url}`);
    urls.add(url);
  }
  assert.equal(urls.size, expectedKeys.length);
});

test('Site footer discloses Eliosa Studio legal operating entity', () => {
  const footerMatch = html.match(/<div class="footer-bottom">([\s\S]*?)<\/div>\s*<\/div>\s*<\/footer>/);
  assert.ok(footerMatch, 'footer-bottom section missing');
  assert.match(
    footerMatch[1],
    /Eliosa Studio, a division of California Integrative Pharmacy Care PC/,
    'footer-bottom must state Eliosa Studio is a division of California Integrative Pharmacy Care PC'
  );
  assert.match(footerMatch[1], /id="currentYear"/, 'footer-bottom must retain currentYear span');
});

test('GitHub Actions deploy workflow gates deployment on automated tests', () => {
  assert.match(deployYml, /npm test/, 'deploy.yml must execute npm test');
  assert.match(deployYml, /needs:\s*test/, 'deploy job must require test job to pass first');
  assert.match(deployYml, /path:\s*['"]?_site['"]?/, 'deploy.yml should upload staged _site directory only');
});

test('Public website code and Sample Pack PDF do not expose personal email addresses', () => {
  const emailPattern = /(?:eliosastudio|marybye)@gmail\.com|mailto:/i;
  assert.doesNotMatch(html, emailPattern, 'index.html must route inquiries through the contact form instead of exposing raw email');
  assert.doesNotMatch(js, emailPattern, 'script.js must not expose raw email addresses');
  assert.doesNotMatch(css, emailPattern, 'styles.css must not expose raw email addresses');
  const sampleRaw = fs.readFileSync(
    path.join(ROOT, 'assets', 'downloads', 'Eliosa_Studio_Quiet_Sanctuary_Sample_Pack_10p.pdf')
  ).toString('latin1');
  assert.doesNotMatch(sampleRaw, /(?:eliosastudio|marybye)@gmail\.com|mailto:/i, 'Sample Pack PDF must not contain raw email or mailto links');
});

test('Secondary Also-on-Etsy links map uniquely to the 5 live direct-upload Etsy listings', () => {
  const expected = {
    book1: 'https://www.etsy.com/listing/4634665482',
    book2: 'https://www.etsy.com/listing/4634666377',
    book3: 'https://www.etsy.com/listing/4634679681',
    book4: 'https://www.etsy.com/listing/4634686519',
    bundle3: 'https://www.etsy.com/listing/4634696300',
  };
  const seen = new Set();
  for (const [key, url] of Object.entries(expected)) {
    const tagMatch = html.match(new RegExp(`<a\\b[^>]*data-etsy-product="${key}"[^>]*>`));
    assert.ok(tagMatch, `Missing secondary Etsy link for ${key}`);
    const tag = tagMatch[0];
    assert.ok(tag.includes(`href="${url}"`), `Unexpected Etsy href for ${key}: ${tag}`);
    assert.match(tag, /target="_blank"/, `Etsy link for ${key} should open in a new tab`);
    assert.match(tag, /rel="noopener noreferrer"/, `Etsy link for ${key} must include rel="noopener noreferrer"`);
    seen.add(url);
  }
  assert.equal(seen.size, 5);
  assert.doesNotMatch(html, /4634695441/, 'Deactivated Etsy 4-Book Bundle listing must not be linked');
  assert.match(css, /\.book-link-etsy\s*\{/, 'styles.css must define .book-link-etsy');
});

test('Footer exposes official Instagram and Facebook links safely', () => {
  const socials = [
    ['footerInstagramLink', 'https://www.instagram.com/eliosastudio/'],
    ['footerFacebookLink', 'https://www.facebook.com/profile.php?id=61597043652999'],
  ];
  for (const [id, url] of socials) {
    const match = html.match(new RegExp(`<a\\b[^>]*id="${id}"[^>]*>`));
    assert.ok(match, `Missing social link #${id}`);
    assert.ok(match[0].includes(`href="${url}"`), `Unexpected href on #${id}`);
    assert.match(match[0], /target="_blank"/, `#${id} must open in a new tab`);
    assert.match(match[0], /rel="noopener noreferrer"/, `#${id} must include rel="noopener noreferrer"`);
  }
  assert.match(css, /\.footer-social-link\s*\{/, 'styles.css must define .footer-social-link');
});

test('Free Orthodox Creed Calligraphy Printable section, PDF, landing page, and deploy staging are valid', () => {
  assert.match(html, /id="free-creed"/);
  assert.match(html, /id="creedFreebieForm"/);
  const directLink = html.match(/<a\b[^>]*id="creedDirectDownloadLink"[^>]*>/);
  assert.ok(directLink, 'Missing #creedDirectDownloadLink anchor');
  assert.match(
    directLink[0],
    /href="assets\/downloads\/Eliosa_Studio_Orthodox_Creed_Fingerprint_Calligraphy_Free_Printable\.pdf"/
  );
  const shareLink = html.match(/<a\b[^>]*id="creedSharePageLink"[^>]*>/);
  assert.ok(shareLink, 'Missing #creedSharePageLink anchor');
  assert.match(shareLink[0], /href="creed-printable\/"/);
  const freeCreedSection = html.match(/id="free-creed"[\s\S]*?<\/section>/);
  assert.ok(freeCreedSection, 'Missing #free-creed section markup');
  assert.match(freeCreedSection[0], /Apple Pencil/i, '#free-creed should mention Apple Pencil');
  assert.match(freeCreedSection[0], /Procreate/i, '#free-creed should mention Procreate');

  // Verify downloadable 4-page PDF exists, is valid %PDF-, reasonable size, and exposes zero raw emails
  const pdfPath = path.join(
    ROOT,
    'assets',
    'downloads',
    'Eliosa_Studio_Orthodox_Creed_Fingerprint_Calligraphy_Free_Printable.pdf'
  );
  const stat = fs.statSync(pdfPath);
  assert.ok(stat.size > 400_000, 'Orthodox Creed Printable PDF unexpectedly small');
  assert.ok(stat.size < 10 * 1024 * 1024, 'Orthodox Creed Printable PDF should stay under 10 MB');
  const raw = fs.readFileSync(pdfPath);
  assert.equal(raw.subarray(0, 5).toString('ascii'), '%PDF-', 'Orthodox Creed Printable must be a valid PDF');
  assert.doesNotMatch(
    raw.toString('latin1'),
    /(?:eliosastudio|marybye)@gmail\.com|mailto:/i,
    'Orthodox Creed Printable PDF must not expose raw email addresses'
  );

  // Verify transparent 300 DPI Procreate PNG overlays exist and have valid PNG signatures + RGBA color type (6)
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const procreateFiles = [
    ['procreateTracingBtn', 'Eliosa_Studio_Orthodox_Creed_Tracing_Overlay_Procreate_300dpi.png'],
    ['procreateBlankBtn', 'Eliosa_Studio_Orthodox_Creed_Blank_Lines_Overlay_Procreate_300dpi.png'],
  ];
  for (const [, filename] of procreateFiles) {
    const pngPath = path.join(ROOT, 'assets', 'downloads', filename);
    const pngStat = fs.statSync(pngPath);
    assert.ok(pngStat.size > 100_000, `Procreate PNG unexpectedly small: ${filename}`);
    assert.ok(pngStat.size < 5 * 1024 * 1024, `Procreate PNG should stay under 5 MB: ${filename}`);
    const buf = fs.readFileSync(pngPath);
    assert.equal(buf.subarray(0, 8).equals(pngSig), true, `Invalid PNG signature: ${filename}`);
    // IHDR chunk starts at byte 8 (4 len + 4 'IHDR'), width@16, height@20, bitDepth@24, colorType@25 (6 = RGBA)
    assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `Missing IHDR chunk: ${filename}`);
    assert.equal(buf.readUInt32BE(16), 2550, `Expected 2550px width (8.5in @ 300 DPI): ${filename}`);
    assert.equal(buf.readUInt32BE(20), 3300, `Expected 3300px height (11in @ 300 DPI): ${filename}`);
    assert.equal(buf[25], 6, `Expected RGBA color type (6) for transparent background: ${filename}`);
  }

  // Verify standalone shareable landing page creed-printable/index.html
  const landingPath = path.join(ROOT, 'creed-printable', 'index.html');
  const landingHtml = fs.readFileSync(landingPath, 'utf8');
  assert.match(landingHtml, /property="og:url" content="https:\/\/eliosastudio\.com\/creed-printable\/"/);
  assert.match(landingHtml, /property="og:image" content="https:\/\/eliosastudio\.com\/assets\/images\/creed_freebie_og\.jpg"/);
  assert.match(landingHtml, /id="creedLandingDownloadBtn"/);
  assert.match(landingHtml, /Eliosa_Studio_Orthodox_Creed_Fingerprint_Calligraphy_Free_Printable\.pdf/);
  assert.match(landingHtml, /id="ipad-guide"/, 'Landing page must include #ipad-guide section');
  assert.match(landingHtml, /iPad/i, 'Landing page must mention iPad');
  assert.match(landingHtml, /Apple Pencil/i, 'Landing page must mention Apple Pencil');
  assert.match(landingHtml, /Procreate/i, 'Landing page must mention Procreate');
  assert.match(landingHtml, /GoodNotes/i, 'Landing page must mention GoodNotes');
  for (const [btnId, filename] of procreateFiles) {
    const btnMatch = landingHtml.match(new RegExp(`<a\\b[^>]*id="${btnId}"[^>]*>`));
    assert.ok(btnMatch, `Landing page missing #${btnId}`);
    assert.ok(
      btnMatch[0].includes(`href="../assets/downloads/${filename}"`),
      `#${btnId} must link to ../assets/downloads/${filename}`
    );
    assert.ok(
      btnMatch[0].includes(`download="${filename}"`),
      `#${btnId} must set download="${filename}"`
    );
  }
  assert.doesNotMatch(landingHtml, /(?:eliosastudio|marybye)@gmail\.com|mailto:/i, 'Landing page must not expose raw email');

  // Verify all local assets referenced by creed-printable/index.html exist
  for (const m of landingHtml.matchAll(/\b(?:src|href)="(\.\.[^"]+)"/g)) {
    const clean = decodeURIComponent(m[1].split('?')[0].split('#')[0]);
    const resolved = path.resolve(path.dirname(landingPath), clean);
    assert.ok(fs.existsSync(resolved) && fs.statSync(resolved).size > 0, `Broken relative asset in creed-printable: ${m[1]}`);
  }

  // Verify preview images exist
  for (const img of ['creed_freebie_preview.jpg', 'creed_freebie_og.jpg']) {
    const imgPath = path.join(ROOT, 'assets', 'images', img);
    assert.ok(fs.existsSync(imgPath) && fs.statSync(imgPath).size > 30_000, `Missing or tiny preview image: ${img}`);
  }

  // Verify deploy workflow stages creed-printable/
  assert.match(deployYml, /cp -R creed-printable _site\/creed-printable/, 'deploy.yml must stage creed-printable/ into _site/');
});
