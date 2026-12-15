import assert from 'node:assert/strict';
import {open,save} from './common.mjs';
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
 await save('navigation.json',{skipVisible:true,currentDayPreserved:true,heroFocusInBothViews:true});console.log('PASS salto visible y CTA con fecha elegida en ambas vistas');
}finally{await browser.close();}
