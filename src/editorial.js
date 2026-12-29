/* Progressive presentation enhancements; budget formulas remain in app.js. */
(() => {
  'use strict';
  const ui=(tag,className,text)=>{
    const node=document.createElement(tag);node.className=className;node.dataset.editorialUi='';
    if(text)node.textContent=text;return node;
  };
  const nav=document.querySelector('.topbar nav');
  const sectionLinks=[...nav.querySelectorAll('a')];
  const sections=sectionLinks.map(a=>document.querySelector(a.getAttribute('href')));
  const observer=new IntersectionObserver(()=>{
    const current=sections.filter(section=>{const r=section.getBoundingClientRect();return r.top<innerHeight*.5&&r.bottom>72;}).at(-1);
    sectionLinks.forEach(a=>{if(current&&a.hash==='#'+current.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  },{rootMargin:'-15% 0px -55% 0px'});
  sections.forEach(s=>observer.observe(s));
  const itinerary=document.getElementById('recorrido');
  const dock=document.createElement('div');dock.className='itinerary-dock';
  const toolbar=document.getElementById('itinerary-views');
  toolbar.before(dock);dock.append(toolbar,itinerary.querySelector('.date-tabs'));
  const location=ui('div','route-position');location.setAttribute('aria-label','Base del día seleccionado');
  ['Quebec','Ottawa','Montreal'].forEach(city=>{const label=ui('span','',city);label.dataset.city=city;location.append(label);});
  toolbar.append(location);
  const tabs=[...document.querySelectorAll('[role=tab]')];
  function updatePosition(){
    const active=tabs.find(t=>t.getAttribute('aria-selected')==='true');
    const day=Number(active.id.replace('tab-',''));const city=day<17?'Quebec':day<19?'Ottawa':'Montreal';
    location.querySelectorAll('span').forEach(n=>n.toggleAttribute('data-active',n.dataset.city===city));
    const strip=active.parentElement;
    if(active.offsetLeft<strip.scrollLeft)strip.scrollLeft=active.offsetLeft;
    else if(active.offsetLeft+active.offsetWidth>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=active.offsetLeft+active.offsetWidth-strip.clientWidth;
  }
  tabs.forEach(tab=>{
    new MutationObserver(updatePosition).observe(tab,{attributes:true,attributeFilter:['aria-selected']});
  });
  updatePosition();
  document.querySelectorAll('.activity-card').forEach(card=>{
    const body=card.querySelector('.activity-body');
    const intro=body.querySelector('.place-intro');
    if(!body.querySelector('.view-options')){
      const preview=ui('p','place-preview',intro.textContent.match(/^.*?[.!?](?:\s|$)/)?.[0].trim()||intro.textContent);
      body.querySelector('h4').after(preview);
    }
    const story=document.createElement('details');story.className='place-story';
    story.append(ui('summary','','Descubrir esta parada'));
    const practical=body.querySelector('.practical');
    practical.before(story);
    story.append(intro,body.querySelector('.place-highlights'),body.querySelector('.story-sources'));
    const meta=practical.querySelector('.activity-meta');const status=practical.querySelector('.evidence');
    story.before(meta);
    if(status)story.before(status);
  });
  // Wrap exact evidence strings. Icons are CSS so textContent stays identical.
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode(node){
    return node.parentElement.closest('script,style,[data-editorial-ui],.state-badge')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;
  }});
  const texts=[];while(walker.nextNode())texts.push(walker.currentNode);
  texts.forEach(node=>{
    const pattern=/\[(?:Confirmado publicado|Sujeto a cambio|Estimado|Pendiente de confirmar|Propuesto|Plan base)[^\]]*\]/g;
    const matches=[...node.textContent.matchAll(pattern)];if(!matches.length)return;
    const frag=document.createDocumentFragment();let start=0;
    matches.forEach(match=>{
      frag.append(node.textContent.slice(start,match.index));const badge=document.createElement('span');badge.className='state-badge';
      const families=[['Confirmado publicado','confirmed'],['Sujeto a cambio','change'],['Estimado','estimated'],['Pendiente de confirmar','pending'],['Propuesto','proposed'],['Plan base','proposed']];
      badge.dataset.states=families.filter(([label])=>match[0].includes(label)).map(([,state])=>state).join(' ');
      badge.textContent=match[0];frag.append(badge);start=match.index+match[0].length;
    });frag.append(node.textContent.slice(start));node.replaceWith(frag);
  });
  document.querySelectorAll('figcaption.photo-credit').forEach(caption=>{
    const details=document.createElement('details');details.className='credit-disclosure';
    details.append(ui('summary','','Crédito de fotografía'));
    const text=document.createElement('div');text.className='credit-text';
    while(caption.firstChild)text.append(caption.firstChild);details.append(text);caption.append(details);
  });
  document.querySelectorAll('.restaurant a.source:not([aria-label])').forEach(link=>{
    const heading=link.closest('.restaurant').querySelector('h3,h4');
    if(heading)link.setAttribute('aria-label',link.textContent.trim()+' · '+heading.textContent.trim());
  });
  const review=document.getElementById('actualizacion');
  [...review.querySelectorAll('details')].find(detail=>detail.querySelector('summary')?.textContent.includes('30, 14, 7 y 2 días'))?.classList.add('prep-timeline');
  review.querySelectorAll('details').forEach(d=>d.open=false);
  const reviewGrid=review.querySelector('.prep-grid');
  const reviewArticles=[...reviewGrid.querySelectorAll('article')];
  reviewArticles.forEach(article=>{
    const detail=document.createElement('details');detail.className='review-decision';
    const summary=document.createElement('summary');summary.append(article.querySelector('h3'));detail.append(summary);
    while(article.firstChild)detail.append(article.firstChild);article.replaceWith(detail);
  });
  const family=reviewGrid.children[1];
  reviewGrid.after(family);
  const calendar=review.querySelector('#calendario-reservas');
  calendar.classList.add('review-decision');reviewGrid.append(calendar);
  document.querySelectorAll('.table-scroll').forEach(n=>{n.tabIndex=0;n.setAttribute('role','region');n.setAttribute('aria-label','Tabla de '+(n.closest('details')?.querySelector('summary')?.textContent||'planificación'));});
  document.querySelectorAll('.hotel-card').forEach(card=>{
    const body=card.querySelector('.hotel-body');
    const evidence=body.querySelector('.evidence');
    const quality=document.createElement('details');quality.className='hotel-quality';
    quality.append(ui('summary','','Calidad de los datos'));evidence.before(quality);quality.append(evidence);
    const coverage=evidence.textContent.match(/cobertura\s+(\d+)%/i);
    if(coverage){const meter=ui('meter','');meter.min=0;meter.max=100;meter.value=Number(coverage[1]);meter.setAttribute('aria-label',evidence.textContent);quality.querySelector('summary').append(meter);}
    const paragraphs=[...body.querySelectorAll(':scope>p')];
    const description=paragraphs.find(p=>p.hasAttribute('style'));
    if(description){const more=document.createElement('details');more.className='hotel-description';more.append(ui('summary','','Sobre este alojamiento'));description.before(more);more.append(description);}
  });
  const budget=document.getElementById('presupuesto');
  budget.querySelectorAll('.budget-config label[for]').forEach(label=>{
    const help=label.querySelector('.fine');
    const title=label.firstChild;
    if(!help||title.nodeType!==Node.TEXT_NODE)return;
    const input=label.control,name=document.createElement('span');
    name.id=input.id+'-label';title.before(name);name.append(title);
    input.setAttribute('aria-labelledby',name.id);
    if(!help.id)help.id=input.id+'-help';
    if(!input.hasAttribute('aria-describedby'))input.setAttribute('aria-describedby',help.id);
  });
  let previous='';
  budget.querySelectorAll('.budget-options tbody tr').forEach(row=>{
    if(row.dataset.category!==previous && !row.closest('#funciones-con-boleto')){
      const group=ui('tr','budget-group');const cell=ui('td','',row.dataset.category);cell.colSpan=3;group.append(cell);row.before(group);previous=row.dataset.category;
    }
    const note=row.querySelector('.option-note');const source=row.querySelector('a.source');
    const detail=document.createElement('details');detail.className='option-evidence';
    const summary=ui('summary','','Precio y condiciones');
    summary.setAttribute('aria-label',summary.textContent+' · '+row.dataset.name);
    detail.append(summary);note.before(detail);detail.append(note,source);
    const select=row.querySelector('.people');
    const stepper=document.createElement('div');stepper.className='people-stepper';select.before(stepper);
    const minus=ui('button','step-minus','−'),plus=ui('button','step-plus','+');minus.type=plus.type='button';
    minus.setAttribute('aria-label','Disminuir personas: '+row.dataset.name);plus.setAttribute('aria-label','Aumentar personas: '+row.dataset.name);
    stepper.append(minus,select,plus);
    function sync(){minus.disabled=select.disabled||select.value==='1';plus.disabled=select.disabled||select.value==='2';}
    [minus,plus].forEach((button,index)=>button.addEventListener('click',()=>{select.value=String(Number(select.value)+(index?1:-1));select.dispatchEvent(new Event('input',{bubbles:true}));sync();}));
    new MutationObserver(sync).observe(select,{attributes:true,attributeFilter:['disabled']});
    budget.addEventListener('input',sync);document.getElementById('reset-budget').addEventListener('click',sync);sync();
  });
  const fixedBudget=budget.querySelector('.mobile-budget');
  const prep=document.getElementById('preparativos');
  const gearPrefix='canada-2027:equipo:';
  const progress=document.getElementById('gear-progress');
  const gear=Array.from(prep.querySelectorAll('[data-gear]'),item=>{
    const label=document.createElement('label');
    const box=document.createElement('input');
    box.type='checkbox';
    box.autocomplete='off';
    label.append(box,...item.childNodes);
    item.append(label);
    const name=gearPrefix+item.dataset.gear;
    box.addEventListener('change',()=>{
      try {
        if(box.checked) localStorage.setItem(name,'1');
        else localStorage.removeItem(name);
      } catch { gearSaved=false; }
      showGear();
    });
    return {box,name};
  });
  let gearSaved=true;
  function showGear(){
    const count=gear.filter(item=>item.box.checked).length;
    progress.hidden=false;
    progress.textContent=count+' de '+gear.length+' marcados · '+(gearSaved
      ? 'Las marcas se guardan en este navegador.'
      : 'Cambios sin guardar. El navegador bloqueó el guardado o no queda espacio.');
  }
  function restoreGear(){
    if(!gearSaved) return;
    try {
      for(const {box,name} of gear) box.checked=localStorage.getItem(name)==='1';
    } catch { gearSaved=false; }
    showGear();
  }
  restoreGear();
  window.addEventListener('pageshow',restoreGear);
  window.addEventListener('storage',event=>{
    if(event.key===null || event.key.startsWith(gearPrefix)) restoreGear();
  });
  prep.querySelectorAll('.prep-grid:not(.gear-list) article').forEach(article=>{
    const heading=article.querySelector('h3');const label=document.createElement('label');label.className='prep-check';
    const checkbox=ui('input','');checkbox.type='checkbox';checkbox.setAttribute('aria-label','Marcar como revisado: '+heading.textContent);
    heading.before(label);label.append(checkbox,heading);
  });
  const sourceWrap=document.querySelector('#fuentes>.wrap');const sources=sourceWrap.querySelector(':scope>details');
  const credit=sources.querySelector('details');const licenses=credit.nextElementSibling?.nextElementSibling;
  if(credit)sourceWrap.append(credit);
  if(licenses?.tagName==='DETAILS')sourceWrap.append(licenses);
  document.querySelectorAll('.sources-grid h4').forEach(heading=>{
    const replacement=document.createElement('h3');replacement.textContent=heading.textContent;heading.replaceWith(replacement);
  });
  document.querySelector('.font-licenses').tabIndex=0;
  const reserveHint=ui('span','reserve-hint','Por persona · reserva del 10% incluida en los importes conocidos');fixedBudget.firstElementChild.append(reserveHint);
  const daily=document.getElementById('daily-costs');const chart=ui('div','daily-chart');daily.closest('table').after(chart);
  function drawChart(){
    const rows=[...daily.rows];
    if(rows.some(row=>row.cells[1].textContent.includes('parcial'))){chart.replaceChildren(ui('p','fine','La gráfica aparecerá cuando todos los días tengan importe. Consulta los pendientes en la tabla.'));return;}
    const values=rows.map(row=>Number(row.cells[1].textContent.replace(/[^\d.-]/g,'')));
    const max=Math.max(3000,...values);const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('height','200');svg.setAttribute('role','img');svg.setAttribute('aria-label','Gasto por día en MXN por persona. Cifras y justificaciones completas en la tabla anterior.');
    const step=100/rows.length;
    values.forEach((value,index)=>{
      const center=(index+.5)*step;
      const bar=document.createElementNS(ns,'rect');const height=value/max*160;
      Object.entries({x:(center-step/3)+'%',y:170-height,width:step*2/3+'%',height,fill:value>3000?'var(--accent)':'var(--ink)'}).forEach(([k,v])=>bar.setAttribute(k,v));
      const cells=rows[index].cells;
      const title=document.createElementNS(ns,'title');title.textContent=[cells[0].firstChild.textContent,cells[1].textContent+' MXN',cells[3].textContent].join(' · ');bar.append(title);svg.append(bar);
      const label=document.createElementNS(ns,'text');label.setAttribute('x',center+'%');label.setAttribute('y','193');label.setAttribute('text-anchor','middle');label.textContent=String(index+13);svg.append(label);
    });
    const line=document.createElementNS(ns,'line');const reference=170-3000/max*160;
    Object.entries({x1:'1%',x2:'99%',y1:reference,y2:reference,stroke:'var(--ink-muted)','stroke-dasharray':'4 4'}).forEach(([k,v])=>line.setAttribute(k,v));svg.append(line);
    chart.replaceChildren(ui('p','fine','Gasto por día · línea de referencia flexible: $3,000 MXN por persona'),svg);
  }
  new MutationObserver(drawChart).observe(daily,{childList:true});drawChart();
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-entered');reveal.unobserve(entry.target);}}),{threshold:.1});
  document.querySelectorAll('.activity-card').forEach(card=>reveal.observe(card));

  // Keep the early native disclosure in place until an in-progress press can activate it.
  const earlyStopEvents=new AbortController();
  let earlyStopPress, resumePresentation;
  function trackEarlyStop(event){
    if(!event.isTrusted)return;
    if(event.type==='pointerdown'){
      if(!event.isPrimary||event.button!==0)return;
      const summary=event.target.closest?.('.activity-card :is(.place-story,.practical,.companion) > summary');
      if(summary)earlyStopPress={id:event.pointerId,summary,activated:false};
      return;
    }
    const pressed=earlyStopPress;
    if(!pressed)return;
    if(event.type==='click'){
      if(event.detail>0&&pressed.summary.contains(event.target))pressed.activated=true;
      return;
    }
    if(event.type==='blur'?event.target!==window:event.pointerId!==pressed.id)return;
    // Click and native disclosure activation follow release within the input turn.
    requestAnimationFrame(()=>{
      if(earlyStopPress!==pressed)return;
      earlyStopPress=null;
      resumePresentation?.(pressed.activated?pressed.summary:null);
    });
  }
  for(const type of ['pointerdown','pointerup','pointercancel','click','blur']){
    addEventListener(type,trackEarlyStop,{capture:true,passive:true,signal:earlyStopEvents.signal});
  }
  window.deferStopPresentation=resume=>{
    delete window.deferStopPresentation;
    if(!earlyStopPress){
      earlyStopEvents.abort();
      return false;
    }
    resumePresentation=summary=>{
      earlyStopEvents.abort();
      resume(summary);
    };
    return true;
  };
})();
