import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,readFile,rmdir,unlink,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {open, readyPhotos} from './common.mjs';

async function checkExpenseTable(page) {
  const section=page.locator('#gastos-del-viaje');
  const rows=section.locator('tbody tr');
  assert.equal(await rows.count(),3,'Vuelo, hotel y tren aparecen una vez cada uno');
  for(const [concept, state, amounts] of [
    [/Aeroméxico|vuelo/i,/pendiente|por confirmar|sin importe/i,[]],
    [/Bellevue/i,/reservad/i,['1,494.63','20,581.06']],
    [/\bVIA\b|\btren\b/i,/pagad/i,['212.52','2,926.40']],
  ]){
    const row=rows.filter({hasText:concept});
    assert.equal(await row.count(),1);
    assert.ok(await row.isVisible());
    const text=await row.innerText();
    assert.match(text,state);
    for(const amount of amounts) assert.ok(text.includes(amount),amount+' en '+concept);
  }
  const totals=await section.innerText();
  assert.ok(totals.includes('1,707.15') && totals.includes('23,507.46'),
    'El subtotal sólo agrega los importes íntegros de dos viajeros');
  const fits=await rows.locator('td, th').evaluateAll(cells=>cells.every(cell=>{
    const rect=cell.getBoundingClientRect();
    return rect.left>=-1 && rect.right<=innerWidth+1;
  }));
  assert.ok(fits,'Las tres partidas se leen sin desplazar horizontalmente');
}

const {browser, page, errors}=await open();
try {
  assert.equal(await page.locator('#download-guide').isVisible(),true);
  assert.equal(await page.locator('#download-guide').getAttribute('download'),'Canada-febrero-2027.html');
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('link',{name:'Descargar guía HTML'}).click();
  const download = await downloadEvent;
  assert.equal(download.suggestedFilename(),'Canada-febrero-2027.html');
  assert.deepEqual(await readFile(await download.path()), await readFile('index.html'));
  await page.locator('.hero-jump').click();
  for (const [day, decision, destination] of [[20, /hielo o niebla/, '1380 rue Sherbrooke Ouest'], [25, /747/, '#52905']]) {
    await page.locator('#tab-' + day).click();
    const plan = page.locator('#day-' + day + ' .day-contingency');
    const action = plan.locator('summary');
    assert.match(await action.innerText(), decision);
    const bounds = await action.boundingBox();
    const dock = await page.locator('.itinerary-dock').boundingBox();
    assert.ok(bounds.y >= dock.y + dock.height - 1 && bounds.y + bounds.height <= page.viewportSize().height);
    await action.focus();
    await page.keyboard.press('Enter');
    assert.ok((await plan.innerText()).includes(destination));
    await page.keyboard.press('Enter');
    assert.equal(await plan.getAttribute('open'), null);
  }
  await page.locator('#tab-13').click();
  const arrivalBackup=page.locator('#day-13 .day-contingency');
  await arrivalBackup.locator('summary').click();
  const stayLink=arrivalBackup.getByRole('link');
  await stayLink.click();
  const terms=page.locator('#condiciones-hoteles');
  assert.ok(await terms.evaluate(el=>el===document.activeElement && el.closest('details').open));
  assert.match(await terms.innerText(),/Bellevue.*viernes 12.*16:00/);
  const datedHotelLinks = [
    ['ByWard Blue Inn · 17–19 de febrero', '17', '19'],
  ];
  for (const [label, from, until] of datedHotelLinks) {
    const url=new URL(await page.getByText(label,{exact:true}).first().getAttribute('href'));
    assert.ok(url.href.includes('2027-02-'+from) && url.href.includes('2027-02-'+until));
  }
  await page.goBack();
  await page.waitForFunction(()=>document.activeElement?.id==='consulta-hotel-13');
  assert.ok(await stayLink.evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.itinerary-dock').getBoundingClientRect().bottom-1));
  await arrivalBackup.locator('summary').click();
  await page.locator('.hero-links a[href="#hoteles"]').click();
  const robervalLinks=await page.locator('.stay-booking a').filter({hasText:'Le Roberval'}).evaluateAll(links=>links.map(a=>a.href));
  assert.equal(robervalLinks.length,1);
  for(const href of robervalLinks){
    const url=new URL(href);
    assert.equal(url.hostname,'app.mews.com');
    assert.deepEqual(Object.fromEntries(url.searchParams),{
      mewsStart:'2027-02-19',mewsEnd:'2027-02-25',mewsAdultCount:'2',currency:'CAD',language:'es-ES',mewsRoute:'rooms'
    });
  }
  assert.equal(await page.locator('.hotel-card').count(), 7);
  assert.equal(await page.locator('#day-25 time[datetime="2027-02-25T15:10:00-06:00"]').count(),1);
  assert.equal(await page.locator('#day-25 time[datetime="2027-02-25T10:05:00-05:00"]').count(),1);
  assert.match(await page.locator('#hoteles').textContent(), /Bellevue/);
  assert.match(await page.locator('#hoteles').textContent(), /Quality Inn/);
  const base=parseFloat(await page.locator('#fx').inputValue());
  const buffer=parseFloat(await page.locator('#fx-buffer').inputValue());
  const effective=Math.round(base*(1+buffer)*100)/100;
  const rows=[
    ['#amount-quebec-hotel', '809'],
    ['#amount-ottawa-hotel', '185.50'],
    ['#hotel-scenario', '900'],
  ];
  const suite = page.locator('#hotel-reference option[value="866.87"]');
  assert.match(await suite.textContent(), /Mews · suite con dormitorio/);
  assert.equal(await page.locator('#amount-quebec-hotel').inputValue(),'747.315');
  const original=await page.locator('#exact-total').textContent();
  const expenseViewport=page.viewportSize();
  for(const width of [320,1440]){
    await page.setViewportSize({width,height:850});
    await checkExpenseTable(page);
  }
  await page.setViewportSize(expenseViewport);
  const airfare=page.locator('#vuelo-total-mxn');
  const bookedExpenses=page.locator('#gastos-del-viaje');
  assert.equal(await airfare.inputValue(),'');
  await airfare.fill('10000');
  assert.match(await bookedExpenses.innerText(),/33,507\.46/);
  assert.equal(await page.locator('#exact-total').textContent(),original);
  await page.locator('#fx').fill('15');
  assert.match(await bookedExpenses.innerText(),/35,607\.25/);
  await page.emulateMedia({media:'print'});
  assert.match(await bookedExpenses.innerText(),/35,607\.25/);
  await page.emulateMedia({media:'screen'});
  await airfare.fill('');
  await page.locator('#fx').fill(String(base));
  await checkExpenseTable(page);
  assert.equal(await page.locator('#exact-total').textContent(),original);
  const subtotal=text=>Number(text.match(/subtotal (.*?) CAD\/persona/)[1].replaceAll(',',''));
  assert.equal(subtotal(original),2571.83);
  const insurance = page.locator('#insurance-total');
  await page.getByText('Qué incluyen estas provisiones', {exact:true}).click();
  const clothing = page.locator('#clothing-total');
  assert.equal(await clothing.inputValue(),'520.00');
  await clothing.fill('200');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2411.83);
  await clothing.fill('');
  assert.match(await page.locator('#pending-costs').textContent(),/Ropa y botas para dos/);
  await clothing.fill('0');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2311.83);
  assert.doesNotMatch(await page.locator('#pending-costs').textContent(),/Ropa y botas para dos/);
  await page.locator('#reset-budget').click();
  assert.equal(await clothing.inputValue(),'520.00');
  assert.equal(await insurance.inputValue(),'525.86');
  await insurance.fill('390.51');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2504.15);
  await insurance.fill('');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2308.90);
  assert.match(await page.locator('#pending-costs').textContent(),/Seguro de viaje para dos/);
  await insurance.fill('0');
  assert.doesNotMatch(await page.locator('#pending-costs').textContent(),/Seguro de viaje para dos/);
  await page.locator('#reset-budget').click();
  assert.equal(await insurance.inputValue(),'525.86');
  assert.equal(await page.locator('#exact-total').textContent(),original);
  const train=page.locator('#train-13-total');
  const airport=page.locator('#airport-25');
  const dayCost=day=>page.locator('#daily-costs tr').filter({has:page.locator('th').filter({hasText:new RegExp('^'+day+' feb')})}).locator('td').first().textContent();
  assert.equal(await train.inputValue(),'212.52');
  assert.equal(await train.isEditable(),false);
  assert.match(await dayCost(25),/719/);
  await airport.selectOption('bus');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2558.35);
  assert.match(await dayCost(25),/524/);
  await airport.selectOption('covered');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2547.10);
  assert.match(await dayCost(25),/362/);
  await airport.selectOption('bus');
  assert.match(await dayCost(13),/5,395/);
  assert.doesNotMatch(await page.locator('#pending-costs').textContent(),/Transporte Montreal–Quebec/);
  await page.locator('#reset-budget').click();
  assert.equal(await airport.inputValue(),'taxi');
  assert.equal(await page.locator('#exact-total').textContent(),original);
  const transferChoices=page.locator('#billetes-interurbanos');
  await transferChoices.locator('summary').click();
  for(const [choice, prices, total] of [
    ['autocares',['103.48','29.985'],'266.93'],
    ['orleans-promo',['103.48','39.55'],'286.06'],
    ['orleans-flex',['103.48','65.825'],'338.61'],
    ['trenes',['103.48','101.135'],'409.23']
  ]){
    const button=transferChoices.locator('#calcular-interurbanos-'+choice);
    assert.match(await button.getAttribute('aria-describedby'), new RegExp(choice+'$'));
    assert.ok((await transferChoices.innerText()).includes('CAD '+total+' para dos'));
    await button.press('Enter');
    assert.equal(await train.inputValue(),'212.52');
    assert.match(await dayCost(13),/5,395/);
    assert.equal(await page.locator('#amount-quebec-ottawa').inputValue(),prices[0]);
    assert.equal(await page.locator('#amount-ottawa-montreal').inputValue(),prices[1]);
    assert.ok(await page.locator('#amount-ottawa-montreal').evaluate(el=>el.validity.valid));
    assert.equal(await insurance.inputValue(),'525.86');
    assert.equal(await airport.inputValue(),'taxi');
    assert.ok(await page.locator('#budget-summary').evaluate(el=>el===document.activeElement));
    const transferReturn=page.getByRole('link',{name:'Volver a los boletos entre ciudades'});
    await transferReturn.hover();
    assert.ok(await transferReturn.evaluate(el=>getComputedStyle(el).color===getComputedStyle(el.closest('aside')).color),
      'El enlace de regreso conserva el contraste del texto sobre el fondo oscuro al pasar el puntero');
    await transferReturn.click();
    await page.waitForFunction(id=>document.activeElement?.id===id,'calcular-interurbanos-'+choice);
  }
  await page.locator('#reset-budget').click();
  assert.equal(await page.locator('#exact-total').textContent(),original);
  const skateRental = page.locator('#option-youville');
  const subtotalWithCarnival = subtotal(original);
  await skateRental.check();
  assert.equal(subtotal(await page.locator('#exact-total').textContent()), subtotalWithCarnival + 11.50);
  await page.locator('#option-carnival').uncheck();
  assert.equal(subtotal(await page.locator('#exact-total').textContent()), Number((subtotalWithCarnival + 11.50 - 35.31).toFixed(2)));
  await page.locator('#reset-budget').click();
  assert.equal(await skateRental.isChecked(), false);
  assert.equal(await page.locator('#exact-total').textContent(), original);
  const civilization=page.locator('#option-mcq'), arts=page.locator('#option-mnbaq');
  await page.locator('#amount-mcq').fill('27');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2576.83);
  await arts.check();
  assert.equal(await civilization.isChecked(),false);
  assert.equal(await page.locator('#amount-mnbaq').inputValue(),'25.00');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),2574.83);
  await civilization.check();
  assert.equal(await arts.isChecked(),false);
  const walk = page.locator('#option-toonie');
  await civilization.uncheck();
  const beforeWalk = subtotal(await page.locator('#exact-total').textContent());
  const beforeDays = await page.locator('#daily-costs tr').allTextContents();
  await walk.check();
  assert.equal(subtotal(await page.locator('#exact-total').textContent()) - beforeWalk, 30);
  const withWalk = await page.locator('#daily-costs tr').allTextContents();
  assert.deepEqual(withWalk.filter((row, index) => row !== beforeDays[index]).map(row => parseInt(row)), [16]);
  await page.locator('#amount-toonie').fill('0');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()), beforeWalk);
  await page.locator('#amount-toonie').fill('');
  assert.match(await page.locator('#pending-costs').textContent(), /Paseo en español/);
  await page.locator('#ski-destination').selectOption('stoneham-16');
  assert.equal(await walk.isDisabled(), true);
  assert.equal(await walk.isChecked(), false);
  assert.doesNotMatch(await page.locator('#pending-costs').textContent(), /Paseo en español/);
  await page.locator('#ski-destination').selectOption('tremblant');
  assert.equal(await walk.isEnabled(), true);
  await page.locator('#option-montmorency').check();
  await page.locator('#montmorency-day').selectOption('16');
  assert.equal(await walk.isDisabled(), true);
  await page.locator('#montmorency-day').selectOption('15');
  assert.equal(await walk.isEnabled(), true);
  await page.locator('#reset-budget').click();
  assert.equal(await page.locator('#exact-total').textContent(),original);
  const estimates=[
    ['#amount-carnival','35.31'],
    ['#amount-remparts','25.29'],
    ['#amount-biodome','25.50'],
    ['#amount-quebec-ottawa','103.48'],
    ['#amount-ottawa-montreal','101.14'],
  ];
  for(const [selector,amount] of estimates) assert.equal(await page.locator(selector).inputValue(),amount);
  const transfer19=page.locator('#amount-ottawa-montreal');
  await transfer19.fill('29.985');
  assert.equal(await transfer19.evaluate(input=>input.checkValidity()),true,'El boleto de CAD 59.97 se reparte entre dos sin cambiar el precio');
  const busSubtotal=subtotal(await page.locator('#exact-total').textContent());
  await transfer19.fill('65.825');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),Math.round((busSubtotal+35.84)*100)/100);
  await transfer19.fill('101.14');
  assert.equal(await page.locator('#exact-total').textContent(),original);
  await page.locator('#amount-biodome').fill('28.50');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),subtotal(original)+3);
  await page.locator('#amount-biodome').fill('');
  await page.locator('.summary-breakdown > summary').click();
  assert.match(await page.locator('#pending-costs').innerText(),/Biodôme/);
  await page.locator('.summary-breakdown > summary').click();
  await page.locator('#reset-budget').click();
  assert.equal(await page.locator('#exact-total').textContent(),original);
  const confirmed = page.getByRole('button',{name:'Calcular con ByWard y Le Roberval'});
  await confirmed.click();
  assert.equal(await page.locator('#amount-quebec-hotel').inputValue(),'747.315');
  assert.doesNotMatch(await page.locator('#hoteles').innerText(),/Royal William|HI Québec|Le Voyageur/);
  const lodgingSubtotal=page.locator('#selected-lodging');
  assert.equal(await lodgingSubtotal.innerText(),'Incluye CAD 2,702.18 de hospedaje por las 12 noches para dos.');
  assert.equal(await lodgingSubtotal.isVisible(),true);
  const originalViewport=page.viewportSize();
  await page.setViewportSize({width:1280,height:900});
  const enlarged=await page.addStyleTag({content:
    '#inicio .budget-layout {font-size:32px} #inicio .summary-amount {font-size:80px}'
  });
  const amountLines=await page.locator('.summary-amount').evaluateAll(amounts=>amounts.map(amount=>{
    const figure=document.createRange();
    figure.selectNodeContents(amount.firstChild);
    return figure.getClientRects().length;
  }));
  assert.deepEqual(amountLines,[1,1],'Cada importe ampliado cabe en una línea');
  await enlarged.evaluate(style=>style.remove());
  await page.setViewportSize(originalViewport);
  const selectedOttawa=page.locator('#amount-ottawa-hotel');
  await page.locator('#ottawa-flexible > summary').click();
  await page.getByRole('link',{name:'Comparar el gasto de Ottawa'}).click();
  assert.ok(await selectedOttawa.evaluate(el=>el===document.activeElement));
  await page.getByRole('button',{name:'Usar Alt Hotel con cancelación el 17'}).click();
  assert.equal(await selectedOttawa.inputValue(),'292.265');
  assert.match(await lodgingSubtotal.innerText(),/2,915\.71/);
  assert.equal(await page.locator('#amount-quebec-hotel').inputValue(),'747.315');
  assert.equal(await page.locator('#hotel-scenario').inputValue(),'836.55');
  await page.getByRole('button',{name:'Usar ByWard con desayuno'}).click();
  assert.equal(await selectedOttawa.inputValue(),'185.50');
  assert.match(await lodgingSubtotal.innerText(),/2,702\.18/);
  await selectedOttawa.fill('200');
  assert.match(await lodgingSubtotal.innerText(),/2,731\.18/);
  await selectedOttawa.fill('');
  assert.equal(await lodgingSubtotal.isVisible(),false);
  await selectedOttawa.fill('185.50');
  assert.equal(await page.locator('#amount-quebec-hotel').inputValue(),'747.315');
  assert.equal(await page.locator('#amount-ottawa-hotel').inputValue(),'185.50');
  assert.equal(await page.locator('#hotel-reference').inputValue(),'836.55');
  assert.match(await page.locator('#centre-stay').innerText(),/reservado · Hôtel Château Bellevue/);
  await page.getByRole('link',{name:'Volver a esta comparación de hospedaje'}).click();
  assert.ok(await confirmed.evaluate(el=>el===document.activeElement));
  await confirmed.click();
  const confirmedBase=subtotal(await page.locator('#exact-total').textContent());
  for(const [index,city] of ['Quebec','Ottawa','Montreal'].entries()){
    await page.getByRole('navigation',{name:'Hoteles por ciudad'}).getByRole('link',{name:city}).click();
    assert.equal(new URL(page.url()).hash,'#hotel-city-'+index);
    assert.ok(await page.locator('#hotel-city-'+index).evaluate(heading=>heading.getBoundingClientRect().top>=document.querySelector('.topbar').getBoundingClientRect().bottom-1));
  }
  assert.equal(await insurance.inputValue(),'525.86');
  await page.locator('.hero-links a[href="#catarata-o-esqui"]').click();
  const skiFromMontreal=page.getByRole('button',{name:'Calcular catarata y Tremblant con la promoción de diciembre'});
  const skiFromQuebec=page.getByRole('button',{name:'Calcular Stoneham en transporte público'});
  await skiFromMontreal.click();
  assert.equal(await page.locator('#ski-destination').inputValue(),'tremblant');
  assert.equal(await page.locator('#option-montmorency').isChecked(),true);
  assert.equal(await page.locator('#amount-tremblant-tour').inputValue(),'139.35');
  assert.ok(Math.abs(subtotal(await page.locator('#exact-total').textContent())-confirmedBase-159.33)<0.02);
  assert.equal(await page.locator('#budget-summary').evaluate(el=>el===document.activeElement),true);
  const fallsAmount=page.locator('#amount-montmorency');
  const tuesdaySki=page.getByRole('button',{name:'Calcular catarata el lunes y Stoneham el martes'});
  const baseMuseum=await dayCost(16);
  const baseTremblant=await dayCost(23);
  const baseMonday=await dayCost(15);
  const fallsByBus=subtotal(await page.locator('#exact-total').textContent());
  const fallsDate=page.getByRole('combobox',{name:'Fecha del paseo a Montmorency'});
  await fallsDate.selectOption('16');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),fallsByBus);
  assert.notEqual(await dayCost(15),baseMonday);
  assert.notEqual(await dayCost(16),baseMuseum);
  assert.equal(await dayCost(23),baseTremblant);
  assert.match(await page.locator('#daily-costs').textContent(),/Montmorency, museo y hockey/);
  await fallsDate.selectOption('15');
  assert.equal(await dayCost(15),baseMonday);
  assert.equal(await dayCost(16),baseMuseum);
  await page.getByRole('button',{name:'Vista frontal · autobús y taxi corto',exact:true}).click();
  assert.equal(await fallsAmount.inputValue(),'39.00');
  await skiFromMontreal.click();
  assert.equal(await fallsAmount.inputValue(),'39.00');
  await fallsDate.selectOption('16');
  await tuesdaySki.click();
  assert.equal(await fallsDate.inputValue(),'15');
  assert.equal(await fallsDate.isDisabled(),true);
  assert.equal(await page.locator('#ski-destination').inputValue(),'stoneham-16');
  assert.equal(await page.locator('#amount-stoneham-16-tour').inputValue(),'208.22');
  assert.equal(await page.locator('#option-montmorency').isChecked(),true);
  assert.equal(await fallsAmount.inputValue(),'39.00');
  assert.notEqual(await dayCost(16),baseMuseum);
  assert.notEqual(await dayCost(23),baseTremblant);
  assert.equal(await page.locator('#option-tremblant-tour').isChecked(),false);
  assert.equal(await page.locator('#option-stoneham-tour').isChecked(),false);
  const dailyNotes=await page.locator('#daily-costs').textContent();
  assert.match(dailyNotes,/Stoneham y regreso para el hockey/);
  assert.match(dailyNotes,/Montreal · día libre/);
  await skiFromQuebec.click();
  assert.equal(await fallsAmount.isVisible(),false);
  await skiFromMontreal.click();
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-fallsByBus)*100),1902);
  await fallsAmount.fill('');
  await tuesdaySki.click();
  assert.equal(await fallsAmount.inputValue(),'');
  await skiFromMontreal.click();
  assert.equal(await fallsAmount.inputValue(),'');
  assert.match(await page.locator('#pending-costs').textContent(),/Montmorency/);
  await page.getByRole('button',{name:'Paseo alto · autobús 800'}).click();
  assert.equal(await fallsAmount.inputValue(),'19.98');
  assert.equal(subtotal(await page.locator('#exact-total').textContent()),fallsByBus);
  assert.equal(await dayCost(15),baseMonday);
  await page.getByRole('button',{name:'Calcular catarata y Tremblant con la tarifa regular'}).click();
  assert.equal(await page.locator('#amount-tremblant-tour').inputValue(),'257.165');
  assert.ok(Math.abs(subtotal(await page.locator('#exact-total').textContent())-confirmedBase-277.145)<0.02);
  await skiFromQuebec.click();
  assert.equal(await page.locator('#amount-stoneham-tour').inputValue(),'137.725');
  assert.equal(await page.locator('#ski-destination').inputValue(),'stoneham');
  assert.ok(Math.abs(subtotal(await page.locator('#exact-total').textContent())-confirmedBase-137.725)<0.02);
  const stonehamPublic=subtotal(await page.locator('#exact-total').textContent());
  await page.getByRole('button',{name:'Calcular Stoneham con taxi desde el centro y regreso en bus'}).click();
  assert.equal(await page.locator('#amount-stoneham-tour').inputValue(),'157.225');
  assert.equal(await page.locator('#option-montmorency').isChecked(),false);
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-stonehamPublic)*100),1950);
  await skiFromMontreal.click();
  assert.ok(Math.abs(subtotal(await page.locator('#exact-total').textContent())-confirmedBase-159.33)<0.02);
  assert.equal(await page.locator('#hotel-reference').inputValue(),'836.55');
  assert.equal(await insurance.inputValue(),'525.86');
  await confirmed.click();
  await page.getByRole('link',{name:'Calcular el gasto de la cena'}).click();
  assert.ok(await page.locator('#amount-anniversary').evaluate(el=>el===document.activeElement));
  await page.locator('#people-superbowl').selectOption('1');
  await page.locator('#option-superbowl').uncheck();
  for(const [id,restaurant,amount] of [['anniversary','Bonaparte','40.835'],['superbowl','Pub St-Patrick','16.14']]){
    const example=page.getByRole('button',{name:'Usar '+restaurant+' para dos'});
    await example.click();
    await example.click();
    assert.equal(await page.locator('#amount-'+id).inputValue(),amount);
    assert.ok(await page.locator('#amount-'+id).evaluate(el=>el.validity.valid && el===document.activeElement));
    assert.ok(await page.locator('#option-'+id).isChecked());
    assert.equal(await page.locator('#people-'+id).inputValue(),'2');
  }
  const tremblantDinner=subtotal(await page.locator('#exact-total').textContent());
  assert.equal(await page.locator('#hotel-reference').inputValue(),'836.55');
  assert.equal(await insurance.inputValue(),'525.86');
  await skiFromQuebec.click();
  assert.ok(Math.abs(tremblantDinner-subtotal(await page.locator('#exact-total').textContent())-21.605)<0.02);
  await page.locator('#reset-budget').click();
  for(const id of ['anniversary','superbowl']) assert.equal(await page.locator('#amount-'+id).inputValue(),'');
  for(const [selector, amount] of rows) await page.locator(selector).fill(amount);
  const after=await page.locator('#exact-total').textContent();
  assert.equal(Math.round((subtotal(after)-subtotal(original))*100),69718);
  assert.match(after, /Importe conocido/);
  const fxText=await page.locator('#fx-breakdown').textContent();
  assert.ok(fxText.includes(String(effective)));
  await page.locator('#option-montmorency').check();
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-subtotal(after))*100),1998);
  await page.locator('#amount-montmorency').fill('11.98');
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-subtotal(after))*100),1198);
  await page.locator('#amount-montmorency').fill('15.83');
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-subtotal(after))*100),1583);
  await page.locator('#amount-montmorency').fill('19.98');
  await page.locator('#amount-carnival').fill('44.84');
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-subtotal(after))*100),2951);
  await page.locator('#amount-remparts').fill('10');
  assert.equal(Math.round((subtotal(await page.locator('#exact-total').textContent())-subtotal(after))*100),1422);
  await page.locator('#reset-budget').click();
  assert.equal(await page.locator('#exact-total').textContent(),original);
  for(const [selector,amount] of estimates) assert.equal(await page.locator(selector).inputValue(),amount);

  await page.locator('.hero-links a[href="#catarata-o-esqui"]').click();
  const comparison = page.locator('#catarata-o-esqui[open]');
  await comparison.waitFor({state:'visible'});
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({width, height:850});
    await page.locator('.hero-links a[href="#catarata-o-esqui"]').click();
    assert.ok(await comparison.locator(':scope>summary').evaluate(el=>{
      const y=el.getBoundingClientRect().top;
      const dock=document.querySelector('.itinerary-dock');
      return el===document.activeElement && y>=document.querySelector('.topbar').getBoundingClientRect().bottom && dock.getBoundingClientRect().top>=el.getBoundingClientRect().bottom;
    }), 'La decisión y su foco deben quedar visibles desde la portada en '+width+' px');
    await page.keyboard.press('Tab');
    const frontWalk=comparison.getByText('Vista frontal de Montmorency · entrada P1',{exact:true});
    assert.ok(await frontWalk.evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Enter');
    assert.match(await frontWalk.locator('..').innerText(),/5300 boulevard Sainte-Anne/);
    await page.keyboard.press('Enter');
    const table = comparison.getByRole('table');
    const excursionNames = ['Montmorency · lunes 15', 'Stoneham · lunes 15', 'Stoneham · martes 16', 'Tremblant · martes 23'];
    assert.deepEqual((await table.getByRole('rowheader').allTextContents()), excursionNames);
    assert.equal(await table.getByRole('columnheader').count(), 3);
    const scroll = await comparison.locator('.table-scroll').evaluate(el => el.scrollWidth - el.clientWidth);
    assert.ok(scroll <= 1, 'La comparación debe caber a '+width+' px');
    assert.equal(await comparison.locator('.excursion-label:visible').count(), width < 650 ? 2 * excursionNames.length : 0);
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('a[href="#entrada-canada"]').first().click();
  await page.locator('#entrada-canada[open]').waitFor({state:'visible'});
  await page.keyboard.press('Tab');
  assert.ok(await page.getByRole('link',{name:'Consultar cada eTA en IRCC'}).evaluate(el=>el===document.activeElement));
  assert.match(await page.locator('#entrada-canada').innerText(), /25 de febrero de 2027/);
  assert.match(await page.locator('#entrada-canada').innerText(), /I received an eTA/);
  assert.match(await page.locator('#entrada-canada').innerText(), /número de eTA del correo de aprobación/);
  assert.match(await page.getByRole('link',{name:'Consultar cada eTA en IRCC'}).getAttribute('href'), /eta\/applicationQuery/);
  await page.locator('[data-itinerary-view="list"]').click();
  for(const [day, term] of [[15,/Montmorency/],[22,/Damas/],[23,/Tremblant/],[24,/Danza Contemporánea/i]]) {
    assert.match(await page.locator('#day-'+day).textContent(),term);
  }
  await page.setViewportSize({width:667,height:375});
  const stop = page.locator('#day-23 .activity-card').nth(1);
  await stop.evaluate(el => el.scrollIntoView({block:'start'}));
  assert.equal(await page.locator('.itinerary-dock').evaluate(el => getComputedStyle(el).position), 'static');
  assert.ok(await page.locator('.itinerary-dock').evaluate(el => el.getBoundingClientRect().bottom <= 0));
  await page.setViewportSize({width:390,height:844});
  const positions=await page.locator('details').evaluateAll(nodes=>nodes.map(el=>el.open));
  await page.evaluate(()=>dispatchEvent(new Event('beforeprint')));
  assert.equal(await page.locator('.print-day:visible').count(),13);
  assert.equal(await page.locator('details:not([open])').count(),0);
  await page.evaluate(()=>dispatchEvent(new Event('afterprint')));
  assert.deepEqual(await page.locator('details').evaluateAll(nodes=>nodes.map(el=>el.open)),positions);
  await page.getByRole('button',{name:'Calcular con ByWard y Le Roberval'}).click();
  for(const field of await page.locator('.cost-input:enabled').all()){
    if(await field.inputValue()==='')await field.fill('50');
  }
  const chart=page.locator('.daily-chart svg');
  await chart.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:844});
    const labels=await chart.locator('text').evaluateAll(nodes=>nodes.map(el=>{const box=el.getBoundingClientRect();return {text:el.textContent,x:box.left,right:box.right,height:box.height};}));
    assert.deepEqual(labels.map(l=>Number(l.text)),Array.from({length:13},(_,i)=>i+13));
    assert.ok(labels.every((l,i)=>l.height>=12 && (!i || l.x>=labels[i-1].right)), 'Fechas legibles y separadas a '+width+' px');
    assert.match(await chart.locator('rect title').first().textContent(),/^13 feb · .+ MXN · Llegada a Quebec y noche de Carnaval$/);
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}

const offline=await chromium.launch();
try {
  const context=await offline.newContext({offline:true});
  const page=await context.newPage();
  await page.goto(pathToFileURL(resolve('index.html')).href);
  const lateArrival=page.locator('#day-13 .day-contingency');
  await lateArrival.locator('summary').click();
  assert.match(await lateArrival.innerText(), /418 692-2573/, 'El número del Bellevue se puede leer al llegar sin datos');
  await lateArrival.getByRole('link').click();
  const frontDesk=page.locator('#condiciones-hoteles a[href^="tel:"]');
  assert.equal(await frontDesk.getAttribute('href'), 'tel:+14186922573');
  assert.match(await frontDesk.innerText(), /418 692-2573/);
  assert.ok(await frontDesk.isVisible());
  await page.goBack();
  await page.waitForFunction(()=>document.activeElement?.id==='consulta-hotel-13');
  await page.locator('[data-itinerary-view="list"]').click();
  await readyPhotos(page);
  assert.equal(await page.locator('img').evaluateAll(list=>list.filter(img=>!img.naturalWidth).length),0);
  assert.equal(await page.locator('.print-day:visible').count(),13);

  for(const width of [320,390]){
    const enlarged=await context.newPage();
    await enlarged.setViewportSize({width,height:844});
    await enlarged.goto(pathToFileURL(resolve('index.html')).href);
    await enlarged.evaluate(async()=>{
      await document.fonts.ready;
      document.querySelectorAll('#hoteles details').forEach(detail=>{detail.open=true;});
      const elements=document.body.querySelectorAll('a,button,summary,li,h1,h2,h3,h4,h5,h6,span,small,p,td,th,div,nav,legend');
      const sizes=Array.from(elements,el=>{
        const style=getComputedStyle(el);
        return {el,font:parseFloat(style.fontSize),line:parseFloat(style.lineHeight)};
      });
      for(const {el,font,line} of sizes){
        el.style.setProperty('font-size',font*2+'px','important');
        if(Number.isFinite(line))el.style.setProperty('line-height',line*2+'px','important');
      }
    });
    const overflow=await enlarged.evaluate(()=>{
      const days=[];
      for(const tab of document.querySelectorAll('.date-tabs [role="tab"]')){
        tab.click();
        const extra=document.documentElement.scrollWidth-innerWidth;
        if(extra>1)days.push([tab.id,extra]);
      }
      const names=Array.from(document.querySelectorAll('.hotel-name')).filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent);
      return {days,names};
    });
    assert.deepEqual(overflow.days,[],'Los días con texto ampliado deben caber a '+width+' px: '+JSON.stringify(overflow.days));
    assert.deepEqual(overflow.names,[]);
    await enlarged.close();
  }

  const staticContext=await offline.newContext({offline:true, javaScriptEnabled:false, viewport:{width:320,height:740}});
  const staticPage=await staticContext.newPage();
  const staticRequests=[];
  staticPage.on('request',request=>{
    if(/^https?:/.test(request.url())) staticRequests.push(request.url());
  });
  await staticPage.goto(pathToFileURL(resolve('index.html')).href);
  await checkExpenseTable(staticPage);
  assert.equal(await staticPage.locator('.print-day:visible').count(),13);
  assert.equal(await staticPage.locator('.static-dates a').count(),13);
  await staticPage.getByText('Cómo nos movemos y qué haremos si cambia el clima',{exact:true}).click();
  await staticPage.getByRole('link',{name:'Comparar los boletos en el presupuesto'}).click();
  assert.equal(await staticPage.locator('#precio-interurbanos-autocares').isVisible(),true);
  assert.equal(await staticPage.locator('#precio-interurbanos-trenes').isVisible(),true);
  assert.equal(await staticPage.locator('#billetes-interurbanos button:visible').count(),0);
  await staticPage.getByRole('link',{name:'25 feb',exact:true}).click();
  assert.equal(new URL(staticPage.url()).hash,'#day-25');
  assert.equal(await staticPage.locator('button:visible').count(),0);
  await page.setViewportSize({width:320,height:740});
  await page.locator('[data-itinerary-view="day"]').click();
  await page.locator('#tab-15').click();
  const describePhoto = (image, staticCopy) => image.evaluate((img, withoutScripts)=>{
    const style=getComputedStyle(img);
    const source=withoutScripts ? style.content.match(/^url\("(data:image\/webp;base64,[A-Za-z0-9+/=]+)"\)$/)?.[1] : img.currentSrc;
    return {source, frame:{objectFit:style.objectFit, objectPosition:style.objectPosition,
      cropWidth:Math.round(img.getBoundingClientRect().width),
      credit:img.closest('figure').querySelector('figcaption a').href}};
  },staticCopy);
  for(const [id,namePattern] of [
    ['montmorency-invierno',/^Caída de Montmorency entre paredes de hielo, con el puente arriba y un cono blanco/],
  ]){
    const selector=`img[data-photo="${id}"]`;
    const staticImage=staticPage.locator(selector);
    const activeImage=page.locator(selector);
    const name=await activeImage.getAttribute('alt');
    assert.match(name,namePattern,id);
    for(const [browserPage,image] of [[staticPage,staticImage],[page,activeImage]]){
      const details=image.locator('xpath=ancestor::details[1]');
      if(await details.count() && await details.getAttribute('open')===null){
        await details.locator(':scope > summary').click();
      }
      assert.ok(await image.isVisible(),id);
      assert.equal(await browserPage.getByRole('img',{name,exact:true}).and(image).count(),1,id);
    }
    const activePhoto=await describePhoto(activeImage,false);
    const staticPhoto=await describePhoto(staticImage,true);
    assert.ok(activePhoto.source.startsWith('data:image/webp;base64,'),id);
    // Compare inside the assertion without dumping the embedded image if it fails.
    assert.ok(staticPhoto.source===activePhoto.source,`${id}: misma fotografía con y sin JavaScript`);
    assert.deepEqual(staticPhoto.frame,activePhoto.frame,id);
  }
  assert.match(await staticPage.locator('#hoteles').innerText(),/1,494\.63/);
  assert.equal(await page.locator('#download-guide').isVisible(),false);
  assert.match(await page.locator('#offline-description').innerText(),/copia guardada/);
  assert.equal(await staticPage.locator('#download-guide').isVisible(),false);
  assert.match(await staticPage.locator('.closing').innerText(),/Guardar página/);
  await staticPage.setViewportSize({width:1440,height:900});
  await staticPage.emulateMedia({media:'print'});
  await checkExpenseTable(staticPage);
  for(const id of ['montmorency-invierno']){
    const photo=staticPage.locator(`img[data-photo="${id}"]`);
    assert.ok(await photo.isVisible(),`${id}: se conserva al imprimir sin JavaScript`);
    assert.match((await describePhoto(photo,true)).source,/^data:image\/webp;base64,/);
  }
  assert.deepEqual(staticRequests,[],'La copia funciona sin solicitudes externas');
  await staticContext.close();

  // The itinerary and budget must work as soon as the text has been delivered.
  const html=await readFile('index.html','utf8');
  const photoStart=html.indexOf('<style id="photo-css"');
  assert.ok(photoStart>0);
  const directory=await mkdtemp(join(tmpdir(),'guia-sin-fotos-'));
  const partialFile=join(directory,'guia.html');
  try{
    await writeFile(partialFile,html.slice(0,photoStart));
    const partialPage=await context.newPage();
    await partialPage.goto(pathToFileURL(partialFile).href);
    assert.match(await partialPage.locator('#offline-description').textContent(),/descarga quedó incompleta/);
    await partialPage.close();
  }finally{
    await unlink(partialFile);
    await rmdir(directory);
  }
  const inTransit=await context.newPage();
  await inTransit.setContent(html.slice(0,html.indexOf('<script>')));
  assert.equal(await inTransit.locator('.hero-jump').getAttribute('href'),'#recorrido');
  assert.equal(await inTransit.locator('#tab-15').isVisible(),false,'Las fechas se muestran cuando responden al primer toque');
  const textOnly=await context.newPage();
  await textOnly.setContent(html.slice(0,photoStart));
  await textOnly.locator('#tab-15').click();
  assert.equal(await textOnly.locator('#day-15').isVisible(),true);
  await textOnly.getByRole('button',{name:'Calcular con ByWard y Le Roberval'}).click();
  assert.match(await textOnly.locator('#selected-lodging').textContent(),/2,702\.18/);
} finally {await offline.close();}
console.log('PASS fechas, hoteles, excursión, divisas, documentos, impresión y uso sin conexión');
