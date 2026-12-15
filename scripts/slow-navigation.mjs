import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium, webkit} from 'playwright';

const html = await readFile('index.html', 'utf8');
const photos = html.indexOf('<style id="photo-css"');
const presentationSource = await readFile('src/pase2.js', 'utf8');
const presentation = html.indexOf('<script>' + presentationSource);
assert.ok(presentation > 0 && photos > presentation);
let sendPresentation;
let sendPhotos;
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname !== '/index.html') return response.writeHead(404).end();
  response.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
  if (url.searchParams.has('stages')) {
    response.write(html.slice(0, presentation));
    sendPresentation = () => response.write(html.slice(presentation, photos) +
      '<script>window.presentationBytesDelivered = true;</script>');
  } else {
    response.write(html.slice(0, photos));
  }
  sendPhotos = () => response.end(html.slice(photos));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const executablePath = process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE;
const browser = executablePath ? await webkit.launch({executablePath}) : await chromium.launch();
try {
  const base = 'http://127.0.0.1:' + server.address().port + '/index.html';
  // Someone can already change dates and open a stop before its enhanced layout arrives.
  const staged = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await staged.goto(base + '?stages#day-13', {waitUntil:'commit'});
  const card = staged.locator('#day-14 .activity-card[data-slot="1"]');
  await staged.locator('#tab-14').tap();
  const early = card.locator('.place-story > summary');
  await early.tap();
  await early.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
  const original = await early.boundingBox();
  assert.ok(original && await early.evaluate(el => el.parentElement.open));
  sendPresentation();
  sendPresentation = undefined;
  const enhanced = card.locator('.stop-details > summary');
  await enhanced.waitFor({state:'visible'});
  sendPhotos();
  sendPhotos = undefined;
  await staged.waitForLoadState('load');
  await staged.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
  assert.equal(new URL(staged.url()).hash, '#day-13');
  assert.equal(await staged.locator('#tab-14').getAttribute('aria-selected'), 'true');
  assert.ok(await enhanced.evaluate(el => el.parentElement.open && document.activeElement === el));
  const settled = await enhanced.boundingBox();
  assert.ok(settled && Math.abs(settled.y - original.y) <= 3,
    `La parada cambió de posición durante la descarga: ${original.y} → ${settled?.y}`);
  await staged.close();
  // Release a real press after the renderer receives the script that replaces its target.
  for (const gesture of executablePath ? ['mouse'] : ['mouse', 'touch', 'touchcancel']) {
    const touch = gesture !== 'mouse';
    const page = await browser.newPage({
      viewport: touch ? {width:390,height:844} : {width:1280,height:900},
      hasTouch:touch, isMobile:touch, reducedMotion:'reduce'
    });
    await page.goto(base + '?stages#day-13', {waitUntil:'commit'});
    const dayTab = page.locator('#tab-14');
    if (touch) await dayTab.tap();
    else await dayTab.click();
    const heldCard = page.locator('#day-14 .activity-card[data-slot="1"]');
    const summary = heldCard.locator('.place-story > summary');
    await summary.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
    const earlyNode = await summary.elementHandle();
    const bounds = await summary.boundingBox();
    assert.ok(bounds && !await summary.evaluate(el => el.parentElement.open));
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    const touchInput = touch && await page.context().newCDPSession(page);
    if (touchInput) await touchInput.send('Input.dispatchTouchEvent', {
      type:'touchStart', touchPoints:[{x,y}]
    });
    else {
      await page.mouse.move(x,y);
      await page.mouse.down();
    }
    sendPresentation();
    sendPresentation = undefined;
    await page.waitForFunction(() => window.presentationBytesDelivered);
    if (touch) {
      sendPhotos();
      sendPhotos = undefined;
      await page.waitForLoadState('load');
    }
    const remained = await earlyNode.evaluate(el => el.isConnected);
    if (touchInput) await touchInput.send('Input.dispatchTouchEvent', {
      type: gesture === 'touchcancel' ? 'touchCancel' : 'touchEnd', touchPoints:[]
    });
    else await page.mouse.up();
    sendPhotos?.();
    sendPhotos = undefined;
    const summaryAfter = heldCard.locator('.stop-details > summary');
    await summaryAfter.waitFor();
    await page.waitForLoadState('load');
    assert.ok(remained, `El resumen se reemplazó durante ${gesture}`);
    assert.equal(await summaryAfter.evaluate(el => el.parentElement.open), gesture !== 'touchcancel');
    if(gesture !== 'touchcancel') await page.waitForFunction(el => document.activeElement === el,
      await summaryAfter.elementHandle(), {timeout:3000});
    assert.equal(await dayTab.getAttribute('aria-selected'), 'true');
    await page.close();
  }
  // A shared link should reach its heading or amount while the photo album is in transit.
  for (const id of ['centre-stay', 'amount-ottawa-hotel', 'amount-anniversary', 'budget-summary', 'aniversario', 'recorrido']) {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
    await page.goto(base + '#' + id, {waitUntil:'commit'});
    const targetIsReadable = id => {
      const target = document.getElementById(id);
      if (!target) return false;
      const label = target.matches('aside,section') ? target.querySelector('h2,h3') : target;
      const rect = label.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + 10, rect.top + 8);
      return rect.height > 0 && rect.top >= document.querySelector('.topbar').getBoundingClientRect().bottom - 1 &&
        rect.top < innerHeight - 16 && (label.contains(hit) || hit?.contains(label));
    };
    await page.waitForFunction(targetIsReadable, id, {timeout:4000}).catch(error => { throw new Error('Destino '+id, {cause:error}); });
    assert.equal(await page.evaluate(() => document.readyState), 'loading');
    sendPhotos();
    sendPhotos = undefined;
    await page.waitForLoadState('load');
    await page.waitForFunction(targetIsReadable, id);
    await page.close();
  }
  for (const [entrance, room] of [['centre-stay', 0], ['centre-stay', 1], ['hoteles', 1]]) {
    const context = await browser.newContext({
      viewport:{width:320,height:640}, hasTouch:true, isMobile:true, reducedMotion:'reduce'
    });
    await context.route('https://**/*', route => route.fulfill({
      contentType:'text/html', body:'<title>Proveedor de prueba</title><p>Consulta de habitación</p>'
    }));
    const page = await context.newPage();
    await page.goto(base + '#' + entrance, {waitUntil:'commit'});
    await page.locator('.stop-details').first().waitFor({state:'attached'});
    const hotel = page.locator('article[aria-labelledby="centre-stay"]');
    await hotel.locator(':scope > details > summary').tap();
    const link = hotel.locator('.stay-booking > li > a:first-child').nth(room);
    await link.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
    const before = await link.boundingBox();
    assert.ok(before && await page.evaluate(() => document.readyState) === 'loading');
    const [provider] = await Promise.all([context.waitForEvent('page'), link.tap()]);
    await provider.waitForLoadState('domcontentloaded');
    sendPhotos();
    sendPhotos = undefined;
    await page.waitForLoadState('load');
    await provider.close();
    await page.bringToFront();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    const after = await link.boundingBox();
    assert.ok(after && Math.abs(after.y - before.y) <= 3,
      `El enlace de alojamiento cambió de posición al volver a #${entrance}: ${before.y} → ${after?.y}`);
    assert.ok(await link.evaluate(el => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return el.closest('details').open && box.bottom <= innerHeight && el.contains(hit);
    }));
    assert.equal(new URL(page.url()).hash, '#' + entrance);
    await context.close();
  }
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
    const hadFocus = readingControl && await readingControl.evaluate(el => el === document.activeElement);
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
      assert.equal(await readingControl.evaluate(el => el === document.activeElement), hadFocus, `Se perdió el foco de ${id}`);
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
  console.log('PASS lectura de la parada durante el cambio de presentación y enlaces al día, reservas, excursiones, funciones, hoteles, presupuesto y eTA antes de descargar las fotos');
} finally {
  sendPresentation?.();
  sendPhotos?.();
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
