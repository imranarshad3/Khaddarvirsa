import puppeteer from 'puppeteer-core';

async function testSubmit() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  
  await page.goto('https://khaddarvirsa.store/product/cotton-khaddi-kk-626', { waitUntil: 'networkidle2' });
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find(x => (x.innerText || '').toLowerCase().includes('add to cart'));
    if (b) b.click();
  });
  await new Promise(r => setTimeout(r, 1000));
  await page.goto('https://khaddarvirsa.store/checkout', { waitUntil: 'networkidle2' });
  await page.waitForSelector('#name');

  // Fill in fields
  await page.type('#name', 'Imran QA Test');
  await page.type('#phone', '12345'); // invalid phone
  await page.type('#city', 'Lahore');
  await page.type('#address', 'Main Boulevard, Gulberg III, House 12');

  console.log('Clicking the Confirm Order button (Index 2)...');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button[type="submit"]'));
    const confirmBtn = btns.find(b => (b.innerText || '').includes('CONFIRM ORDER') || (b.innerText || '').includes('Confirm order'));
    confirmBtn.click();
  });

  await new Promise(r => setTimeout(r, 3000));
  const result = await page.evaluate(() => {
    const alert = document.querySelector('[role="alert"]');
    return {
      alertText: alert ? alert.innerText : null,
      currentUrl: window.location.href
    };
  });
  console.log('Result after clicking Confirm Order with invalid phone:', result);

  await page.screenshot({ path: 'docs/screenshots/live_audit/10-phone-validation-error-confirmed.jpg' });
  await browser.close();
}

testSubmit().catch(console.error);
