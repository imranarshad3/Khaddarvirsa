import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = '/usr/bin/google-chrome';
const BASE_URL = 'https://khaddarvirsa.store';
const SCREENSHOT_DIR = 'docs/screenshots/live_audit';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function runAudit() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });

  const report = {
    timestamp: new Date().toISOString(),
    desktop: {},
    mobile: {},
    search: {},
    products: {},
    cart: {},
    checkout: {},
    policies: {},
    consoleErrors: [],
    failedRequests: []
  };

  const page = await browser.newPage();

  // Listen to console and request failures
  page.on('console', msg => {
    if (msg.type() === 'error') {
      report.consoleErrors.push({ text: msg.text(), location: msg.location() });
    }
  });

  page.on('requestfailed', req => {
    report.failedRequests.push({
      url: req.url(),
      error: req.failure()?.errorText,
      method: req.method()
    });
  });

  console.log('--- 1. Auditing Desktop Homepage ---');
  await page.setViewport({ width: 1280, height: 800 });
  const t0 = Date.now();
  const hpRes = await page.goto(BASE_URL, { waitUntil: 'networkidle2', timeout: 30000 });
  const hpLoadTime = Date.now() - t0;

  const perfMetrics = await page.evaluate(() => {
    const timing = performance.getEntriesByType('navigation')[0];
    return timing ? {
      domContentLoaded: Math.round(timing.domContentLoadedEventEnd - timing.startTime),
      loadComplete: Math.round(timing.loadEventEnd - timing.startTime),
      ttfb: Math.round(timing.responseStart - timing.requestStart)
    } : null;
  });

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-desktop-home.jpg'), fullPage: false });
  report.desktop.homepage = {
    status: hpRes.status(),
    loadTimeMs: hpLoadTime,
    perfMetrics
  };

  console.log('--- 2. Auditing Search Functionality ---');
  // Look for search input
  const searchInput = await page.$('input[placeholder*="Search"]');
  if (searchInput) {
    await searchInput.type('Khaddi');
    await page.waitForNetworkIdle({ timeout: 4000 }).catch(() => {});
    await new Promise(r => setTimeout(r, 1000));
    const suggestions = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('a[href*="/product/"]'));
      return items.slice(0, 5).map(el => ({ text: el.innerText.trim(), href: el.getAttribute('href') }));
    });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-search-khaddi.jpg') });
    report.search.khaddi = suggestions;

    // Clear and type Winter
    await searchInput.click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    await searchInput.type('Winter');
    await page.waitForNetworkIdle({ timeout: 4000 }).catch(() => {});
    await new Promise(r => setTimeout(r, 1000));
    const winterSuggestions = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('a[href*="/product/"]'));
      return items.slice(0, 5).map(el => ({ text: el.innerText.trim(), href: el.getAttribute('href') }));
    });
    report.search.winter = winterSuggestions;
  } else {
    report.search.error = 'Search input not found on homepage';
  }

  console.log('--- 3. Auditing Mobile Responsiveness (iPhone 14) ---');
  const mobilePage = await browser.newPage();
  await mobilePage.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await mobilePage.goto(BASE_URL, { waitUntil: 'networkidle2', timeout: 30000 });
  await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, '03-mobile-home.jpg') });

  // Check mobile hamburger menu
  const menuBtn = await mobilePage.$('button[aria-label*="menu" i], button[aria-label*="navigation" i], [aria-label*="Menu"]');
  let menuOpened = false;
  if (menuBtn) {
    const box = await menuBtn.boundingBox();
    report.mobile.hamburger = { found: true, box };
    await menuBtn.click();
    await new Promise(r => setTimeout(r, 800));
    await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, '04-mobile-drawer.jpg') });
    menuOpened = true;
    report.mobile.drawerOpened = true;
  } else {
    // try finding by SVG or button inside header
    const btns = await mobilePage.$$('header button');
    report.mobile.headerButtonsCount = btns.length;
    if (btns.length > 0) {
      await btns[0].click();
      await new Promise(r => setTimeout(r, 800));
      await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, '04-mobile-drawer.jpg') });
    }
  }

  // Check CTA button "Shop Winter Khaddar" or main button
  const cta = await mobilePage.evaluate(() => {
    const links = Array.from(document.querySelectorAll('a, button'));
    const btn = links.find(l => l.innerText.toLowerCase().includes('winter') || l.innerText.toLowerCase().includes('shop'));
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { text: btn.innerText.trim(), width: r.width, height: r.height, top: r.top };
  });
  report.mobile.mainCta = cta;
  await mobilePage.close();

  console.log('--- 4. Auditing Product Pages (5+ Products) ---');
  const testProducts = [
    '/product/cotton-khaddi-kk-626',
    '/product/cotton-khaddi-kk-652',
    '/product/cotton-khaddi-kk-665',
    '/product/winter-collection-kv-508',
    '/product/winter-collection-kv-112'
  ];

  for (const prodUrl of testProducts) {
    console.log(`Checking ${prodUrl}...`);
    await page.goto(`${BASE_URL}${prodUrl}`, { waitUntil: 'networkidle2', timeout: 20000 });
    const pInfo = await page.evaluate(() => {
      const h1 = document.querySelector('h1')?.innerText?.trim() || '';
      const priceEls = Array.from(document.querySelectorAll('*')).filter(el => el.children.length === 0 && (el.innerText || '').includes('Rs'));
      const prices = priceEls.map(el => (el.innerText || '').trim()).filter((v, i, a) => v && a.indexOf(v) === i);
      const saleBadge = Array.from(document.querySelectorAll('*')).find(el => {
        const txt = (el.innerText || '').toLowerCase();
        return txt.includes('sale') || txt.includes('% off');
      });
      const addToCart = Array.from(document.querySelectorAll('button')).find(b => {
        const txt = (b.innerText || '').toLowerCase();
        return txt.includes('add to') || txt.includes('bag') || txt.includes('cart');
      });
      const buyNow = Array.from(document.querySelectorAll('button, a')).find(b => {
        const txt = (b.innerText || '').toLowerCase();
        return txt.includes('buy');
      });
      const images = Array.from(document.querySelectorAll('img')).map(img => ({
        src: img.src,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        displayedWidth: img.width,
        displayedHeight: img.height,
        complete: img.complete
      }));
      // Check for size or variant options
      const selects = Array.from(document.querySelectorAll('select, [role="radiogroup"], input[type="radio"]'));
      return {
        h1,
        prices,
        hasSaleBadge: Boolean(saleBadge),
        saleBadgeText: saleBadge?.innerText?.trim(),
        hasAddToCart: Boolean(addToCart),
        addToCartText: addToCart?.innerText?.trim(),
        hasBuyNow: Boolean(buyNow),
        hasVariantSelector: selects.length > 0,
        images: images.filter(i => i.src.includes('products') || i.src.includes('vercel-storage') || i.src.includes('kamalia'))
      };
    });
    report.products[prodUrl] = pInfo;
  }
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-product-detail.jpg') });

  console.log('--- 5. Auditing Cart & Shipping Logic ---');
  // Clear cart first by clearing localStorage / cookies
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  // Navigate to product KK-626 (Rs 1,699 < Rs 2,000 threshold)
  await page.goto(`${BASE_URL}/product/cotton-khaddi-kk-626`, { waitUntil: 'networkidle2' });
  const addBtn = await page.evaluateHandle(() => {
    return Array.from(document.querySelectorAll('button')).find(b => (b.innerText || '').toLowerCase().includes('add'));
  });
  if (addBtn) {
    await addBtn.click();
    await new Promise(r => setTimeout(r, 1500));
  }

  // Go to cart-detail
  await page.goto(`${BASE_URL}/cart-detail`, { waitUntil: 'networkidle2' });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-cart-under-2000.jpg') });

  const cartState1 = await page.evaluate(() => {
    const text = document.body.innerText;
    return {
      subtotalMatch: text.match(/Subtotal[^\n]*\n*([^\n]+)/i)?.[1]?.trim(),
      deliveryMatch: text.match(/Delivery[^\n]*\n*([^\n]+)/i)?.[1]?.trim() || text.match(/Shipping[^\n]*\n*([^\n]+)/i)?.[1]?.trim(),
      totalMatch: text.match(/Total[^\n]*\n*([^\n]+)/i)?.[1]?.trim(),
      freeDeliveryNotice: text.includes('Free delivery') || text.includes('Free Shipping'),
      bodySample: text.slice(0, 1500)
    };
  });
  report.cart.under2000 = cartState1;

  // Now increase quantity to 2 to exceed Rs 2,000
  const plusBtn = await page.evaluateHandle(() => {
    return Array.from(document.querySelectorAll('button')).find(b => (b.innerText || '').includes('+') || (b.getAttribute('aria-label') || '').includes('Increase'));
  });
  if (plusBtn) {
    try {
      await plusBtn.click();
      await new Promise(r => setTimeout(r, 2000));
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-cart-over-2000.jpg') });
      const cartState2 = await page.evaluate(() => {
        const text = document.body.innerText;
        return {
          subtotalMatch: text.match(/Subtotal[^\n]*\n*([^\n]+)/i)?.[1]?.trim(),
          deliveryMatch: text.match(/Delivery[^\n]*\n*([^\n]+)/i)?.[1]?.trim() || text.match(/Shipping[^\n]*\n*([^\n]+)/i)?.[1]?.trim(),
          totalMatch: text.match(/Total[^\n]*\n*([^\n]+)/i)?.[1]?.trim()
        };
      });
      report.cart.over2000 = cartState2;
    } catch (e) {
      report.cart.over2000Error = e.message;
    }
  }

  console.log('--- 6. Auditing Checkout Flow & Validation ---');
  await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'networkidle2' });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-checkout-form.jpg') });

  // Test form validation: fill invalid phone
  await page.type('#name', 'Test User');
  await page.type('#phone', '12345'); // invalid!
  await page.type('#city', 'Lahore');
  await page.type('#address', 'Test Street House 123');

  // Click Submit
  const submitBtn = await page.$('button[type="submit"]');
  if (submitBtn) {
    await submitBtn.click();
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-checkout-validation-error.jpg') });
    const errorText = await page.evaluate(() => {
      const err = document.querySelector('[role="alert"], .text-sale, .text-red-600');
      return err?.innerText?.trim() || null;
    });
    report.checkout.phoneValidationError = errorText;
  }

  console.log('--- 7. Auditing Policy Pages & Trust Signals ---');
  const policyUrls = ['/about-us', '/contact', '/faq', '/return-policy', '/terms', '/privacy-policy'];
  for (const pol of policyUrls) {
    await page.goto(`${BASE_URL}${pol}`, { waitUntil: 'networkidle2' });
    const pageData = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        isComingSoon: text.includes('coming soon') || text.includes('writing it now'),
        hasContactInfo: text.includes('+92') || text.includes('0342'),
        hasAddress: text.includes('GT Road') || text.includes('Kamalia') || text.includes('Shop') || text.includes('Floor'),
        sample: text.slice(0, 600)
      };
    });
    report.policies[pol] = pageData;
  }

  // Check for customer reviews anywhere
  const reviewWidgets = await page.evaluate(() => {
    return {
      loox: Boolean(document.querySelector('.loox-reviews-default, [id*="loox"]')),
      judgeme: Boolean(document.querySelector('.jdgm-widget, [id*="judgeme"]')),
      customReviews: Array.from(document.querySelectorAll('*')).some(el => (el.innerText || '').toLowerCase().includes('customer reviews') || (el.innerText || '').toLowerCase().includes('verified buyer'))
    };
  });
  report.reviewAuthenticity = reviewWidgets;

  await browser.close();

  fs.writeFileSync('scripts/e2e_audit_report.json', JSON.stringify(report, null, 2));
  console.log('Audit completed successfully! Saved to scripts/e2e_audit_report.json');
}

runAudit().catch(err => {
  console.error('Audit run failed:', err);
  process.exit(1);
});
