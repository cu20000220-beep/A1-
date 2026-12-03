/* Rank documented garment facts. Never infer physical performance or body measurements. */
'use strict';
((root, factory) => {
  const common = typeof module === 'object' && module.exports;
  const api = factory(() => common ? require('./proportion-recommendations.js') : root.A1ProportionRecommendations);
  if (common) module.exports = api;
  else root.A1WardrobeSuitability = api;
})(globalThis, getProportions => {
  const weights = Object.freeze({ comfort: 35, harmony: 35, size: 15, preference: 10, season: 5 });
  const relevantDimensions = {
    tops: ['chest'], outerwear: ['chest'], bottoms: ['waist', 'hips'], dresses: ['chest', 'waist', 'hips']
  };
  const colorLabels = {
    black: ['black', '검정', '검은', '블랙'], navy: ['navy', '네이비', '남색'],
    blue: ['blue', 'royal blue', 'royalblue', '파랑', '파란', '파란색', '블루', '로열 블루'],
    white: ['white', '흰색', '화이트'], beige: ['beige', '베이지'], grey: ['grey', 'gray', '그레이', '회색', '차콜']
  };
  const fold = value => typeof value === 'string' ? value.normalize('NFKC').trim().toLowerCase().replace(/[\s_-]+/gu, ' ') : '';
  const listedSize = value => {
    const size = fold(value), compact = size.replace(/ /g, '');
    const named = { small:'s', medium:'m', large:'l', xsmall:'xs', extrasmall:'xs',
      xlarge:'xl', extralarge:'xl', xxlarge:'xxl', xxxlarge:'xxxl', xxxxlarge:'xxxxl' };
    if (named[compact]) return named[compact];
    const extended = compact.match(/^([2-4])x(?:large|l)$/);
    return extended ? 'x'.repeat(Number(extended[1])) + 'l' : compact;
  };
  const dimension = value => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 300;
  const requested = value => Boolean(value && value !== 'all' && value !== 'any');

  function factor(reasons, active = true, negatives = []) {
    const state = reasons.length ? 'supported' : negatives.length ? 'conflict' : active ? 'unknown' : 'not_requested';
    return Object.freeze({ state, reasons: Object.freeze(reasons.length ? reasons : negatives) });
  }

  function sizeEvidence(product, size, measurements, checks) {
    const aim = listedSize(size);
    const variant = listedSize(product.offerSize);
    const sizes = [...new Set((product.sizes || []).map(listedSize).filter(Boolean))];
    const options = variant ? [variant] : sizes;
    if (aim && options.length && !options.includes(aim)) {
      return { excluded: 'size_unavailable', factor: factor([], true, ['size_unavailable']), room: false };
    }
    if (aim && options.includes(aim)) checks.add('listed_size_check');

    const fields = (relevantDimensions[product.category] || []).filter(key => dimension(measurements?.[key]));
    const chart = product.sizeChart;
    const rows = chart?.unit === 'cm' && Array.isArray(chart.rows) ? chart.rows : [];
    const selectedSizes = aim ? [aim] : options;
    const selectedRows = selectedSizes.map(option => rows.find(row => listedSize(row.size) === option));
    if (!fields.length || !selectedRows.some(Boolean)) {
      checks.add('size_unconfirmed');
      return { factor: factor([]), room: false };
    }

    if (chart.kind === 'body') {
      const exact = selectedRows.some(row => row && fields.every(key => row[key] === measurements[key]));
      if (exact) return { factor: factor(['body_chart_exact_reference']), room: false };
      // A single reference value per size doesn't establish an acceptable range.
      checks.add('body_chart_range_unconfirmed');
      return { factor: factor([]), room: false };
    }

    const circularFields = chart.kind === 'garment' && Array.isArray(chart.circumferenceFields)
      ? fields.filter(key => chart.circumferenceFields.includes(key)) : [];
    if (!circularFields.length) {
      checks.add('chart_circumference_unconfirmed');
      return { factor: factor([]), room: false };
    }
    const smaller = row => row && circularFields.some(key => dimension(row[key]) && row[key] < measurements[key]);
    if (selectedRows.every(smaller) && product.stretch === 'none') {
      return { excluded: 'rigid_chart_too_small', factor: factor([], true, ['rigid_chart_too_small']), room: false };
    }
    const room = fields.length === circularFields.length && selectedRows.some(row => row &&
      circularFields.every(key => dimension(row[key]) && row[key] > measurements[key]));
    if (selectedRows.some(smaller)) checks.add('garment_smaller_check');
    if (!room) checks.add('size_unconfirmed');
    return { factor: factor(room ? ['garment_circumference_room'] : []), room };
  }

  function comfortEvidence(product, conditions, preference, room, checks) {
    const key = preference && preference !== 'any' ? preference : conditions.purpose === 'sport' ? 'active' : 'any';
    const approvedTags = product.sourceVerified === true && !product.fixture && !product.demo ? product.tags || [] : [];
    const labels = new Set([...(product.observedFeatures || []), ...approvedTags].map(fold));
    const has = (...terms) => terms.some(term => labels.has(term));
    const stretch = product.stretch || (has('신축성 있음', '스트레치 원단', 'stretch fabric', 'stretch') ? 'moderate' : null);
    const breathing = product.breathability || (has('통기성 우수', '통기성 있음', 'breathable') ? 'moderate' : null);
    const mobility = product.mobility || (has('움직임 제한', 'restricted movement') ? 'restricted' :
      has('활동성 우수', '움직임이 자유로운', 'freedom of movement', 'free movement') ? 'free' : null);
    const unrestricted = key === 'any';
    const needsMovement = key === 'active' || conditions.purpose === 'sport';
    const reasons = [];
    const risks = [];

    if (unrestricted || key === 'roomy' || key === 'active') {
      if (['relaxed', 'wide', 'oversized'].includes(product.fit)) reasons.push('roomy_fit');
      if (has('히든 밴딩', '허리 밴딩', '허리밴딩', '밴딩 허리', 'elastic waist', 'elastic waistband')) reasons.push('elastic_waist');
      if (room) reasons.push('documented_room');
    }
    if ((unrestricted || key === 'active' || key === 'stretch') && ['moderate', 'high'].includes(stretch)) reasons.push('seller_stretch');
    if ((unrestricted || key === 'active' || key === 'breathable') && ['moderate', 'high'].includes(breathing)) reasons.push('seller_breathability');
    if ((unrestricted || key === 'active') && mobility === 'free') reasons.push('seller_free_movement');
    if (mobility === 'restricted') risks.push('restricted_movement');
    if (breathing === 'low') risks.push('low_breathability');
    if (stretch === 'none') risks.push('no_stretch');
    if (product.fit === 'slim') checks.add('slim_fit_check');
    if (!stretch) checks.add('stretch_unconfirmed');
    if (!breathing) checks.add('breathability_unconfirmed');
    if (!mobility) checks.add('mobility_unconfirmed');
    for (const risk of risks) checks.add(risk);

    const excluded = (needsMovement && mobility === 'restricted') || (key === 'breathable' && breathing === 'low') ? 'comfort_risk' : null;
    const relevantRisks = risks.filter(risk => unrestricted ||
      risk === 'restricted_movement' && needsMovement || risk === 'no_stretch' && key === 'stretch' ||
      risk === 'low_breathability' && key === 'breathable');
    return { excluded, factor: factor(excluded ? [] : reasons, true, relevantRisks) };
  }

  function preferenceEvidence(product, conditions, style, priorReasons) {
    const active = [conditions.fit, conditions.color, style].some(requested);
    const reasons = [];
    if (requested(conditions.fit) && product.fit === conditions.fit) reasons.push('preferred_fit');
    if (requested(conditions.color) && colorLabels[conditions.color]?.includes(fold(product.color))) reasons.push('preferred_color');
    const sourceStyles = product.sourceVerified === true && !product.fixture && !product.demo ? product.styles || [] : [];
    if (requested(style) && (sourceStyles.includes(style) || style === conditions.style &&
      priorReasons.some(reason => reason === 'style_match' || reason === 'style_label_matches') ||
      (product.observedFeatures || []).map(fold).includes(style))) reasons.push('preferred_style');
    return factor(reasons, active);
  }

  function seasonEvidence(product, conditions, season, priorReasons) {
    const reasons = [];
    if (requested(conditions.season)) {
      if (product.seasons?.includes(conditions.season) || season?.basis === 'source-label') reasons.push('seller_season_match');
      else if (season?.basis === 'observed-feature') reasons.push('listed_season_feature');
    }
    const purpose = requested(conditions.purpose) ? conditions.purpose === 'daily' ? 'casual' : conditions.purpose : conditions.occasion;
    const sourceOccasions = product.sourceVerified === true && !product.fixture && !product.demo ? product.occasions || [] : [];
    if (requested(purpose) && (sourceOccasions.includes(purpose) ||
      priorReasons.some(reason => reason === 'occasion_match' || reason === 'purpose_label_matches'))) reasons.push('seller_purpose_match');
    return factor(reasons, requested(conditions.season) || requested(purpose));
  }

  function assess(product, { conditions = {}, preferences = {}, profile, measurements, proportionReasons, reasons = [], seasonEvidence: season } = {}) {
    const checks = new Set();
    const proportionRules = getProportions();
    const harmony = profile ? proportionReasons || proportionRules?.evidence(product, profile) || [] : [];
    const size = sizeEvidence(product, conditions.size || preferences.size, measurements || preferences.measurements, checks);
    const comfort = comfortEvidence(product, conditions, preferences.comfort || conditions.comfort, size.room, checks);
    const style = requested(conditions.style) ? conditions.style : preferences.style;
    const factors = Object.freeze({
      comfort: comfort.factor,
      harmony: factor(harmony.length ? ['proportion_feature_match'] : [], Boolean(profile && Object.keys(profile).length)),
      size: size.factor,
      preference: preferenceEvidence(product, conditions, style, reasons),
      season: seasonEvidence(product, conditions, season, reasons)
    });
    const supported = Object.keys(weights).filter(key => factors[key].state === 'supported');
    const measured = Object.keys(weights).filter(key => ['supported', 'conflict'].includes(factors[key].state));
    return Object.freeze({
      excluded: size.excluded || comfort.excluded,
      points: measured.length ? supported.reduce((total, key) => total + weights[key], 0) : null,
      coverage: measured.reduce((total, key) => total + weights[key], 0),
      harmonyStrength: proportionRules?.weight(harmony, { ignoreFit: requested(conditions.fit) }) || 0,
      factors, checks: Object.freeze([...checks])
    });
  }

  function compare(a, b) {
    return Number(Boolean(a?.excluded)) - Number(Boolean(b?.excluded)) ||
      (b?.points ?? -1) - (a?.points ?? -1) ||
      (b?.harmonyStrength ?? 0) - (a?.harmonyStrength ?? 0);
  }

  return Object.freeze({ weights, assess, compare, normalizeSize: listedSize });
});
