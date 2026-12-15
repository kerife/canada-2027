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
  for (const id of ['day-23', 'calendario-reservas', 'catarata-o-esqui', 'funciones-con-boleto']) {
    const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce'});
    await page.goto(base + '#' + id, {waitUntil:'commit'});
    await page.waitForFunction(id => {
      const item = document.getElementById(id);
      if (!item || document.readyState !== 'loading') return false;
      if (item.matches('.print-day')) return !item.hidden && document.querySelector('#tab-23').ariaSelected === 'true';
      return item.open && item.firstElementChild === document.activeElement;
    }, id, {timeout:5000});
    let changedDestination;
    if (id === 'day-23') await page.locator('#tab-24').tap();
    if (id === 'calendario-reservas') await page.locator('#calendario-reservas > summary').tap();
    if (id === 'funciones-con-boleto') await page.locator('#option-nikamu').check();
    if (id === 'catarata-o-esqui') {
      await page.locator('.brand').tap();
      await page.locator('.hero-links a[href="#entrada-canada"]').tap();
      changedDestination = page.locator('#entrada-canada > summary');
      await changedDestination.waitFor({state:'visible'});
    }
    sendPhotos();
    sendPhotos = undefined;
    await page.waitForLoadState('load');
    if (id === 'day-23') assert.equal(await page.locator('#tab-24').getAttribute('aria-selected'), 'true');
    if (id === 'calendario-reservas') assert.equal(await page.locator('#calendario-reservas').evaluate(el => el.open), false);
    if (id === 'funciones-con-boleto') assert.equal(await page.locator('#option-nikamu').isChecked(), true);
    if (changedDestination) {
      await page.waitForFunction(() => {
        const summary = document.querySelector('#entrada-canada > summary');
        return summary === document.activeElement && summary.parentElement.open &&
          summary.getBoundingClientRect().top >= document.querySelector('.topbar').getBoundingClientRect().bottom;
      });
    }
    await page.close();
  }
  console.log('PASS enlaces al día, reservas, excursiones, funciones y eTA antes de descargar las fotos');
} finally {
  sendPhotos?.();
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
