/* Build outfits from reviewed offers already matched to the user's conditions. */
'use strict';
((root, factory) => {
  const common = typeof module === 'object' && module.exports;
  const api = factory(() => common ? require('./product-catalog.js') : root.A1ProductCatalog);
  if (common) module.exports = api;
  else root.A1WardrobeOutfits = api;
})(globalThis, getCatalog => {
  const slots = ['tops', 'bottoms', 'dresses', 'outerwear', 'accessories'];
  const currencies = { KRW: 1, USD: 100, EUR: 100, GBP: 100, JPY: 1 };
  const shortlistLimit = 8;
  const palette = {
    black: ['black', '검정', '검은색', '블랙'], white: ['white', '흰색', '화이트', '아이보리', 'ivory', '크림', 'cream'],
    grey: ['grey', 'gray', '그레이', '회색', '차콜', 'charcoal'], beige: ['beige', '베이지'],
    navy: ['navy', '네이비', '남색'], brown: ['brown', '브라운', '갈색'], blue: ['blue', '블루', '파란색'],
    green: ['green', '그린', '초록색', 'olive', '올리브'], red: ['red', '레드', '빨간색', 'burgundy', '버건디'],
    pink: ['pink', '핑크', '분홍색'], yellow: ['yellow', '옐로', '노란색'], purple: ['purple', '퍼플', '보라색']
  };
  const neutral = new Set(['black', 'white', 'grey', 'beige', 'navy', 'brown']);
  const fullFits = new Set(['relaxed', 'wide', 'oversized', 'semiwide']);
  const narrowFits = new Set(['slim', 'regular', 'straight']);
  const fold = value => typeof value === 'string' ? value.normalize('NFKC').trim().toLowerCase() : '';
  const known = value => Boolean(value && value !== 'any' && value !== 'all');
  const color = value => Object.keys(palette).find(key => palette[key].includes(fold(value)));

  function priceUnits(price, currency) {
    const factor = Object.hasOwn(currencies, currency) ? currencies[currency] : 0;
    if (!factor || !Number.isFinite(price) || price < 0 || price > 1e9) return null;
    const units = price * factor, rounded = Math.round(units);
    return Math.abs(units - rounded) < 1e-5 ? rounded : null;
  }

  function priceSummary(items) {
    const currenciesUsed = new Set(items.map(({ product }) => product.currency));
    if (currenciesUsed.size !== 1) return { total: null, currency: null, priceReason: 'mixed_currency' };
    const [currency] = currenciesUsed;
    const amounts = items.map(({ product }) => priceUnits(product.price, currency));
    if (amounts.includes(null)) return { total: null, currency, priceReason: 'price_unconfirmed' };
    return { total: amounts.reduce((sum, amount) => sum + amount, 0) / currencies[currency], currency, priceReason: null };
  }

  function useOccasion(conditions) {
    const selected = known(conditions.purpose) ? conditions.purpose : conditions.occasion;
    return selected === 'daily' ? 'casual' : selected;
  }

  function approvedItem(row, conditions, now) {
    const product = row?.product;
    if (!product || row.suitability?.excluded || product.sourceVerified !== true || product.demo || product.fixture
      || product.commercial?.sponsored || product.stock !== 'in_stock' || !fold(product.approvalId)
      || !/^[A-Za-z0-9_.:-]{1,160}$/.test(product.id || '') || !slots.includes(product.category)
      || !Number.isSafeInteger(product.checkedAt) || product.checkedAt <= 0 || product.checkedAt > now
      || !Number.isSafeInteger(product.expiresAt) || product.expiresAt <= now || !getCatalog()?.safeBuyerUrl(product.productUrl)) return false;
    if (known(conditions.season) && product.seasons?.length && !product.seasons.includes(conditions.season)) return false;
    return !known(conditions.gender) || product.gender === conditions.gender || product.gender === 'unisex';
  }

  function listedChest(product) {
    const chart = product.sizeChart;
    if (chart?.kind !== 'garment' || chart.unit !== 'cm' || !chart.circumferenceFields?.includes('chest')) return null;
    const size = product.offerSize || (product.sizes?.length === 1 ? product.sizes[0] : null);
    const cm = size && chart.rows?.find(row => fold(row.size) === fold(size))?.chest;
    return Number.isFinite(cm) && cm > 0 ? cm : null;
  }

  function layerMatch(base, shell) {
    const inner = listedChest(base), outer = listedChest(shell);
    if (inner !== null && outer !== null) return outer > inner;
    return narrowFits.has(base.fit) && fullFits.has(shell.fit);
  }

  function compatible(items) {
    const base = items.find(item => item.slot === 'tops' || item.slot === 'dresses')?.product;
    const shell = items.find(item => item.slot === 'outerwear')?.product;
    if (!base || !shell || shell.stretch !== 'none') return true;
    const inner = listedChest(base), outer = listedChest(shell);
    return inner === null || outer === null || outer > inner;
  }

  function coordination(items, conditions) {
    const reasons = new Set();
    const lead = items.find(item => ['tops', 'dresses'].includes(item.slot))?.product;
    const bottom = items.find(item => item.slot === 'bottoms')?.product;
    const shell = items.find(item => item.slot === 'outerwear')?.product;
    if (lead) {
      const leadColor = color(lead.color);
      for (const { product } of items) {
        if (product === lead) continue;
        const otherColor = color(product.color);
        if (leadColor && otherColor) {
          if (leadColor === otherColor) reasons.add('tonal_color_pair');
          else if (neutral.has(leadColor) || neutral.has(otherColor)) reasons.add('neutral_color_pair');
        }
        if (fold(lead.material) && fold(lead.material) === fold(product.material)) reasons.add('same_listed_material');
      }
    }
    if (lead && bottom) {
      const topFull = fullFits.has(lead.fit), bottomFull = fullFits.has(bottom.fit);
      if (topFull && narrowFits.has(bottom.fit) || bottomFull && narrowFits.has(lead.fit)) reasons.add('balanced_volume');
      else if (topFull && bottomFull && conditions.style === 'streetwear') reasons.add('coordinated_relaxed_silhouette');
    }
    if (lead && shell && layerMatch(lead, shell)) reasons.add('compatible_layering');
    if (known(conditions.season) && items.some(({ product }) => product.seasons?.includes(conditions.season))) reasons.add('seller_season_match');
    const occasion = useOccasion(conditions);
    if (known(occasion) && items.some(({ product }) => product.occasions?.includes(occasion))) reasons.add('seller_occasion_match');
    return [...reasons];
  }

  function empty(state) {
    return { state, items: [], alternatives: {}, total: null, currency: null, reasons: [] };
  }

  function compose(rows, { conditions = {}, locked = {}, now = Date.now() } = {}) {
    if (!Array.isArray(rows) || !Number.isSafeInteger(now) || now <= 0) return empty('empty');
    const budget = conditions.budget == null ? null : priceUnits(conditions.budget, conditions.currency);
    if (conditions.budget != null && budget === null) return empty('empty');
    const withinBudget = ({ total, currency }) => {
      if (budget === null) return true;
      const amount = priceUnits(total, currency);
      return currency === conditions.currency && amount !== null && amount <= budget;
    };
    const bySlot = Object.fromEntries(slots.map(slot => [slot, []]));
    const seen = new Set();
    const positions = new Map();
    for (const [index, row] of rows.slice(0, 100).entries()) {
      if (!approvedItem(row, conditions, now) || seen.has(row.product.id)) continue;
      const product = row.product;
      if (budget !== null && !withinBudget(priceSummary([{ product }]))) continue;
      seen.add(product.id);
      positions.set(product.id, index);
      bySlot[product.category].push({ slot: product.category, row, product });
    }
    if (!locked || Array.isArray(locked) || typeof locked !== 'object') return empty('invalid_selection');
    const retained = {};
    for (const [slot, id] of Object.entries(locked)) {
      const item = slots.includes(slot) && bySlot[slot].find(value => value.product.id === id);
      if (!item) return empty('invalid_selection');
      retained[slot] = item;
    }
    if (retained.dresses && (retained.tops || retained.bottoms)) return empty('invalid_selection');
    const candidates = slot => retained[slot] ? [retained[slot]] : bySlot[slot].slice(0, shortlistLimit);
    const combinations = [];
    if (!retained.tops && !retained.bottoms) for (const dress of candidates('dresses')) combinations.push([dress]);
    if (!retained.dresses) for (const top of candidates('tops')) {
      for (const bottom of candidates('bottoms')) combinations.push([top, bottom]);
    }
    const locks = [retained.outerwear, retained.accessories].filter(Boolean);
    const score = items => {
      const knownPoints = items.filter(({ row }) => Number.isFinite(row.suitability?.points));
      if (!knownPoints.length) return null;
      return knownPoints.reduce((sum, { row }) => sum + row.suitability.points, 0) / knownPoints.length;
    };
    const rank = items => items.reduce((sum, { product }) => sum + positions.get(product.id), 0) / items.length;
    const complete = combinations.map(core => {
      const items = [...core, ...locks];
      return { core, items, price: priceSummary(items), reasons: coordination(items, conditions), score: score(core), rank: rank(core) };
    }).filter(candidate => compatible(candidate.items) && withinBudget(candidate.price));
    complete.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.reasons.length - a.reasons.length ||
      Number(b.price.total !== null) - Number(a.price.total !== null) || a.rank - b.rank);
    const winner = complete[0];
    if (!winner) return empty(Object.keys(retained).length ? 'invalid_selection' : 'empty');

    const items = winner.items;
    if (!retained.outerwear && ['autumn', 'winter'].includes(conditions.season)) {
      const outer = candidates('outerwear').find(item => item.product.seasons?.includes(conditions.season) &&
        layerMatch(winner.core[0].product, item.product) && withinBudget(priceSummary([...items, item])));
      if (outer) items.splice(winner.core.length, 0, outer);
    }
    const occasion = useOccasion(conditions);
    if (!retained.accessories && occasion === 'event') {
      const accessory = candidates('accessories').find(item => item.product.occasions?.includes(occasion) &&
        withinBudget(priceSummary([...items, item])));
      if (accessory) items.push(accessory);
    }

    const alternatives = Object.fromEntries(items.map(current => [current.slot, bySlot[current.slot].filter(item => {
      if (item.product.id === current.product.id) return false;
      const revised = items.map(entry => entry === current ? item : entry);
      return compatible(revised) && withinBudget(priceSummary(revised));
    }).slice(0, shortlistLimit)]));
    const { total, currency, priceReason } = priceSummary(items);
    return { state: 'ready', items, alternatives, total, currency,
      reasons: [...coordination(items, conditions), ...(priceReason ? [priceReason] : [])] };
  }

  return Object.freeze({ compose });
});
