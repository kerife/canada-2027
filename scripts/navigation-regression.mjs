import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {base,open,save} from './common.mjs';
const {browser,page}=await open();
try{
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.className),'skip');
 assert.ok(await page.locator('.skip').evaluate(n=>{const r=n.getBoundingClientRect();const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return top===n||n.contains(top);}), 'El enlace para saltar debe verse sobre la navegación');
 await page.getByRole('tab').nth(7).click();
 await page.locator('.hero-jump').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-20','CTA conserva la fecha elegida');
 await page.locator('[data-itinerary-view=list]').click();
 await page.locator('.hero-jump').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'day-20','CTA enfoca el día visible en lista');
 await page.locator('[data-itinerary-view=day]').click();
 assert.ok(await page.locator('#day-20').isVisible());
 await page.locator('.brand').click();
 await page.waitForFunction(()=>{
   const header=document.querySelector('.topbar').getBoundingClientRect();
   const date=document.querySelector('.journey-dates').getBoundingClientRect();
   return date.top>=header.bottom;
 });
 for(const [width,height] of [[320,740],[667,320],[1440,900]]){
   await page.setViewportSize({width,height});
   const lastDay=page.getByRole('tab',{name:'Jueves 25 de febrero',exact:true});
   await lastDay.click({timeout:3000});
   const assertHeadingVisible=async()=>{
     const visible=await page.locator('#day-25 .day-header').evaluate(el=>{
       const bar=document.querySelector('.topbar').getBoundingClientRect();
       const dock=document.querySelector('.itinerary-dock');
       const covered=getComputedStyle(dock).position==='sticky'?Math.max(bar.bottom,dock.getBoundingClientRect().bottom):bar.bottom;
       return el.querySelector('.eyebrow').getBoundingClientRect().top>=covered &&
         el.querySelector('h3').getBoundingClientRect().bottom<=innerHeight;
     });
     assert.ok(visible,'Fecha y título visibles en '+width+'×'+height);
   };
   if(height===320)await assertHeadingVisible();
   await page.locator('[data-itinerary-view=list]').click();
   assert.equal(await page.evaluate(()=>document.activeElement.id),'day-25');
   await assertHeadingVisible();
   await page.locator('.hero-jump').click();
   await assertHeadingVisible();
   await page.locator('[data-itinerary-view=day]').click();
   await assertHeadingVisible();
 }
}finally{await browser.close();}

const results=[];
const engines=[['chromium',chromium]];
if(process.argv.includes('--webkit')) engines.push(['webkit',webkit]);
for(const [engine,type] of engines){
 const browser=await type.launch({headless:true});
 try{
  for(const [width,height] of [[390,844],[1440,900]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width===390,reducedMotion:'reduce'});
   await page.goto(base+'/index.html#day-15');
   await page.evaluate(()=>document.fonts.ready);
   assert.ok(await page.locator('#day-15').isVisible(),engine+' '+width+' abre el enlace a la catarata');
   assert.equal(await page.locator('[role=tab][aria-selected=true]').getAttribute('id'),'tab-15');
   await page.evaluate(()=>location.hash='day-25');
   await page.waitForFunction(()=>!document.querySelector('#day-25').hidden,{},{timeout:2000});
   await page.goBack();
   await page.waitForFunction(()=>document.getElementById('tab-15').getAttribute('aria-selected')==='true',{},{timeout:2000});
   await page.locator('.hero-jump').click();
   await page.locator('#tab-23').click();
   const list=page.getByRole('button',{name:'Lista completa',exact:true});
   const day=page.getByRole('button',{name:'Por día',exact:true});
   const agenda=page.getByRole('link',{name:'Itinerario',exact:true});
   await list.click();
   await agenda.click();
   await day.click();
   assert.ok(await page.locator('#day-23').isVisible(),engine+' '+width+' mantiene el día desde la cabecera de la lista');
   await list.click();
   await page.locator('#day-24 .day-header').evaluate(heading=>{
    const inset=document.querySelector('.itinerary-dock').getBoundingClientRect().bottom;
    window.scrollBy(0,heading.getBoundingClientRect().top-inset-40);
   });
   const heading=page.locator('#day-24 .day-header');
   assert.ok(await heading.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const dock=document.querySelector('.itinerary-dock').getBoundingClientRect();
    return r.top>=dock.bottom&&r.bottom<=innerHeight;
   }), 'El encabezado del 24 está a la vista antes de cambiar el modo');
   await day.click();
   assert.ok(await heading.isVisible(),engine+' '+width+' conserva el día que se lee en la lista');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-24');

   await page.locator('.brand').click();
   assert.equal(new URL(page.url()).hash,'#inicio');
   await page.locator('.hero-jump').click();
   await page.locator('#tab-22').click();
   const dinner=page.locator('#day-22 .activity-card').filter({has:page.getByRole('heading',{name:'Cena de aniversario',exact:true})});
   const detail=dinner.locator('.stop-details');
   const trigger=detail.locator('summary');
   await trigger.click();
   await page.getByRole('link',{name:'Aniversario',exact:true}).click();
   assert.equal(new URL(page.url()).hash,'#aniversario');
   await page.goBack();
   await page.waitForFunction(()=>document.activeElement.matches('#day-22 .stop-details > summary'),{},{timeout:1800});
   assert.ok(await detail.evaluate(el=>el.open),'La parada sigue abierta al regresar');
   assert.ok(await trigger.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const dock=document.querySelector('.itinerary-dock').getBoundingClientRect();
    return document.activeElement===el&&r.top>=dock.bottom&&r.bottom<=innerHeight;
   }),engine+' '+width+' regresa a Cena de aniversario con foco y posición visibles');
   assert.equal(await page.locator('[role=tab][aria-selected=true]').getAttribute('id'),'tab-22');

   await page.locator('#tab-13').click();
   const arrival=page.locator('#day-13 .day-contingency');
   await arrival.locator('summary').click();
   await arrival.getByRole('link').click();
   assert.equal(await page.evaluate(()=>document.activeElement.id),'condiciones-hoteles');
   await page.goBack();
   await page.waitForFunction(()=>document.activeElement.id==='consulta-hotel-13');

   const economy=page.getByRole('button',{name:'Calcular con ByWard y Le Roberval',exact:true});
   await economy.click();
   assert.equal(new URL(page.url()).hash,'#budget-summary');
   await page.goBack();
   await page.waitForFunction(()=>document.activeElement.id==='comparar-hotel-bellevue');
   assert.equal(await page.locator('#hotel-reference').inputValue(),'836.55');
   await page.getByText('Cómo nos movemos y qué haremos si cambia el clima',{exact:true}).click();
   const arrivals=page.getByRole('heading',{name:'Al salir de aduana en YUL',exact:true});
   assert.ok(await arrivals.evaluate(title=>{
     const header=document.querySelector('.topbar');
     scrollBy(0,title.getBoundingClientRect().top-header.offsetHeight-10);
     const rect=title.getBoundingClientRect();
     return title.contains(document.elementFromPoint(rect.left+15,rect.top+12));
   }), engine+' '+width+' deja de fijar las fechas al llegar a los transportes');
   await page.getByRole('link',{name:'Comparar los boletos en el presupuesto'}).click();
   const transferHeading=page.locator('#billetes-interurbanos > summary');
   await page.waitForFunction(()=>document.getElementById('billetes-interurbanos').open);
   assert.ok(await transferHeading.evaluate(el=>el===document.activeElement && el.getBoundingClientRect().top >= document.querySelector('.topbar').getBoundingClientRect().bottom));
   assert.ok(await page.locator('#calcular-interurbanos-autocares').isVisible());
   await page.locator('.reservation-calendar-link').click();
   const calendar=page.locator('#calendario-reservas');
   await page.waitForFunction(()=>{
     const details=document.getElementById('calendario-reservas');
     return details.open && document.activeElement===details.querySelector(':scope > summary');
   });
   const westBlock=calendar.getByRole('link',{name:'Ver horarios de West Block del 18'});
   const ticketUrl=new URL(await westBlock.getAttribute('href'));
   assert.equal(ticketUrl.hostname,'rts.parl.ca');
   assert.equal(ticketUrl.searchParams.get('currentDate'),'2027-02-18');
   assert.equal(ticketUrl.searchParams.get('Facility'),'28');
   assert.equal(ticketUrl.searchParams.get('Language'),'');
   const dayTicket=page.locator('#day-18 a[aria-label^="Ver horarios de West Block del 18"]');
   assert.equal(await dayTicket.getAttribute('href'),ticketUrl.href);
   await page.goto(base+'/index.html#desde-stoneham-al-partido');
   const hockeyLink=page.locator('#desde-stoneham-al-partido');
   await page.waitForFunction(()=>document.activeElement.id==='desde-stoneham-al-partido');
   await hockeyLink.press('Enter');
   await page.waitForFunction(()=>document.activeElement.id==='tab-16');
   await page.goBack();
   await page.waitForFunction(()=>document.activeElement.id==='desde-stoneham-al-partido');
   assert.ok(await hockeyLink.evaluate(el=>{
     const rect=el.getBoundingClientRect();
     return el.checkVisibility() && rect.top>=document.querySelector('.topbar').getBoundingClientRect().bottom && rect.bottom<=innerHeight;
   }), engine+' '+width+' vuelve desde el hockey al enlace de la excursión');
   results.push({engine,width,height,readingDayPreserved:true,anniversaryReturnVisible:true,hotelAndBudgetLinksPreserved:true,excursionReturnVisible:true});
   await page.close();
  }
 }finally{await browser.close();}
}
await save('navigation.json',{skipVisible:true,currentDayPreserved:true,heroFocusInBothViews:true,results});
console.log('PASS salto, fecha de lectura y retorno del aniversario visibles en '+engines.map(([engine])=>engine).join(' y '));
