// Renders book.html to book.pdf with headless Chromium.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.join(__dirname, 'book.html'), { waitUntil: 'load' });
  await page.pdf({ path: path.join(__dirname, 'Christmas-Coloring-Activity-Book.pdf'), width: '8.5in', height: '11in', printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log('Wrote book.pdf');
})();
