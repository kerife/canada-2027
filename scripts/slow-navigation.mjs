import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';

const html = await readFile('index.html', 'utf8');
const photos = html.indexOf('<style id="photo-css"');
assert.ok(photos > 0);
let sendPhotos;
const server = createServer((request, response) => {
  if (request.url !== '/index.html') return response.writeHead(404).end();
  response.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
  response.write(html.slice(0, photos));
  sendPhotos = () => response.end(html.slice(photos));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch();
try {
  const base = 'http://127.0.0.1:' + server.address().port + '/index.html';
  for (const id of ['day-23', 'calendario-reservas', 'catarata-o-esqui', 'funciones-con-boleto', 'hoteles', 'presupuesto']) {
    const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce'});
    await page.goto(base + '#' + id, {waitUntil:'commit'});
    await page.waitForFunction(id => {
      const item = document.getElementById(id);
      if (!item || document.readyState !== 'loading') return false;
      if (item.matches('.print-day')) return !item.hidden && document.querySelector('#tab-23').ariaSelected === 'true';
      if (item.matches('section')) {
        const heading = item.querySelector('h2').getBoundingClientRect();
        const firstLink = item.querySelector('a').getBoundingClientRect();
        const header = document.querySelector('.topbar').getBoundingClientRect();
        return heading.top >= header.bottom && firstLink.bottom <= innerHeight;
      }
      return item.open && item.firstElementChild === document.activeElement;
    }, id, {timeout:5000});
    let changedDestination;
    let readingControl;
    if (id === 'day-23') await page.locator('#tab-24').tap();
    if (id === 'calendario-reservas') readingControl = page.locator('#calendario-reservas > summary');
    if (id === 'funciones-con-boleto') readingControl = page.locator('#option-aura-quebec');
    if (id === 'presupuesto') readingControl = page.getByText('Supuestos y alcance del presupuesto', {exact:true});
    if (id === 'hoteles') {
      await page.locator('.hotel-city-links a').first().tap();
      changedDestination = page.locator('#hotel-city-0');
    }
    if (readingControl) await readingControl.tap();
    if (id === 'catarata-o-esqui') {
      await page.locator('.brand').tap();
      await page.locator('.hero-links a[href="#entrada-canada"]').tap();
      changedDestination = page.locator('#entrada-canada > summary');
      await changedDestination.waitFor({state:'visible'});
    }
    const before = readingControl && await readingControl.boundingBox();
    sendPhotos();
    sendPhotos = undefined;
    await page.waitForLoadState('load');
    if (id === 'day-23') assert.equal(await page.locator('#tab-24').getAttribute('aria-selected'), 'true');
    if (id === 'calendario-reservas') assert.equal(await page.locator('#calendario-reservas').evaluate(el => el.open), false);
    if (id === 'funciones-con-boleto') assert.equal(await readingControl.isChecked(), true);
    if (readingControl) {
      await page.waitForFunction(() => document.readyState === 'complete');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      const after = await readingControl.boundingBox();
      assert.ok(Math.abs(before.y - after.y) <= 2, `Se movió el control de ${id}: ${before.y} → ${after.y}`);
      assert.ok(await readingControl.evaluate(el => el === document.activeElement), `Se perdió el foco de ${id}`);
    }
    if (changedDestination) {
      await page.waitForFunction(element => {
        const rect = element.getBoundingClientRect();
        return document.activeElement === element &&
          rect.top >= document.querySelector('.topbar').getBoundingClientRect().bottom && rect.bottom <= innerHeight;
      }, await changedDestination.elementHandle(), {timeout:3000});
      if (id === 'catarata-o-esqui') assert.ok(await changedDestination.evaluate(el => el.parentElement.open));
    }
    await page.close();
  }
  console.log('PASS enlaces al día, reservas, excursiones, funciones, hoteles, presupuesto y eTA antes de descargar las fotos');
} finally {
  sendPhotos?.();
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
