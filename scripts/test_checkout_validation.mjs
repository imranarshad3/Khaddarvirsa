import puppeteer from 'puppeteer-core';

async function testValidation() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  
  console.log('1. Adding item to cart...');
  await page.goto('https://khaddarvirsa.store/product/cotton-khaddi-kk-626', { waitUntil: 'networkidle2' });
  
  // Click Add to Cart
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => (x.innerText || '').toLowerCase().includes('add to cart'));
    if (b) b.click();
  });
  await new Promise(r => setTimeout(r, 1500));

  console.log('2. Navigating to /checkout...');
  await page.goto('https://khaddarvirsa.store/checkout', { waitUntil: 'networkidle2' });
  
  await page.waitForSelector('#name', { timeout: 10000 });
  console.log('Checkout page loaded with #name field present.');

  // Test 1: Invalid Phone Number '12345'
  console.log('3. Testing invalid phone submission...');
  await page.type('#name', 'Imran QA Test');
  await page.type('#phone', '12345');
  await page.type('#city', 'Lahore');
  await page.type('#address', 'Main Boulevard, Gulberg III, House 12');

  const submitBtn = await page.$('button[type="submit"]');
  await submitBtn.click();
  await new Promise(r => setTimeout(r, 2500));

  const errorResult = await page.evaluate(() => {
    const alert = document.querySelector('[role="alert"]');
    return alert ? alert.innerText : null;
  });
  console.log('Validation Error displayed for 12345:', errorResult);

  // Test 2: Check Client-side HTML5 input attributes
  const phoneInputAttributes = await page.evaluate(() => {
    const el = document.getElementById('phone');
    return {
      type: el.getAttribute('type'),
      required: el.hasAttribute('required'),
      pattern: el.getAttribute('pattern'),
      minLength: el.getAttribute('minlength'),
      maxLength: el.getAttribute('maxlength'),
      placeholder: el.getAttribute('placeholder')
    };
  });
  console.log('Phone Input HTML attributes:', phoneInputAttributes);

  await browser.close();
}

testValidation().catch(console.error);
