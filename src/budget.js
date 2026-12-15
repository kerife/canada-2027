/* Cálculo local. Los importes son CAD; el hotel de Montreal se recibe por estancia. */
(function (root) {
  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const commonJS = typeof module !== 'undefined' && module.exports;
  const budget = commonJS ? require('../../Presupuesto-Febrero-2027.json') : null;
  const provisions = budget?.previos_y_transversales;
  const bookedTrain13Total = budget ? budget.tren_13_confirmado.total_CAD_dos : Number(root.document.getElementById('train-13-total').defaultValue);
  function defaultCoupleTotal(inputId, perPersonKey) {
    if (provisions) return provisions[perPersonKey] * 2;
    const value = root.document?.getElementById(inputId)?.defaultValue;
    return value == null || value === '' ? null : Number(value);
  }
  const defaultInsuranceTotal = defaultCoupleTotal('insurance-total', 'seguro_CAD_pp');
  const defaultClothingTotal = defaultCoupleTotal('clothing-total', 'ropa_botas_CAD_pp');
  const urbanTransportPerPerson = 123;
  const airport25Options = {
    // CAD 49.45 per vehicle rounds to the existing provision of CAD 24.73 per person.
    taxi: {label:'Taxi directo a YUL', total:24.73 * 2},
    bus: {label:'Autobús 747 a YUL', total:22.50},
    covered: {label:'Autobús 747 a YUL · título ya pagado', total:0}
  };
  const requiredRoute = [
    {id:'quebec-hotel',name:'Alojamiento Quebec · 4 noches',category:'Alojamiento',day:13},
    {id:'ottawa-hotel',name:'Alojamiento Ottawa · 2 noches',category:'Alojamiento',day:17},
    {id:'quebec-ottawa',name:'Transporte Quebec–Ottawa',category:'Transporte',day:17},
    {id:'ottawa-montreal',name:'Transporte Ottawa–Montreal',category:'Transporte',day:19}
  ];
  const skiOptions = {
    tremblant:{id:'tremblant-tour',name:'Tremblant · excursión y esquí',category:'Experiencias',day:23},
    stoneham:{id:'stoneham-tour',name:'Stoneham · clase, equipo y traslado',category:'Experiencias',day:15},
    'stoneham-16':{id:'stoneham-16-tour',name:'Stoneham el martes · clase y coche desde HI',category:'Experiencias',day:16}
  };
  function routeItems(items, skiDestination='tremblant') {
    const ski = skiOptions[skiDestination];
    if (!ski) throw new Error('Estación de esquí inválida');
    const fixed = [...requiredRoute, ski];
    const fixedIds = [...requiredRoute, ...Object.values(skiOptions)].map(spec => spec.id);
    const required = fixed.map(spec => ({...items.find(i => i.id === spec.id), ...spec, selected:true, people:2}));
    const optional = items.filter(i => !fixedIds.includes(i.id) && !(ski.day===15 && i.id==='montmorency'));
    return [...optional, ...required];
  }
  function itemAllocation(item, day, quebecHotelSplit = null) {
    if (item.id==='foodextra') return 1/13;
    if (item.id==='quebec-hotel') {
      if (day<13 || day>16) return 0;
      const [firstNight, lastThreeNights] = quebecHotelSplit ?? [0, 0];
      const stayTotal = firstNight + lastThreeNights;
      if (stayTotal===0) return 1/4;
      return day===13 ? firstNight/stayTotal : lastThreeNights/stayTotal/3;
    }
    if (item.id==='ottawa-hotel') return day>=17 && day<=18 ? 1/2 : 0;
    return item.day===day ? 1 : 0;
  }
  function calculate({fx = 13.77, fxBuffer = .05, montrealHotelTotal = null, insuranceTotal = defaultInsuranceTotal, clothingTotal = defaultClothingTotal, train13Total = bookedTrain13Total, airport25 = 'taxi', mealExtra = 0, items = [], skiDestination = 'tremblant'} = {}) {
    if (!Number.isFinite(fxBuffer) || fxBuffer < 0 || fxBuffer > .08) throw new Error('Holgura inválida');
    if (!Number.isFinite(fx) || fx <= 0 || !Number.isFinite(mealExtra) || mealExtra < 0) throw new Error('Importes inválidos');
    if (montrealHotelTotal !== null && (!Number.isFinite(montrealHotelTotal) || montrealHotelTotal < 0)) throw new Error('Hotel inválido');
    if (clothingTotal !== null && (!Number.isFinite(clothingTotal) || clothingTotal < 0)) throw new Error('Importe de ropa inválido');
    if (insuranceTotal !== null && (!Number.isFinite(insuranceTotal) || insuranceTotal < 0)) throw new Error('Seguro inválido');
    if (train13Total !== null && (!Number.isFinite(train13Total) || train13Total < 0)) throw new Error('Importe del primer tren inválido');
    if (!Object.hasOwn(airport25Options, airport25)) throw new Error('Traslado a YUL inválido');
    const transport = {train13Total, urbanPerPerson:urbanTransportPerPerson, airport25:{...airport25Options[airport25]}};
    const categories = {Alojamiento: 0, Comidas: (650 + mealExtra * 13) * 2, Transporte: urbanTransportPerPerson * 2 + transport.airport25.total + (train13Total ?? 0), 'Ropa, seguro y datos': round(45 * 2 + (clothingTotal ?? 0) + (insuranceTotal ?? 0)), Experiencias: 0, Aniversario: 0};
    const pending = [];
    if (clothingTotal === null) pending.push('Ropa y botas para dos');
    if (insuranceTotal === null) pending.push('Seguro de viaje para dos');
    if (train13Total === null) pending.push('Transporte Montreal–Quebec · 13 feb');
    if (montrealHotelTotal === null) pending.push('Alojamiento Montreal · 6 noches');
    else categories.Alojamiento += montrealHotelTotal;
    routeItems(items,skiDestination).filter(i => i.selected).forEach(i => {
      if (![1, 2].includes(i.people)) throw new Error('Cantidad de personas inválida');
      if (i.amount === null || i.amount === '' || !Number.isFinite(Number(i.amount))) { pending.push(i.name); return; }
      if (Number(i.amount) < 0) throw new Error('Importe negativo');
      categories[i.category] = (categories[i.category] || 0) + Number(i.amount) * i.people;
    });
    categories.Transporte = round(categories.Transporte);
    const coupleCents = Object.values(categories).reduce((sum, amount) => sum + Math.round(amount * 100), 0);
    const perPersonCents = Math.round(coupleCents / 2);
    const subtotal = perPersonCents / 100;
    const reserve = Math.round(perPersonCents / 10) / 100;
    const totalCAD = round(subtotal + reserve);
    const effectiveFx = round(fx * (1 + fxBuffer));
    const baseMXN = round(totalCAD * fx);
    const perPerson = round(totalCAD * effectiveFx);
    const fxIncrement = round(perPerson - baseMXN);
    return {categories, transport, pending, isPartial: pending.length > 0, subtotal, reserve, totalCAD, perPerson, couple: round(perPerson * 2), daily: round(perPerson / 13), excess: round(perPerson - 39000), fx, fxBuffer, effectiveFx, baseMXN, fxIncrement};
  }
  root.TravelBudget = {calculate, routeItems, requiredRoute, skiOptions, itemAllocation};
  if (commonJS) module.exports = root.TravelBudget;
})(typeof window === 'undefined' ? globalThis : window);
