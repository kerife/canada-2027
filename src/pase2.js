/* Presentation corrections; no budget inputs or formulas are changed. */
(function enhancePresentation(activatedEarlySummary) {
  'use strict';
  if(window.deferStopPresentation?.(enhancePresentation))return;
  const dateTabs=document.querySelector('.date-tabs');
  const earlyFocus=document.activeElement;
  const earlySummary=earlyFocus?.matches('.activity-card details > summary')?earlyFocus:
    (earlyFocus===document.body?activatedEarlySummary:null);
  const selectedTab=dateTabs.querySelector('[aria-selected=true]');
  // The date selector and the previous details may already be in use on a streamed page.
  const keepEarlyDay=Boolean(activatedEarlySummary)||(dateTabs.dataset.incomingDay===location.hash&&
    ('#'+selectedTab.getAttribute('aria-controls')!==location.hash||Boolean(earlySummary)));
  delete dateTabs.dataset.incomingDay;
  const earlyTop=keepEarlyDay?earlySummary?.getBoundingClientRect().top:undefined;
  let replacementSummary;
  const baseDays={Quebec:13,Ottawa:17,Montreal:19};
  document.querySelectorAll('.route-position>span').forEach(span=>{
    const button=document.createElement('button');button.type='button';button.dataset.editorialUi='';
    button.setAttribute('aria-label','Ir a '+span.textContent);span.before(button);button.append(span);
    const sync=()=>button.setAttribute('aria-pressed',String(span.hasAttribute('data-active')));
    sync();new MutationObserver(sync).observe(span,{attributes:true,attributeFilter:['data-active']});
    button.addEventListener('click',()=>document.getElementById('tab-'+baseDays[span.dataset.city]).click());
  });
  document.querySelectorAll('.activity-body>h4').forEach(heading=>{
    const row=document.createElement('div');row.className='stop-heading';
    const text=heading.textContent;const match=text.match(/\s·\s(?=\d{1,2}:\d{2})| a las (?=\d{1,2}:\d{2})|\s(?=\d{1,2}:\d{2})/);
    heading.before(row);row.append(heading);
    if(match){
      heading.textContent=text.slice(0,match.index);const time=document.createElement('time');
      time.textContent=text.slice(match.index).replace(/^\s*·\s*/,' ');const clock=time.textContent.match(/\d{1,2}:\d{2}/)[0];
      const {day,utcOffset='-05:00'}=heading.closest('.activity-card').dataset;
      time.dateTime=`2027-02-${day}T${clock.padStart(5,'0')}:00${utcOffset}`;row.append(time);
    }
  });
  document.querySelectorAll('.activity-card').forEach(card=>{
    const story=card.querySelector('.place-story');const practical=card.querySelector('.practical');const companion=card.querySelector('.companion');
    const previousDetails=[story,practical,companion].filter(Boolean);
    const detail=document.createElement('details');detail.className='stop-details';
    const summary=document.createElement('summary');summary.dataset.editorialUi='';summary.textContent='Ver detalles de esta parada';
    summary.setAttribute('aria-label',summary.textContent+' · '+card.querySelector('.stop-heading').textContent+' · '+card.dataset.day+' de febrero');
    detail.append(summary);story.before(detail);
    detail.open=keepEarlyDay&&previousDetails.some(old=>old.open);
    previousDetails.forEach(old=>{
      const label=old.querySelector(':scope>summary');const section=document.createElement('section');section.className='stop-subsection';
      if(label===earlySummary)replacementSummary=summary;
      const heading=document.createElement(old===companion?'h5':'p');heading.className='stop-detail-label';
      if(label.hasAttribute('data-editorial-ui'))heading.dataset.editorialUi='';
      while(label.firstChild)heading.append(label.firstChild);label.remove();section.append(heading);
      while(old.firstChild)section.append(old.firstChild);detail.append(section);old.remove();
    });
    card.append(detail);
  });
  document.querySelectorAll('.photo-credit').forEach(caption=>{
    const text=caption.querySelector('.credit-text');if(!text)return;
    const label=document.createElement('span');label.className='visually-hidden';label.dataset.editorialUi='';label.textContent=caption.querySelector('.credit-disclosure>summary').textContent;
    let anchor=text.querySelector('a');
    if(!anchor){
      const alt=caption.closest('figure').querySelector('img')?.alt;
      const credits=[...document.querySelectorAll('.credits-list li')];const name=text.textContent.split(' · ')[0].trim();
      const credit=credits.find(item=>item.textContent.startsWith(alt))||credits.find(item=>item.textContent.includes(name));
      const source=credit?.querySelector('a[href]');
      if(source){anchor=document.createElement('a');anchor.href=source.href;anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.dataset.addedCredit='';}
    }
    if(anchor){
      const content=document.createDocumentFragment();
      [...text.childNodes].forEach(node=>{if(node===anchor){while(node.firstChild)content.append(node.firstChild);}else content.append(node);});
      const copy=document.createElement('span');copy.className='photo-credit__text';copy.append(content);
      const credit=[...copy.childNodes].map(node=>node.nodeName==='BR'?' ':node.textContent).join('').replace(/\s*↗\s*$/,'').replace(/\s+/g,' ').trim();
      anchor.replaceChildren(copy);anchor.title=credit;
      anchor.setAttribute('aria-label',credit+' · Fuente de la fotografía');
      caption.replaceChildren(label,anchor);
    }else {caption.replaceChildren(label,...text.childNodes);}
  });
  document.querySelectorAll('#actualizacion .review-decision').forEach(detail=>{
    detail.classList.add('review-stop');detail.open=true;
    const summary=detail.querySelector(':scope>summary');const body=document.createElement('div');body.className='review-stop-body';
    while(summary.nextSibling)body.append(summary.nextSibling);detail.append(body);
  });
  document.querySelectorAll('.hotel-body .price').forEach(price=>{
    if(!/pendiente|por cotizar|por confirmar/i.test(price.textContent))return;
    price.classList.add('pending-price');const badge=document.createElement('span');badge.className='state-badge';badge.dataset.states='pending';badge.dataset.editorialUi='';badge.textContent='[Pendiente de confirmar]';price.after(badge);
  });
  const values=['total-person','total-couple'].map(id=>{
    const original=document.getElementById(id);const amount=document.createElement('p');amount.className='summary-amount';amount.dataset.editorialUi='';
    const number=document.createTextNode('');
    const unit=document.createElement('span');unit.className='visually-hidden';amount.append(number,unit);
    const missing=document.createElement('p');missing.className='summary-missing fine';missing.dataset.editorialUi='';original.after(amount,missing);return {original,amount,missing,number,unit};
  });
  const exactTotal=document.getElementById('exact-total');
  const previousStatus=document.getElementById('budget-live');
  previousStatus.removeAttribute('role');previousStatus.removeAttribute('aria-live');previousStatus.setAttribute('aria-hidden','true');
  const knownStatus=document.createElement('p');knownStatus.id='budget-known-live';
  knownStatus.className='visually-hidden';knownStatus.dataset.editorialUi='';
  knownStatus.setAttribute('role','status');knownStatus.setAttribute('aria-live','polite');knownStatus.setAttribute('aria-atomic','true');
  previousStatus.after(knownStatus);
  function showKnownAmounts(){
    // Reuse the already-rendered exact output, including its reserve and rounding.
    const exact=exactTotal.textContent.match(/: ([^:]+)\/persona y ([^:]+)\/pareja\.$/);
    const pending=document.querySelectorAll('#pending-costs li').length;
    const missing=pending===1?'Falta 1 importe en este cálculo':`Faltan ${pending} importes en este cálculo`;
    document.querySelector('#budget-summary .eyebrow').textContent=pending?'Presupuesto parcial · MXN':'Estimación completa · MXN';
    values.forEach((view,index)=>{
      view.original.hidden=Boolean(exact);
      view.amount.hidden=!exact;
      view.missing.hidden=!pending || index===0;
      view.number.textContent=exact?exact[index+1]:'—';
      view.unit.textContent=exact?(index?' MXN para dos':' MXN por persona'):'';
      view.missing.textContent=pending?missing:'';
    });
    const status=exact?[
      pending?'Total parcial.':'Estimación completa.',
      `Con la reserva del 10%, ${exact[1].replace(/^\$/,'')} MXN por persona y ${exact[2].replace(/^\$/,'')} MXN para dos.`,
      pending?missing+'.':'Todos los conceptos seleccionados tienen importe.'
    ].join(' '):previousStatus.textContent;
    if(knownStatus.textContent!==status)knownStatus.textContent=status;
  }
  new MutationObserver(showKnownAmounts).observe(exactTotal,{childList:true,subtree:true});showKnownAmounts();
  document.querySelectorAll('.state-badge').forEach(badge=>{
    const text=badge.textContent;if(!text.startsWith('[')||!text.endsWith(']'))return;
    const opening=document.createElement('span'),label=document.createElement('span'),closing=document.createElement('span');
    opening.className=closing.className='visually-hidden';opening.textContent='[';closing.textContent=']';
    label.className='state-badge__label';label.textContent=text.slice(1,-1);badge.replaceChildren(opening,label,closing);
  });
  document.querySelectorAll('.hotel-body').forEach(body=>{
    const about=body.querySelector('.hotel-description'),quality=body.querySelector('.hotel-quality');
    const terms=[...body.querySelectorAll(':scope>details')].find(n=>n!==about&&n!==quality);
    const room=body.querySelector(':scope>p:not(.eyebrow):not(.fine)'),quote=body.querySelector(':scope>p.fine');
    const detail=document.createElement('details');detail.className='hotel-details';
    const summary=document.createElement('summary');summary.dataset.editorialUi='';summary.textContent='Ver detalles del alojamiento';
    summary.setAttribute('aria-label',summary.textContent+' · '+body.querySelector('.hotel-name').textContent);
    detail.append(summary);about.before(detail);
    [about,quality,terms].forEach((old,index)=>{
      const section=document.createElement('section');section.className='hotel-subsection';const heading=document.createElement('h5');const label=old.querySelector(':scope>summary');
      if(label.hasAttribute('data-editorial-ui'))heading.dataset.editorialUi='';
      while(label.firstChild)heading.append(label.firstChild);label.remove();section.append(heading);
      if(index===0&&room)body.querySelector('.hotel-name').after(room);if(index===2&&quote)section.append(quote);
      while(old.firstChild)section.append(old.firstChild);detail.append(section);old.remove();
    });
    const price=body.querySelector('.price');const badge=price.nextElementSibling;
    const line=document.createElement('div');line.className='hotel-price-line';price.before(line);line.append(price);
    if(badge?.classList.contains('state-badge'))line.append(badge);
  });
  document.querySelectorAll('.hotel-card meter').forEach((meter,index)=>{
    const group=document.createElement('div');group.className='hotel-meter';group.dataset.editorialUi='';
    const label=document.createElement('label');meter.id='hotel-coverage-'+index;label.htmlFor=meter.id;
    label.textContent=`Cobertura de datos · ${meter.value}%`;
    meter.setAttribute('aria-label','Cobertura de datos · '+meter.closest('.hotel-card').querySelector('.hotel-name').textContent);
    meter.setAttribute('aria-valuemin',String(meter.min));meter.setAttribute('aria-valuemax',String(meter.max));meter.setAttribute('aria-valuenow',String(meter.value));
    meter.setAttribute('aria-valuetext',`${meter.value}% de cobertura de datos`);
    const heading=meter.closest('.hotel-subsection').querySelector('h5');heading.after(group);group.append(label,meter);
  });

  // One presentation owner for disclosure, navigation and known-cost summaries.
  const itinerary=document.getElementById('recorrido');
  const header=document.querySelector('.topbar');
  const dock=itinerary.querySelector('.itinerary-dock');
  function stickyCalendarHeight(){
    return getComputedStyle(dock).position==='sticky'?dock.offsetHeight:0;
  }
  function itineraryHeaderOffset(){
    return header.offsetHeight+stickyCalendarHeight()+8;
  }
  const heading=itinerary.querySelector('.section-head');
  const info=document.createElement('details');info.className='itinerary-info';
  const infoTitle=document.createElement('summary');infoTitle.dataset.editorialUi='';infoTitle.textContent='Información del itinerario';info.append(infoTitle);
  info.append(heading.querySelector(':scope>p'),heading.nextElementSibling);
  info.append(document.getElementById('actualizacion'));
  dock.before(info);
  const stopDetails=[...itinerary.querySelectorAll('.stop-details')];
  itinerary.querySelectorAll('.print-day').forEach(day=>{
    day.querySelectorAll('.stop-details > summary').forEach((summary,index)=>{
      summary.id=day.id+'-stop-'+(index+1);
    });
  });
  let lastStopSummary;
  itinerary.addEventListener('focusin',event=>{
    if(event.target.matches('.stop-details > summary')) lastStopSummary=event.target;
  });
  function visibleStopSummary(){
    const inset=itineraryHeaderOffset();
    const focusedBounds=lastStopSummary?.getBoundingClientRect();
    if(focusedBounds?.height&&focusedBounds.top>=inset&&focusedBounds.bottom<=innerHeight) return lastStopSummary;
    const stop=stopDetails.find(detail=>{
      const bounds=detail.closest('.activity-card').getBoundingClientRect();
      return bounds.bottom>inset&&bounds.top<innerHeight;
    });
    return stop?.querySelector(':scope > summary');
  }
  const transferChoices=document.getElementById('billetes-interurbanos');
  document.getElementById('detalle-provisiones').before(transferChoices);
  transferChoices.open=false;
  const shareableSections='#hoteles,#presupuesto';
  const hotelCityHeading='.hotel-city-head h3';
  const linkedPlanningTargets=new Set([...document.querySelectorAll('a[href^="#"]')].map(link=>link.hash.slice(1)));
  function isInformationTarget(target,includeLinked=false){
    return target && (target===transferChoices || target.id==='funciones-con-boleto' ||
      target.matches(shareableSections) || target.matches(hotelCityHeading) || info.contains(target) ||
      (includeLinked && linkedPlanningTargets.has(target.id) &&
        (target.closest(shareableSections) || target.matches('#aniversario,#recorrido'))));
  }
  const stopOrStay='.day-stay-link,#hi-reservas,#condiciones-hoteles,.stop-details > summary';
  function revealInformation(initialAlignment=false){
    const target=document.getElementById(location.hash.slice(1));
    if(target?.matches('.print-day')){
      dock.querySelector(`[role="tab"][aria-controls="${target.id}"]`).click();
      return;
    }
    if(target?.matches(stopOrStay)){
      const day=target.closest('.print-day');
      if(day?.hidden) document.getElementById(day.getAttribute('aria-labelledby')).click();
      if(!target.matches('summary')) target.closest('details').open=true;
      target.focus({preventScroll:true});
      const inset=day?itineraryHeaderOffset():header.offsetHeight+8;
      scrollTo({top:scrollY+target.getBoundingClientRect().top-inset,behavior:'instant'});
    } else if(isInformationTarget(target,initialAlignment===true||document.readyState==='loading')){
      for(let detail=target.closest('details');detail;detail=detail.parentElement.closest('details')) detail.open=true;
      const summary=target.tagName==='DETAILS'?target.querySelector(':scope>summary'):null;
      const anchor=summary||target;
      if(anchor.matches('a,summary,h3[tabindex]')||anchor.matches(hotelCityHeading))anchor.focus({preventScroll:true});
      scrollTo({top:scrollY+anchor.getBoundingClientRect().top-header.offsetHeight-8,behavior:'instant'});
    }
  }
  addEventListener('hashchange',revealInformation);
  function currentInformationTarget(){
    const target=document.getElementById(location.hash.slice(1));
    return (target?.matches('.print-day') || target?.matches(stopOrStay) || isInformationTarget(target,true)) ? target : null;
  }
  const initialDestination=currentInformationTarget();
  let pendingAlignment=keepEarlyDay?null:initialDestination;
  let readingBeforeLoad=null;
  let touching=false;
  function markInitialLinkUsed(event){
    if(!event.isTrusted)return;
    if(event.touches)touching=event.touches.length>0;
    pendingAlignment=readingBeforeLoad=null;
  }
  const initialInputEvents=['pointerdown','keydown','wheel','touchstart','touchmove','touchend','touchcancel'];
  function rememberNewDestination(){pendingAlignment=currentInformationTarget();readingBeforeLoad=null;}
  initialInputEvents.forEach(type=>addEventListener(type,markInitialLinkUsed,{capture:true,passive:true}));
  addEventListener('hashchange',rememberNewDestination);
  function stayPlanForHeading(target){
    return target.matches('h3')?target.closest('.hotel-plan-total'):null;
  }
  function captureReading(){
    if(document.readyState!=='interactive')return;
    document.removeEventListener('readystatechange',captureReading);
    const target=currentInformationTarget(),focus=document.activeElement;
    if(touching||pendingAlignment||!target)return;
    if(target.matches('.print-day')){
      if(!focus?.matches('.stop-details > summary')||focus.closest('.print-day').hidden)return;
      const bounds=focus.getBoundingClientRect();
      if(bounds.top>=itineraryHeaderOffset()&&bounds.bottom<=innerHeight){
        readingBeforeLoad={target,focus,anchor:focus,top:bounds.top,scroll:scrollY};
      }
      return;
    }
    const stayPlan=stayPlanForHeading(target);
    const region=stayPlan||target;
    const hasFocus=region.contains(focus);
    if(!stayPlan&&!target.matches(shareableSections)&&!target.matches('details'))return;
    if(!hasFocus&&focus!==document.body)return;
    const element=document.elementFromPoint(innerWidth/2,header.getBoundingClientRect().bottom+24);
    if(!region.contains(element))return;
    const anchor=element.closest('summary,tr,li,p')||element;
    readingBeforeLoad={target,focus:hasFocus?focus:null,anchor,top:anchor.getBoundingClientRect().top,scroll:scrollY};
  }
  document.addEventListener('readystatechange',captureReading);
  function restoreInitialReading(){
    if(!readingBeforeLoad)return;
    const {target,focus,anchor,top,scroll}=readingBeforeLoad;
    const readingDay=target.matches('.print-day');
    const active=document.activeElement;
    // Finishing the load can focus the original fragment before returning to the saved position.
    const refocusedFragment=active===target&&(readingDay||stayPlanForHeading(target));
    if(target!==currentInformationTarget()||
       (active!==document.body&&active!==focus&&!refocusedFragment)||
       (readingDay&&anchor.closest('.print-day').hidden)||
       (!readingDay&&Math.abs(scrollY-scroll)<=1&&(!focus||active===focus)))return;
    scrollBy({top:anchor.getBoundingClientRect().top-top,behavior:'instant'});
    const box=focus?.getBoundingClientRect();
    if(box?.height&&box.top<innerHeight&&box.bottom>header.offsetHeight)focus.focus({preventScroll:true});
  }
  function stopTrackingInitialInput(){
    readingBeforeLoad=null;
    initialInputEvents.forEach(type=>removeEventListener(type,markInitialLinkUsed,true));
    removeEventListener('hashchange',rememberNewDestination);
  }
  addEventListener('pageshow',event=>{
    const deferredReading=!event.persisted&&Boolean(readingBeforeLoad);
    if(event.persisted||(!initialDestination&&!currentInformationTarget())||
       (pendingAlignment&&pendingAlignment===currentInformationTarget()))revealInformation(true);
    const day=!event.persisted&&pendingAlignment?.matches('.print-day')?pendingAlignment:null;
    if(day||deferredReading){
      // WebKit can still apply the initial fragment after two frames, including after reading has started.
      requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(deferredReading)restoreInitialReading();
        if(day&&pendingAlignment===day&&currentInformationTarget()===day&&!day.hidden){
          const top=day.querySelector('.day-header').getBoundingClientRect().top;
          const inset=itineraryHeaderOffset();
          if(top<inset-1)scrollBy({top:top-inset,behavior:'instant'});
        }
        stopTrackingInitialInput();
      })));
    }else stopTrackingInitialInput();
  });
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#"]');
    if(!link) return;
    if(!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey){
      let origin=link.classList.contains('day-stay-link')?link:null;
      if(link.id && info.contains(link) && link.hash.startsWith('#day-')) origin=link;
      if(link.hash==='#aniversario') origin=visibleStopSummary();
      if(origin) history.replaceState(history.state,'','#'+origin.id);
    }
    if(!location.hash || link.hash!==location.hash || !isInformationTarget(document.getElementById(location.hash.slice(1))))return;
    event.preventDefault();revealInformation();
  });
  const states={day:new Set(),list:new Set()};let view='day',restoring=false,printing=false;
  function showSelectedDay(focusTab=false){
    const tab=dock.querySelector('[aria-selected=true]');
    const panel=document.getElementById(tab.getAttribute('aria-controls'));
    const target=focusTab && view==='day'?tab:panel;
    const sticky=getComputedStyle(dock).position==='sticky';
    const anchor=target===tab && !sticky?tab:panel.querySelector('.day-header');
    target.focus({preventScroll:true});
    scrollTo({top:scrollY+anchor.getBoundingClientRect().top-itineraryHeaderOffset(),behavior:'instant'});
  }
  document.querySelector('.hero-jump').addEventListener('click',event=>{event.preventDefault();showSelectedDay(true);});
  dock.querySelectorAll('[role=tab]').forEach(tab=>{
    tab.addEventListener('click',()=>showSelectedDay(true));
    tab.addEventListener('keydown',event=>{
      if(['ArrowRight','ArrowLeft','Home','End'].includes(event.key))showSelectedDay(true);
    });
  });
  function scrollAgenda(){
    // A sticky toolbar's visual rectangle is not its place in the document.
    const margin=parseFloat(getComputedStyle(info).marginBottom)||0;
    const top=info.getBoundingClientRect().bottom+scrollY+margin-document.querySelector('.topbar').offsetHeight-12;
    scrollTo({top,behavior:'instant'});
  }
  function remember(){states[view]=new Set(stopDetails.filter(n=>n.open));}
  function restore(){restoring=true;stopDetails.forEach(n=>n.open=states[view].has(n));queueMicrotask(()=>restoring=false);}
  stopDetails.forEach(n=>n.addEventListener('toggle',()=>{if(!restoring&&!printing)remember();}));
  const actions=document.createElement('div');actions.className='list-actions';actions.dataset.editorialUi='';actions.hidden=true;
  [['Expandir todos los detalles',true],['Contraer todos',false]].forEach(([text,open])=>{
    const button=document.createElement('button');button.type='button';button.textContent=text;
    button.addEventListener('click',()=>{states.list=new Set(open?stopDetails:[]);restore();});actions.append(button);
  });
  dock.after(actions);
  itinerary.querySelectorAll('.day-header').forEach(header=>{
    const copy=header.querySelector('p:not(.eyebrow)');if(!copy)return;
    const context=document.createElement('section');context.className='stop-subsection day-context';
    const label=document.createElement('p');label.className='stop-detail-label';label.dataset.editorialUi='';label.textContent='Contexto del día';context.append(label,copy);
    header.closest('.print-day').querySelector('.stop-details').append(context);
  });
  stopDetails.forEach(detail=>{
    const practical=detail.querySelectorAll(':scope>.stop-subsection')[1];
    const copy=practical?.querySelector('p:not(.stop-detail-label)');if(!copy)return;
    const logistics=document.createElement('p');logistics.className='stop-logistics';logistics.dataset.editorialUi='';
    const text=copy.textContent.replace(/[\[\]]/g,'');
    logistics.textContent=text.match(/^.*?[.!?](?:\s|$)/)?.[0].trim()||text;
    detail.closest('.activity-card').querySelector('.activity-body').append(logistics);
  });
  document.querySelectorAll('[data-itinerary-view]').forEach(button=>button.addEventListener('click',()=>{
    const next=button.dataset.itineraryView;if(next===view)return;
    remember();view=next;restore();actions.hidden=view!=='list';
    showSelectedDay(view==='day');
  }));
  window.addEventListener('beforeprint',()=>{printing=true;});
  // app.js restores its synchronous DOM snapshot; only then remember that state.
  window.addEventListener('afterprint',()=>{remember();setTimeout(()=>{printing=false;},0);});
  const calendarSizes=new ResizeObserver(()=>{
    const style=document.documentElement.style;
    style.setProperty('--header-height',header.offsetHeight+'px');
    style.setProperty('--sticky-calendar-height',stickyCalendarHeight()+'px');
  });
  calendarSizes.observe(header);
  calendarSizes.observe(dock);
  document.querySelectorAll('.topbar a[href="#recorrido"]').forEach(link=>link.addEventListener('click',event=>{
    event.preventDefault();history.replaceState(null,'','#recorrido');
    if(view==='list')scrollAgenda();else itinerary.scrollIntoView({block:'start',behavior:'instant'});
  }));
  document.querySelectorAll('.hotel-description').forEach(n=>n.removeAttribute('open'));
  document.querySelectorAll('.hotel-details .hotel-subsection:first-of-type').forEach(section=>{
    const description=section.querySelector('p');if(!description)return;
    const preview=document.createElement('p');preview.className='hotel-preview';preview.dataset.editorialUi='';
    preview.textContent=description.textContent.match(/^.*?[.!?](?:\s|$)/)?.[0].trim()||description.textContent;
    section.closest('.hotel-body').querySelector('.hotel-name').nextElementSibling.after(preview);
  });
  const budget=document.getElementById('presupuesto'),layout=budget.querySelector('.budget-layout');
  const summary=document.getElementById('budget-summary');layout.prepend(summary);
  const breakdown=document.createElement('details');breakdown.className='summary-breakdown';
  const breakdownTitle=document.createElement('summary');breakdownTitle.dataset.editorialUi='';breakdownTitle.textContent='Desglose y pendientes';breakdown.append(breakdownTitle);
  ['total-cad','comparison','category-totals','pending-costs'].forEach(id=>breakdown.append(document.getElementById(id)));
  breakdown.append(summary.querySelector(':scope>details'));
  summary.querySelector('#reset-budget').before(breakdown);
  const explanation=document.createElement('details');explanation.className='budget-explanation-details';
  const explanationTitle=document.createElement('summary');explanationTitle.dataset.editorialUi='';explanationTitle.textContent='Supuestos y alcance del presupuesto';explanation.append(explanationTitle);
  budget.querySelectorAll('.budget-head>p:not(.eyebrow)').forEach(p=>explanation.append(p));
  const form=layout.querySelector(':scope>div');form.prepend(explanation);
  const bar=budget.querySelector('.mobile-budget');
  bar.querySelector('.reserve-hint').classList.add('visually-hidden');
  const mobileOriginal=document.getElementById('mobile-total');mobileOriginal.classList.add('visually-hidden');mobileOriginal.setAttribute('aria-hidden','true');
  const mobileAmount=document.createElement('strong');mobileAmount.className='mobile-known';mobileAmount.dataset.editorialUi='';mobileOriginal.after(mobileAmount);
  const perPerson=document.createElement('span');perPerson.className='mobile-known-label';perPerson.dataset.editorialUi='';mobileAmount.before(perPerson);
  const barLink=bar.querySelector('a');barLink.textContent='Ver detalle';barLink.setAttribute('aria-label','Ver detalle del presupuesto');
  function syncKnownSummary(){
    mobileAmount.textContent=values[0].number.textContent||'—';
    const partial=Boolean(document.querySelector('#pending-costs li'));
    perPerson.textContent=partial?'Parcial / persona · MXN':'Total / persona · MXN';
  }
  new MutationObserver(syncKnownSummary).observe(values[0].number,{characterData:true});syncKnownSummary();
  const narrow=matchMedia('(max-width:1023px)');let frame;
  function updateBar(){
    frame=null;const b=budget.getBoundingClientRect(),s=summary.getBoundingClientRect();
    const headerHeight=header.getBoundingClientRect().height;
    const summaryVisible=s.bottom>headerHeight&&s.top<innerHeight;
    const visible=narrow.matches&&b.top<innerHeight&&b.bottom>headerHeight&&!summaryVisible;
    bar.classList.toggle('is-visible',visible);
    budget.style.setProperty('--budget-bar-space',visible?`${bar.offsetHeight}px`:'0px');
  }
  function scheduleBar(){if(!frame)frame=requestAnimationFrame(updateBar);}
  addEventListener('scroll',scheduleBar,{passive:true});addEventListener('resize',scheduleBar);narrow.addEventListener('change',scheduleBar);
  new ResizeObserver(scheduleBar).observe(summary);new ResizeObserver(scheduleBar).observe(bar);scheduleBar();

  const touchLayout=matchMedia('(pointer: coarse)');
  const readable='h1,h2,h3,h4,h5,p,li,figure,summary,button,input,select,a,.day-header';
  const isLandscape=()=>innerWidth>innerHeight;
  let mobileWidth=innerWidth,mobileLandscape=isLandscape(),readingPosition,rotationFrame;

  function readingInset(anchor){
    const top=header.getBoundingClientRect().bottom;
    if(getComputedStyle(dock).position!=='sticky')return top;
    const dockBounds=dock.getBoundingClientRect();
    const dockCoversTop=anchor?anchor.closest('.print-day'):dockBounds.top<=top+2&&dockBounds.bottom>top;
    return top+(dockCoversTop?dockBounds.height:0);
  }

  function rememberReadingPosition(){
    if(!touchLayout.matches||rotationFrame||innerWidth!==mobileWidth||isLandscape()!==mobileLandscape)return;
    const inset=readingInset(),barBounds=bar.getBoundingClientRect();
    const bottom=barBounds.height?barBounds.top:innerHeight;
    readingPosition=null;
    // Sample the reading area below the fixed controls. Focus may still be on a previous section.
    const focused=document.activeElement;
    if(focused?.matches(readable)&&!header.contains(focused)&&!dock.contains(focused)&&!bar.contains(focused)){
      const bounds=focused.getBoundingClientRect();
      if(bounds.top>=inset-1&&bounds.top<=inset+24&&bounds.bottom<=bottom){
        readingPosition={anchor:focused,offset:bounds.top-inset};
        return;
      }
    }
    for(const dy of [8,28,52,80]){
      if(inset+dy>=bottom)break;
      for(const x of [innerWidth/3,innerWidth*2/3]){
        const hit=document.elementFromPoint(x,inset+dy);
        const anchor=hit?.closest('.day-header')||hit?.closest(readable);
        if(!anchor||header.contains(anchor)||dock.contains(anchor)||bar.contains(anchor))continue;
        readingPosition={anchor,offset:anchor.getBoundingClientRect().top-inset};
        return;
      }
    }
  }

  addEventListener('scroll',rememberReadingPosition,{passive:true});
  addEventListener('toggle',rememberReadingPosition,true);
  addEventListener('resize',()=>{
    if(!touchLayout.matches)return;
    cancelAnimationFrame(rotationFrame);
    const position=readingPosition;
    rotationFrame=requestAnimationFrame(()=>{
      rotationFrame=requestAnimationFrame(()=>{
        rotationFrame=null;
        const rotated=innerWidth!==mobileWidth&&isLandscape()!==mobileLandscape;
        mobileWidth=innerWidth;mobileLandscape=isLandscape();
        const bounds=position?.anchor.getBoundingClientRect();
        if(rotated&&bounds?.height){
          const offset=Math.max(position.offset,16-bounds.height);
          scrollBy({top:bounds.top-readingInset(position.anchor)-offset,behavior:'instant'});
        }
        rememberReadingPosition();
      });
    });
  });
  if(pendingAlignment)revealInformation(true);
  if(keepEarlyDay&&replacementSummary&&earlyTop>=itineraryHeaderOffset()&&earlyTop<innerHeight){
    scrollBy({top:replacementSummary.getBoundingClientRect().top-earlyTop,behavior:'instant'});
    replacementSummary.focus({preventScroll:true});
  }
  rememberReadingPosition();
})();
