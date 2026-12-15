(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const mx = (n, digits=0) => new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:digits,maximumFractionDigits:digits}).format(n);
  const cad = n => new Intl.NumberFormat('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
  const approx = n => '≈ '+mx(Math.round(n/100)*100);
  const budgetData=JSON.parse($('daily-data').textContent);
  const daily=budgetData.diario;
  const tabs=Array.from(document.querySelectorAll('[role=tab]'));
  const panels=Array.from(document.querySelectorAll('[role=tabpanel]'));
  const itinerary=$('recorrido');
  const viewButtons=Array.from(document.querySelectorAll('[data-itinerary-view]'));
  const dateTabs=itinerary.querySelector('.date-tabs');
  let view='day';
  let listDetails=[];
  let active=0;
  function selectDay(index, focus=false) {
    active=Math.max(0,Math.min(tabs.length-1,index));
    tabs.forEach((tab,i)=>{
      tab.setAttribute('aria-selected',String(i===active));
      tab.tabIndex=i===active?0:-1;
      panels[i].hidden=view==='day'&&i!==active;
      panels[i].setAttribute('role',view==='list'?'region':'tabpanel');
      panels[i].setAttribute('aria-labelledby',view==='list'?`day-title-${i+13}`:tab.id);
    });
    if(focus) (view==='list'?panels[active]:tabs[active]).focus();
  }
  function dayBeingRead() {
    const dock=itinerary.querySelector('.itinerary-dock');
    const style=getComputedStyle(dock);
    const bar=dock.getBoundingClientRect();
    if(style.position!=='sticky'||bar.top>parseFloat(style.top)+1) return active;
    // Sample below the sticky controls, allowing a new day heading to come fully into view.
    const readingLine=Math.min(innerHeight-1,bar.bottom+96);
    const index=panels.findIndex(panel=>{
      const bounds=panel.getBoundingClientRect();
      return bounds.top<=readingLine&&bounds.bottom>readingLine;
    });
    return index<0?active:index;
  }
  function setView(next) {
    if(next===view) return;
    if(next==='day') active=dayBeingRead();
    view=next;
    itinerary.classList.toggle('list-view',view==='list');
    dateTabs.hidden=view==='list';
    viewButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.itineraryView===view)));
    if(view==='list') {
      listDetails=Array.from(itinerary.querySelectorAll('.practical')).filter(detail=>!detail.open);
      listDetails.forEach(detail=>detail.open=true);
    } else {
      listDetails.forEach(detail=>detail.open=false);
      listDetails=[];
    }
    $('view-help').textContent=view==='list'?'Los 13 días seguidos, con actividades y transportes.':'Una fecha a la vez, con fotografías grandes.';
    selectDay(active);
  }
  viewButtons.forEach(button=>button.addEventListener('click',()=>setView(button.dataset.itineraryView)));
  $('itinerary-views').hidden=false;
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>selectDay(i));
    tab.addEventListener('keydown',event=>{
      const keys={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1};
      if(event.key in keys){event.preventDefault();selectDay(keys[event.key],true);}
    });
  });
  document.querySelectorAll('[data-day-target]').forEach(button=>button.addEventListener('click',()=>{
    selectDay(Number(button.dataset.dayTarget)-13,true);
    if(view==='list') panels[active].scrollIntoView({block:'start'});
    else if(button.closest('.overview')) $('recorrido').scrollIntoView({block:'start'});
  }));
  const incomingDay=tabs.findIndex(tab=>'#'+tab.getAttribute('aria-controls')===location.hash);
  if(incomingDay>=0)dateTabs.dataset.incomingDay=location.hash;
  selectDay(incomingDay);
  dateTabs.removeAttribute('data-initializing');
  const rows=Array.from(document.querySelectorAll('.budget-options tbody tr'));
  const skiSelector=$('ski-destination');
  const fallsDate=$('montmorency-day');
  const fallsCheck=$('option-montmorency');
  const spanishWalk=$('option-toonie');
  const quebecHotelInput=$('amount-quebec-hotel');
  const train13Input=$('train-13-total');
  const flightReceipt=$('vuelo-total-mxn');
  flightReceipt.closest('.flight-entry').hidden=false;
  function renderExpenses(baseFx){
    const amounts=document.querySelectorAll('#gastos-del-viaje [data-expense-cad]');
    let knownCAD=0;
    for(const cell of amounts){
      const amount=Number(cell.dataset.expenseCad);
      cell.textContent='≈ MXN '+cad(amount*baseFx);
      knownCAD+=amount;
    }
    const hasFlight=flightReceipt.value!=='' && flightReceipt.validity.valid;
    const flightMXN=hasFlight?flightReceipt.valueAsNumber:0;
    $('vuelo-importe').textContent=!flightReceipt.validity.valid?'Revisar importe':hasFlight?'MXN '+cad(flightMXN):'Por confirmar';
    $('gastos-tipo-cambio').textContent=cad(baseFx);
    $('gastos-total-mxn').textContent='≈ MXN '+cad(knownCAD*baseFx+flightMXN);
    $('gastos-total-cad').textContent=(hasFlight?'≈ CAD ':'CAD ')+cad(knownCAD+flightMXN/baseFx);
  }
  const clothingInput=$('clothing-total');
  const airport25Select=$('airport-25');
  const skiIds=Object.values(TravelBudget.skiOptions).map(option=>option.id);
  function collectItems(){return rows.map(row=>({name:row.dataset.name,category:row.dataset.category,amount:row.querySelector('.cost-input')?.value ?? Number(row.dataset.amount),people:Number(row.querySelector('.people').value),selected:row.querySelector('.option-check').checked,day:Number(row.dataset.day),id:row.dataset.id}));}
  function renderBudget(){
    const skiDestination=skiSelector.value;
    const activeSki=TravelBudget.skiOptions[skiDestination];
    if(activeSki.day!==23)fallsDate.value='15';
    fallsDate.disabled=!fallsCheck.checked||activeSki.day!==23;
    fallsCheck.closest('tr').dataset.day=fallsDate.value;
    spanishWalk.disabled=activeSki.day===16 || (fallsCheck.checked && fallsDate.value==='16' && $('people-montmorency').value==='2');
    if(spanishWalk.disabled)spanishWalk.checked=false;
    const baseFx=Number($('fx').value),fxBuffer=Number($('fx-buffer').value);
    const fx=Math.round(baseFx*(1+fxBuffer)*100)/100;
    if(!$('fx').value || !$('fx').checkValidity()){$('input-error').textContent='Introduce un tipo de cambio válido entre 1 y 100 MXN por CAD. Se conserva el último cálculo válido.';$('input-error').hidden=false;return;}
    renderExpenses(baseFx);
    rows.forEach(row=>{
      const id=row.dataset.id;
      const isSki=skiIds.includes(id);
      row.hidden=(isSki && id!==activeSki.id) || (activeSki.day===15 && id==='montmorency');
      if(isSki)row.querySelector('.option-check').checked=id===activeSki.id;
      const selected=!row.hidden && row.querySelector('.option-check').checked;
      const cost=row.querySelector('.cost-input');
      if(cost)cost.disabled=!selected;
      row.querySelector('.people').disabled=!selected || isSki || TravelBudget.requiredRoute.some(r=>r.id===id);
    });
    const invalid=rows.find(row=>!row.hidden && row.querySelector('.option-check').checked && row.querySelector('.cost-input') && !row.querySelector('.cost-input').checkValidity());
    if(invalid){$('input-error').textContent='Revisa el importe de '+invalid.dataset.name+': revisa el rango y los decimales. Los importes de habitaciones, interurbanos y actividades que se reparten entre dos admiten medio centavo por persona.';$('input-error').hidden=false;return;}
    if(!$('hotel-scenario').checkValidity()){$('input-error').textContent='Introduce un total de alojamiento válido en CAD para seis noches.';$('input-error').hidden=false;return;}
    if(!train13Input.checkValidity()){$('input-error').textContent='Revisa el importe del trayecto del 13 para dos en CAD. Usa un importe igual o mayor a cero, con hasta dos decimales.';$('input-error').hidden=false;return;}
    if(!clothingInput.checkValidity()){$('input-error').textContent='Revisa el gasto de ropa y botas para dos en CAD. Usa un importe igual o mayor a cero, con hasta dos decimales.';$('input-error').hidden=false;return;}
    const clothingTotal=clothingInput.value===''?null:Number(clothingInput.value);
    const insuranceInput=$('insurance-total');
    if(!insuranceInput.checkValidity()){$('input-error').textContent='Revisa la prima del seguro para dos en CAD. Usa un importe igual o mayor a cero, con hasta dos decimales.';$('input-error').hidden=false;return;}
    const insuranceTotal=insuranceInput.value===''?null:Number(insuranceInput.value);
    const train13Total=Number(train13Input.defaultValue);
    $('input-error').hidden=true;
    const rawItems=collectItems(), items=TravelBudget.routeItems(rawItems,skiDestination), hotelValue=$('hotel-scenario').value;
    const montrealHotelTotal=hotelValue===''?null:Number(hotelValue);
    const result=TravelBudget.calculate({fx:baseFx,fxBuffer,montrealHotelTotal,insuranceTotal,clothingTotal,train13Total,airport25:airport25Select.value,items:rawItems,skiDestination});
    const selectedLodging=$('selected-lodging');
    const allRooms=quebecHotelInput.value!=='' && $('amount-ottawa-hotel').value!=='' && montrealHotelTotal!==null;
    selectedLodging.textContent=allRooms?'Incluye CAD '+cad(result.categories.Alojamiento)+' de hospedaje por las 12 noches para dos.':'';
    selectedLodging.hidden=!allRooms;
    const {airport25,urbanPerPerson}=result.transport;
    const partial=result.isPartial;
    const reserveLabel=partial?'Reserva · 10% sobre importe conocido':'Reserva · 10%';
    $('budget-person-heading').textContent=partial?'Importe conocido por persona':'Total del viaje por persona';
    $('total-person').textContent=partial?'Total parcial':approx(result.perPerson);
    $('total-cad').textContent=partial?'Faltan importes de la ruta · consulta los pendientes': 'MXN · ≈ '+Math.round(result.totalCAD).toLocaleString('es-MX')+' CAD por persona';
    $('mobile-total').textContent=partial?'Total parcial':approx(result.perPerson)+' total por persona';
    $('mobile-pending').textContent=partial?result.pending.length+' importe(s) pendiente(s)':'Escenario · sin vuelos';
    $('total-couple').textContent=partial?'Total parcial':approx(result.couple)+' MXN';
    const diff=result.daily-3000;
    $('comparison').textContent=partial?'El promedio diario se completa al introducir los importes elegidos.':'Promedio de '+mx(result.daily)+'/persona/día; '+mx(Math.abs(diff))+(diff>=0?' por encima':' por debajo')+' de la referencia flexible.';
    const quebecHotelAmount=items.find(item=>item.id==='quebec-hotel').amount;
    const base=[
      ['Quebec · 4 noches',quebecHotelAmount===''||quebecHotelAmount===null?null:Number(quebecHotelAmount)],
      ['Montreal · 6 noches',montrealHotelTotal===null?null:montrealHotelTotal/2],
      ['Comidas · 13 días',650],
      ['Transporte Montreal–Quebec · 13 feb',train13Total===null?null:train13Total/2,train13Total===null?null:cad(train13Total)+' CAD / pareja'],
      ['Transporte urbano · provisión',urbanPerPerson],
      [airport25.label+' · 25 feb',airport25.total/2],
      ['Ropa y botas',clothingTotal===null?null:clothingTotal/2],
      ['Datos y lavandería',45],
      ['Seguro del viaje',insuranceTotal===null?null:insuranceTotal/2]
    ];
    $('base-costs').innerHTML=base.map(([name,value,originalPrice])=>`<div class="base-row"><span>${name}<small class="original-price">${value===null?'Falta el importe':originalPrice??cad(value)+' CAD / persona'}</small></span><strong>${value===null?'Pendiente':mx(value*fx)}</strong></div>`).join('');
    const names={Alojamiento:'Alojamiento',Comidas:'Comidas',Transporte:'Transporte','Ropa, seguro y datos':'Ropa, seguro y datos',Experiencias:'Experiencias',Aniversario:'Aniversario'};
    $('category-totals').innerHTML='<p class="fine">Subtotales por persona · MXN</p>'+Object.entries(result.categories).map(([name,value])=>{const unpriced=(name==='Ropa, seguro y datos'&&(insuranceTotal===null||clothingTotal===null))||(name==='Transporte'&&train13Total===null)||items.some(i=>i.selected&&i.category===name&&(i.amount===''||i.amount===null));const hotelPending=name==='Alojamiento'&&montrealHotelTotal===null;return `<div class="base-row"><span>${names[name]||name}</span><strong>${unpriced&&value===0?'Falta el importe':mx(value/2*fx)+(unpriced||hotelPending?' + pendiente':'')}</strong></div>`;}).join('')+`<div class="base-row"><span>${reserveLabel}</span><strong>${mx(result.reserve*fx)}</strong></div>`;
    $('pending-costs').replaceChildren();
    const warning=document.createElement('strong');
    warning.textContent=partial?'Total parcial: faltan '+result.pending.length+' importes.':'Todos los conceptos seleccionados tienen importe de planificación.';
    $('pending-costs').append(warning);
    if(result.pending.length){const list=document.createElement('ul');result.pending.forEach(name=>{const li=document.createElement('li');li.textContent=name;list.append(li);});$('pending-costs').append(list);}
    const caption=document.createElement('p');caption.textContent='Este cálculo usa importes de planificación. El VIA #24 está incluido al precio de compra para dos. Los trayectos del 17 y del 19 se ingresan por persona. Quebec y Ottawa se ingresan por persona y por estancia, Montreal por habitación y el esquí por persona. El traslado del 23 ya tiene 8 CAD por persona en movilidad. La opción de Tremblant en transporte público descuenta esos 8 del importe que carga.';$('pending-costs').append(caption);
    $('exact-total').innerHTML=`<p class="fine">${partial?'Importe conocido, no total final: ':''}subtotal ${cad(result.subtotal)} CAD/persona + reserva ${cad(result.reserve)} CAD = ${cad(result.totalCAD)} CAD/persona. Cambio base ${baseFx} + ${fxBuffer*100}% de holgura = ${fx} MXN/CAD: ${mx(result.perPerson,2)}/persona y ${mx(result.couple,2)}/pareja.</p>`;
    $('fx-breakdown').textContent='Cambio base '+baseFx+' MXN/CAD; protegido '+fx+' MXN/CAD. Incremento cambiario sobre importe conocido: '+mx(result.fxIncrement,2)+'/persona. Reserva operativa del 10% aplicada una sola vez en CAD.';
    rows.filter(row=>!row.hidden).forEach(row=>{
      const item=items.find(item=>item.id===row.dataset.id);
      const value=item.amount;
      row.querySelector('.option-mxn').textContent=value===null||value===''?'Pendiente de importe':mx(Number(value)*fx)+' MXN / persona';
    });
    const priced=i=>i.amount!==''&&i.amount!==null&&Number.isFinite(Number(i.amount));
    const selected=items.filter(i=>i.selected);
    $('daily-costs').innerHTML=daily.map(d=>{
      const day=Number(d.fecha.slice(-2));
      const trainPerPerson=day===13?(train13Total??0)/2:(d.tren_CAD_pp??0);
      const localPerPerson=day===25?airport25.total/2:d.local_CAD_pp;
      // Lodging comes from the selected room, allocated to its nights below.
      let amount=d.comidas_CAD_pp+trainPerPerson+localPerPerson;
      let dayPending=(day===13&&train13Total===null)||(day>=19&&day<=24&&montrealHotelTotal===null);
      if(day>=19&&day<=24&&montrealHotelTotal!==null)amount+=montrealHotelTotal/2/6;
      selected.forEach(i=>{
        const allocation=TravelBudget.itemAllocation(i,day);
        if(!allocation)return;
        if(!priced(i)){dayPending=true;return;}
        amount+=Number(i.amount)*i.people/2*allocation;
      });
      const total=amount*fx,excess=Math.max(0,total-3000);
      const reasons={13:'Llegada a Quebec y noche de Carnaval',14:'Carnaval y Super Bowl',15:activeSki.day===15?'Stoneham · clase y traslado':'Quebec · casco histórico y Montmorency si se añade',16:activeSki.day===16?'Stoneham y regreso para el hockey':'Museo y hockey',17:'Quebec–Ottawa y alojamiento',18:'Ottawa · segunda noche',19:'Ottawa–Montreal y hotel',20:'Mont Royal y barrios · fin de semana',21:'Viejo Montreal',22:'Nuestro aniversario',23:activeSki.day===23?'Tremblant · clase y traslado':'Montreal · día libre',24:'Biodôme y Hochelaga',25:airport25.label};
      let reason=reasons[day]||'Hotel, comidas y movilidad local';
      if(fallsCheck.checked&&fallsDate.value==='16'){
        if(day===15)reason='Quebec · Parlamento y casco histórico';
        if(day===16)reason='Montmorency, museo y hockey';
      }
      const dailyPrice=dayPending?`Total parcial<small class="original-price">${mx(total)} ya incluidos</small>`:mx(total);
      const dailyExcess=excess>0?(dayPending?'<span class="visually-hidden">Al menos </span><span aria-hidden="true">≥ </span>':'+')+mx(excess):'—';
      return `<tr class="${excess>0?'over':''}"><th scope="row">${day} feb<span class="mobile-reason">${reason}</span></th><td>${dailyPrice}</td><td>${dailyExcess}</td><td>${reason}${dayPending?' · importes pendientes':''}</td></tr>`;
    }).join('');
    $('budget-live').textContent=partial?'Total parcial: '+result.pending.length+' importes pendientes.':'Escenario '+mx(result.perPerson)+' pesos por persona, '+mx(result.couple)+' por pareja.';

  }
  function halfCouplePrice(coupleTotal){
    const cents=Math.round(Number(coupleTotal)*100);
    return (cents/200).toFixed(cents%2===0 ? 2 : 3);
  }
  const budgetReturn=$('budget-return');
  function showComparisonBudget(button,returnLabel){
    renderBudget();
    const origin='#'+button.id;
    budgetReturn.href=origin;
    budgetReturn.textContent=returnLabel;
    budgetReturn.hidden=false;
    history.replaceState(history.state,'',origin);
    location.hash='budget-summary';
    $('budget-summary').focus({preventScroll:true});
    $('budget-summary').scrollIntoView({block:'start'});
    rememberBudget();
  }
  function focusComparisonOrigin(){
    const button=document.getElementById(location.hash.slice(1));
    if(!button?.matches('.ski-calculate,.hotel-calculate,.transfer-calculate'))return;
    for(let detail=button.closest('details');detail;detail=detail.parentElement?.closest('details')){
      detail.open=true;
    }
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange',focusComparisonOrigin);
  window.addEventListener('pageshow',focusComparisonOrigin);
  const hotelReference=$('hotel-reference');
  const hotelScenario=$('hotel-scenario');
  document.querySelectorAll('.hotel-calculate').forEach(button=>{
    button.hidden=false;
    button.addEventListener('click',()=>{
      quebecHotelInput.value=halfCouplePrice(button.dataset.quebec);
      $('amount-ottawa-hotel').value=halfCouplePrice(button.dataset.ottawa);
      hotelScenario.value=button.dataset.montreal;
      hotelReference.value=button.dataset.montreal;
      showComparisonBudget(button,'Volver a esta comparación de hospedaje');
    });
  });
  document.querySelectorAll('.ski-calculate').forEach(button=>{
    button.hidden=false;
    button.addEventListener('click',()=>{
      const station=button.dataset.station;
      const {id,day}=TravelBudget.skiOptions[station];
      // Only Tremblant includes the day's ordinary transit. On the 16th that allowance covers the hockey trip.
      const plannedMobility=station==='tremblant'?daily.find(entry=>Number(entry.fecha.slice(-2))===day).local_CAD_pp:0;
      skiSelector.value=station;
      $('amount-'+id).value=halfCouplePrice(Number(button.dataset.couple)-2*plannedMobility);
      const falls=day!==15;
      $('option-montmorency').checked=falls;
      if(falls){
        $('option-montmorency').closest('tr').querySelector('.people').value='2';
      }
      showComparisonBudget(button,'Volver a las excursiones');
    });
  });
  document.querySelectorAll('.transfer-calculate').forEach(button=>{
    button.hidden=false;
    button.addEventListener('click',()=>{
      $('amount-quebec-ottawa').value=halfCouplePrice(button.dataset.day17);
      $('amount-ottawa-montreal').value=halfCouplePrice(button.dataset.day19);
      showComparisonBudget(button,'Volver a los boletos entre ciudades');
    });
  });
  document.querySelectorAll('.cost-example').forEach(button=>{
    button.hidden=false;
    button.addEventListener('click',()=>{
      const row=button.closest('tr');
      const amount=row.querySelector('.cost-input');
      amount.value=halfCouplePrice(Number(button.dataset.coupleCents)/100);
      row.querySelector('.option-check').checked=true;
      const people=row.querySelector('.people');
      people.value='2';
      people.dispatchEvent(new Event('input',{bubbles:true}));
      amount.focus({preventScroll:true});
    });
  });
  hotelReference.addEventListener('input',()=>{hotelScenario.value=hotelReference.value;});
  hotelScenario.addEventListener('input',()=>{
    if(hotelScenario.value!==hotelReference.value)hotelReference.value='';
  });
  // Cada par ofrece dos actividades incompatibles en una misma franja.
  const exclusivePairs = [
    [$('option-mcq'), $('option-mnbaq')],
    [$('option-symbio'), $('option-danza-ottawa')],
    [$('option-mercure-cine'), $('option-mem-vive-voix')]
  ];
  for (const [first, second] of exclusivePairs) {
    first.addEventListener('input', () => { if (first.checked) second.checked = false; });
    second.addEventListener('input', () => { if (second.checked) first.checked = false; });
  }
  const budgetControls = [...document.querySelectorAll('#presupuesto input[id], #presupuesto select[id]')];
  budgetControls.forEach(control=>control.addEventListener('input',()=>{
    renderBudget();
    rememberBudget();
  }));
  $('reset-budget').addEventListener('click',()=>{
    fallsDate.value='15';
    $('insurance-total').value=$('insurance-total').defaultValue;$('fx').value=$('fx').defaultValue;$('fx-buffer').value='.05';hotelScenario.value='';hotelReference.value='';skiSelector.value='tremblant';
    clothingInput.value=clothingInput.defaultValue;
    train13Input.value=train13Input.defaultValue;
    airport25Select.value='taxi';
    rows.forEach(row=>{row.querySelector('.option-check').checked=row.dataset.default==='true';row.querySelector('.people').value='2';const input=row.querySelector('.cost-input');if(input)input.value=input.defaultValue;});renderBudget();
    rememberBudget();
  });
  renderBudget();
  // Back and reload can restore the price fields after the browser has painted the initial totals.
  const budgetPrefix = 'presupuesto:' + location.pathname + ':';
  const budgetKey = budgetPrefix + budgetData.revision;
  let restoringBudget = false;
  function rememberBudget(){
    if (restoringBudget) return;
    const values = Object.fromEntries(budgetControls.map(field => [
      field.id, field.type === 'checkbox' ? field.checked : field.value
    ]));
    const budget = {values, confirmedStay: 'bellevue'};
    if (!budgetReturn.hidden) budget.origin = [budgetReturn.hash.slice(1), budgetReturn.textContent];
    try { sessionStorage.setItem(budgetKey, JSON.stringify(budget)); } catch { /* Almacenamiento deshabilitado. */ }
  }
  window.addEventListener('pagehide',rememberBudget);
  window.addEventListener('pageshow', event => {
    if (event.persisted) return;
    const navigation = performance.getEntriesByType('navigation')[0];
    if (!navigation || !['reload','back_forward'].includes(navigation.type)) return;
    let saved;
    try {
      const stored = sessionStorage.getItem(budgetKey) ?? sessionStorage.getItem(budgetPrefix + '2026-12-15-reserva-bellevue');
      saved = JSON.parse(stored);
    } catch { /* Usar lo que restauró el navegador. */ }
    restoringBudget = true;
    requestAnimationFrame(() => {
      train13Input.value = train13Input.defaultValue;
      if (saved?.values) {
        for (const field of budgetControls) {
          if (field.readOnly || !Object.hasOwn(saved.values, field.id)) continue;
          if (field.type === 'checkbox') field.checked = saved.values[field.id];
          else field.value = saved.values[field.id];
        }
        if (saved.confirmedStay !== 'bellevue') quebecHotelInput.value = quebecHotelInput.defaultValue;
        const origin = saved.origin && $(saved.origin[0]);
        if (origin?.matches('.hotel-calculate,.ski-calculate,.transfer-calculate')) {
          budgetReturn.href = '#' + origin.id;
          budgetReturn.textContent = saved.origin[1];
          budgetReturn.hidden = false;
        }
      }
      $('fx-buffer').dispatchEvent(new Event('input', {bubbles:true}));
      restoringBudget = false;
    });
  });
  const downloadGuide=$('download-guide');
  if(location.protocol==='file:'){
    downloadGuide.hidden=true;
    $('offline-description').textContent='Están leyendo la copia guardada. Pueden consultar las fotos y ajustar el presupuesto sin conexión. Para conservar los importes que ven ahora, guarden el PDF.';
    document.addEventListener('DOMContentLoaded',()=>{
      if(document.querySelector('img[data-photo]:not([src])')){
        $('offline-description').textContent='La descarga quedó incompleta y faltan fotografías. Vuelvan a abrir el sitio con conexión y descarguen la guía otra vez.';
      }
    },{once:true});
  }else{
    const guideUrl=new URL(location.href);
    guideUrl.hash='';
    downloadGuide.href=guideUrl.href;
  }
  $('print-plan').addEventListener('click',()=>window.print());
  let printDetails=[];
  window.addEventListener('beforeprint',()=>{
    panels.forEach(panel=>panel.hidden=false);
    printDetails=[...document.querySelectorAll('details')].filter(detail=>!detail.open);
    printDetails.forEach(detail=>detail.open=true);
  });
  window.addEventListener('afterprint',()=>{
    printDetails.forEach(detail=>detail.open=false);
    printDetails=[];selectDay(active);
  });
})();
