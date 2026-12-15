import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {open, readyPhotos} from './common.mjs';

const {browser, page, errors}=await open();
try {
  await page.locator('.hero-links a[href="#hoteles"]').click();
  assert.equal(await page.locator('.hotel-card').count(), 7);
  assert.match(await page.locator('#hoteles').textContent(), /Royal William/);
  assert.match(await page.locator('#hoteles').textContent(), /Quality Inn/);
  const base=parseFloat(await page.locator('#fx').inputValue());
  const buffer=parseFloat(await page.locator('#fx-buffer').inputValue());
  const effective=Math.round(base*(1+buffer)*100)/100;
  const rows=[
    ['#amount-quebec-hotel', '809'],
    ['#amount-ottawa-hotel', '185.50'],
    ['#hotel-scenario', '900'],
  ];
  const original=await page.locator('#exact-total').textContent();
  for(const [selector, amount] of rows) await page.locator(selector).fill(amount);
  const after=await page.locator('#exact-total').textContent();
  const subtotal=text=>Number(text.match(/subtotal (.*?) CAD\/persona/)[1].replaceAll(',',''));
  assert.equal(Math.round((subtotal(after)-subtotal(original))*100),144450);
  assert.match(after, /Importe conocido/);
  const fxText=await page.locator('#fx-breakdown').textContent();
  assert.ok(fxText.includes(String(effective)));
  await page.locator('#option-montmorency').check();
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-subtotal(after))*100),1998);
  await page.locator('#reset-budget').click();
  assert.equal(await page.locator('#exact-total').textContent(),original);

  await page.locator('a[href="#entrada-canada"]').first().click();
  await page.locator('#entrada-canada[open]').waitFor({state:'visible'});
  assert.match(await page.locator('#entrada-canada').innerText(), /25 de febrero de 2027/);
  await page.locator('[data-itinerary-view="list"]').click();
  for(const [day, term] of [[15,/Montmorency/],[22,/Damas/],[23,/Tremblant/],[24,/Danza Contemporánea/i]]) {
    assert.match(await page.locator('#day-'+day).textContent(),term);
  }
  const positions=await page.locator('details').evaluateAll(nodes=>nodes.map(el=>el.open));
  await page.evaluate(()=>dispatchEvent(new Event('beforeprint')));
  assert.equal(await page.locator('.print-day:visible').count(),13);
  assert.equal(await page.locator('details:not([open])').count(),0);
  await page.evaluate(()=>dispatchEvent(new Event('afterprint')));
  assert.deepEqual(await page.locator('details').evaluateAll(nodes=>nodes.map(el=>el.open)),positions);
  assert.deepEqual(errors,[]);
} finally {await browser.close();}

const offline=await chromium.launch();
try {
  const context=await offline.newContext({offline:true});
  const page=await context.newPage();
  await page.goto(pathToFileURL(resolve('index.html')).href);
  await page.locator('[data-itinerary-view="list"]').click();
  await readyPhotos(page);
  assert.equal(await page.locator('img').evaluateAll(list=>list.filter(img=>!img.naturalWidth).length),0);
  assert.equal(await page.locator('.print-day:visible').count(),13);
} finally {await offline.close();}
console.log('PASS fechas, hoteles, excursión, divisas, documentos, impresión y uso sin conexión');
