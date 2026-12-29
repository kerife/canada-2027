import assert from 'node:assert/strict';
import {open} from './common.mjs';

const performances = [
  ['aura-quebec', 15, 85.08], ['nikamu', 17, 82], ['symbio', 18, 40],
  ['danza-ottawa', 18, 66], ['mercure-cine', 20, 34.50], ['mem-vive-voix', 20, 33], ['danza-montreal-23', 23, 98], ['danza-montreal-24', 24, 118],
];

async function dailyAmounts(page) {
  return page.locator('#daily-costs tr').evaluateAll(rows =>
    Object.fromEntries(rows.map(row => [parseInt(row.cells[0].textContent), row.cells[1].textContent]))
  );
}

async function subtotalCents(page) {
  const detail = await page.locator('#exact-total').textContent();
  const amount = detail.match(/subtotal ([\d,.]+) CAD\/persona/)[1];
  return Math.round(Number(amount.replaceAll(',', '')) * 100);
}

for (const width of [320, 375, 1440]) {
  const {browser, page, errors} = await open(width, width < 600 ? 812 : 900);
  try {
    const base = await subtotalCents(page);
    const days = await dailyAmounts(page);
    const section = page.locator('#funciones-con-boleto');
    const shortcut = page.getByRole('link', {name:'Funciones con boleto', exact:true});
    const rows = section.locator('tbody tr[data-id]');
    assert.equal(await rows.count(), performances.length);
    assert.equal(await rows.locator('input:checked').count(), 0);
    const initialState = await page.locator('#exact-total').textContent();
    await shortcut.click();
    await page.waitForFunction(() => {
      const summary = document.querySelector('#funciones-con-boleto > summary');
      const top = summary.getBoundingClientRect().top;
      return summary === document.activeElement && summary.parentElement.open &&
        top >= document.querySelector('.topbar').getBoundingClientRect().bottom - 1 && top < innerHeight;
    });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    for (const [id, day, pairPrice] of performances) {
      const checkbox = page.locator('#option-' + id);
      await checkbox.check();
      assert.equal(await subtotalCents(page) - base, Math.round(pairPrice * 50), id);
      const changed = await dailyAmounts(page);
      assert.deepEqual(Object.keys(days).filter(key => days[key] !== changed[key]), [String(day)], id);
      await checkbox.uncheck();
    }
    assert.equal(await page.locator('#option-aura').locator('xpath=ancestor::tr').getAttribute('data-day'), '21');
    const cinema = page.locator('#option-mercure-cine');
    const visit = page.locator('#option-mem-vive-voix');
    await cinema.check();
    await visit.check();
    assert.equal(await cinema.isChecked(), false);
    assert.equal(await subtotalCents(page) - base, 1650);
    await cinema.check();
    assert.equal(await visit.isChecked(), false);
    assert.equal(await subtotalCents(page) - base, 1725);
    await cinema.uncheck();
    await page.locator('#option-symbio').check();
    await page.locator('#option-danza-ottawa').check();
    assert.equal(await page.locator('#option-symbio').isChecked(), false);
    assert.equal(await subtotalCents(page) - base, 3300);
    await page.locator('#option-symbio').check();
    assert.equal(await page.locator('#option-danza-ottawa').isChecked(), false);
    for (const id of ['aura-quebec', 'nikamu', 'danza-montreal-24']) await page.locator('#option-' + id).check();
    assert.equal(await subtotalCents(page) - base, 16254);
    await page.locator('[data-id="nikamu"] .step-minus').click();
    assert.equal(await subtotalCents(page) - base, 14204);
    await page.locator('#amount-symbio').fill('');
    assert.match(await page.locator('#pending-costs').textContent(), /Symbio/);
    await section.locator(':scope > summary').click();
    assert.equal(await section.evaluate(element => element.open), false);
    await shortcut.click();
    assert.equal(await page.locator('#option-symbio').isChecked(), true);
    assert.equal(await page.locator('#people-nikamu').inputValue(), '1');
    const split = page.locator('#comparar-hotel-bellevue');
    for (const parent of await split.locator('xpath=ancestor::details').all()) {
      if (!await parent.evaluate(element => element.open)) await parent.locator(':scope > summary').click();
    }
    await split.click();
    const splitDays = await dailyAmounts(page);
    const splitTotal = await subtotalCents(page);
    await page.goto('about:blank');
    await page.goBack();
    for (const action of ['volver', 'recargar']) {
      if (action === 'recargar') await page.reload();
      await page.waitForFunction(() =>
        document.querySelector('#people-nikamu')?.value === '1' &&
        document.querySelector('#selected-lodging')?.textContent.includes('2,665.37')
      );
      assert.equal(await page.locator('#option-symbio').isChecked(), true);
      assert.equal(await page.locator('#amount-symbio').inputValue(), '');
      assert.match(await page.locator('#pending-costs').textContent(), /Symbio/);
      assert.equal(await page.locator('#budget-return').getAttribute('href'), '#comparar-hotel-bellevue');
      assert.equal(await subtotalCents(page), splitTotal, action);
      assert.deepEqual(await dailyAmounts(page), splitDays, action);
    }
    await page.locator('#reset-budget').click();
    assert.equal(await rows.locator('input:checked').count(), 0);
    assert.equal(await page.locator('#exact-total').textContent(), initialState);
    assert.deepEqual(await dailyAmounts(page), days);
    if (width === 375) {
      await page.addInitScript(() => {
        const key = Object.keys(sessionStorage).find(key => key.startsWith('presupuesto:'));
        const saved = JSON.parse(sessionStorage.getItem(key));
        delete saved.confirmedStay;
        saved.values['amount-quebec-hotel'] = '331.13';
        saved.values['amount-ottawa-hotel'] = '210';
        saved.values['train-13-total'] = '203.62';
        saved.values['amount-quebec-ottawa'] = '112';
        saved.values['amount-ottawa-montreal'] = '39.55';
        saved.origin = ['comparar-hotel-hi-split', 'Comparación anterior'];
        saved.quebecHotelSplit = [217.30, 444.96];
        sessionStorage.removeItem(key);
        sessionStorage.setItem('presupuesto:' + location.pathname + ':2026-12-15-reserva-bellevue', JSON.stringify(saved));
      });
      await page.reload();
      await page.waitForFunction(() => document.querySelector('#amount-ottawa-hotel').value === '167.095');
      assert.equal(await page.locator('#amount-quebec-hotel').inputValue(), '747.315');
      assert.equal(await page.locator('#train-13-total').inputValue(), '212.52');
      assert.equal(await page.locator('#amount-quebec-ottawa').inputValue(), '112');
      assert.equal(await page.locator('#amount-ottawa-montreal').inputValue(), '39.55');
      assert.equal(await page.locator('#budget-return').isVisible(), false);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
console.log('Ocho actividades verificadas en pantalla móvil y de escritorio, con fechas, importes y selección compatibles.');
