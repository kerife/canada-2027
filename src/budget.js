/* Cálculo local. Los importes son CAD; el hotel de Montreal se recibe por estancia. */
(function (root) {
  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const localTransportPerPerson = 147.73;
  const requiredRoute = [
    {id:'quebec-hotel',name:'Alojamiento Quebec · 4 noches',category:'Alojamiento',day:13},
    {id:'ottawa-hotel',name:'Alojamiento Ottawa · 2 noches',category:'Alojamiento',day:17},
    {id:'quebec-ottawa',name:'Tren Quebec–Ottawa',category:'Transporte',day:17},
    {id:'ottawa-montreal',name:'Tren Ottawa–Montreal',category:'Transporte',day:19}
  ];
  const skiOptions = {
    tremblant:{id:'tremblant-tour',name:'Tremblant · excursión y esquí',category:'Experiencias',day:23},
    stoneham:{id:'stoneham-tour',name:'Stoneham · clase, equipo y traslado',category:'Experiencias',day:15}
  };
  function routeItems(items, skiDestination='tremblant') {
    const ski = skiOptions[skiDestination];
    if (!ski) throw new Error('Estación de esquí inválida');
    const fixed = [...requiredRoute, ski];
    const fixedIds = [...requiredRoute, ...Object.values(skiOptions)].map(spec => spec.id);
    const required = fixed.map(spec => ({...items.find(i => i.id === spec.id), ...spec, selected:true, people:2}));
    const optional = items.filter(i => !fixedIds.includes(i.id) && !(skiDestination==='stoneham' && i.id==='montmorency'));
    return [...optional, ...required];
  }
  function itemAllocation(item, day) {
    if (item.id==='foodextra') return 1/13;
    if (item.id==='quebec-hotel') return day>=13 && day<=16 ? 1/4 : 0;
    if (item.id==='ottawa-hotel') return day>=17 && day<=18 ? 1/2 : 0;
    return item.day===day ? 1 : 0;
  }
  function calculate({fx = 13.77, fxBuffer = .05, montrealHotelTotal = null, insuranceTotal = 200, mealExtra = 0, items = [], skiDestination = 'tremblant'} = {}) {
    if (!Number.isFinite(fxBuffer) || fxBuffer < 0 || fxBuffer > .08) throw new Error('Holgura inválida');
    if (!Number.isFinite(fx) || fx <= 0 || !Number.isFinite(mealExtra) || mealExtra < 0) throw new Error('Importes inválidos');
    if (montrealHotelTotal !== null && (!Number.isFinite(montrealHotelTotal) || montrealHotelTotal < 0)) throw new Error('Hotel inválido');
    if (insuranceTotal !== null && (!Number.isFinite(insuranceTotal) || insuranceTotal < 0)) throw new Error('Seguro inválido');
    const categories = {Alojamiento: 0, Comidas: (650 + mealExtra * 13) * 2, Transporte: (120 + localTransportPerPerson) * 2, 'Ropa, seguro y datos': (260 + 45) * 2 + (insuranceTotal ?? 0), Experiencias: 0, Aniversario: 0};
    const pending = [];
    if (insuranceTotal === null) pending.push('Seguro de viaje para dos');
    if (montrealHotelTotal === null) pending.push('Alojamiento Montreal · 6 noches');
    else categories.Alojamiento += montrealHotelTotal;
    routeItems(items,skiDestination).filter(i => i.selected).forEach(i => {
      if (![1, 2].includes(i.people)) throw new Error('Cantidad de personas inválida');
      if (i.amount === null || i.amount === '' || !Number.isFinite(Number(i.amount))) { pending.push(i.name); return; }
      if (Number(i.amount) < 0) throw new Error('Importe negativo');
      categories[i.category] = (categories[i.category] || 0) + Number(i.amount) * i.people;
    });
    const subtotal = round(Object.values(categories).reduce((a,b) => a+b,0) / 2);
    const reserve = round(subtotal * .1);
    const totalCAD = round(subtotal + reserve);
    const effectiveFx = round(fx * (1 + fxBuffer));
    const baseMXN = round(totalCAD * fx);
    const perPerson = round(totalCAD * effectiveFx);
    const fxIncrement = round(perPerson - baseMXN);
    return {categories, pending, isPartial: pending.length > 0, subtotal, reserve, totalCAD, perPerson, couple: round(perPerson * 2), daily: round(perPerson / 13), excess: round(perPerson - 39000), fx, fxBuffer, effectiveFx, baseMXN, fxIncrement};
  }
  root.TravelBudget = {calculate, routeItems, requiredRoute, skiOptions, itemAllocation};
  if (typeof module !== 'undefined') module.exports = root.TravelBudget;
})(typeof window === 'undefined' ? globalThis : window);
