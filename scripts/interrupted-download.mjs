import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {webkit} from 'playwright';

const html = await readFile(process.argv[2] ?? 'index.html');
const cutoff = html.indexOf('<style id="photo-css"');
assert.ok(cutoff > 0);
let interruptedRequest = false;
let closeInterruptedResponse;
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname !== '/index.html') return response.writeHead(404).end();
  const interrupt = url.searchParams.has('interrupted') && !interruptedRequest;
  if (interrupt) interruptedRequest = true;
  // Close after sending fewer bytes than promised, as in a failed connection.
  response.writeHead(200, {
    'Content-Type':'text/html; charset=utf-8',
    'Content-Length':html.length,
    'Cache-Control':'no-store',
    'Connection':'close'
  });
  if (interrupt) {
    response.write(html.subarray(0, cutoff));
    closeInterruptedResponse = () => response.end();
  } else {
    response.end(html);
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

const executablePath = process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE;
let browser;
try {
  browser = await webkit.launch(executablePath ? {executablePath} : {});
  const context = await browser.newContext({viewport:{width:375,height:812},reducedMotion:'reduce'});
  const base = 'http://127.0.0.1:' + server.address().port + '/index.html';
  await context.route('**/*', route => route.request().url().startsWith(base)
    ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.goto(base + '?interrupted#day-15', {waitUntil:'commit'});
  await page.locator('#tab-15[aria-selected="true"]').waitFor();
  await Promise.all([
    page.waitForEvent('requestfailed'),
    closeInterruptedResponse()
  ]);

  const hotel = page.getByRole('button', {name:'Calcular con ByWard y Le Roberval'});
  const amount = page.locator('#amount-quebec-hotel');
  const exchange = page.locator('#fx');
  const exact = page.locator('#exact-total');
  const initialExchange = await exchange.inputValue();
  const initialTotal = await exact.textContent();
  await hotel.click();
  const hotelAmount = await amount.inputValue();
  assert.ok(Number(hotelAmount) > 0);
  const editedExchange = String(Number(initialExchange) + 0.02);
  await exchange.fill(editedExchange);
  const editedTotal = await exact.textContent();
  assert.notEqual(editedTotal, initialTotal);
  assert.equal(await page.locator('img[data-photo][src]').count(), 0);

  await page.locator('.brand').click();
  await page.locator('.hero-copy a[href="#entrada-canada"]').click();
  const currentAddress = page.url();
  assert.equal(new URL(currentAddress).hash, '#entrada-canada');
  await Promise.all([
    page.waitForNavigation({waitUntil:'load'}),
    page.evaluate(() => setTimeout(() => location.reload(), 0))
  ]);
  await page.waitForFunction(() => performance.getEntriesByType('navigation')[0]?.type === 'reload');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  assert.equal(page.url(), currentAddress);
  assert.equal(await amount.inputValue(), hotelAmount, 'Confirmed lodging must survive reloading the interrupted document');
  assert.equal(await exchange.inputValue(), editedExchange, 'An edited field must also survive the interruption');
  assert.equal(await exact.textContent(), editedTotal);
  assert.ok(await page.locator('img[data-photo][src]').count() > 0);

  await page.locator('#reset-budget').click();
  await page.reload({waitUntil:'load'});
  assert.equal(await amount.inputValue(), '');
  assert.equal(await exchange.inputValue(), initialExchange);
  assert.equal(await exact.textContent(), initialTotal);

  await hotel.click();
  await page.goto(base + '?fresh#presupuesto', {waitUntil:'load'});
  assert.equal(await amount.inputValue(), '', 'A new navigation must start from the default amounts');
  assert.equal(await exact.textContent(), initialTotal);
} finally {
  closeInterruptedResponse?.();
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
console.log('PASS interrupted download, same-tab reload, edit, reset and fresh navigation');
