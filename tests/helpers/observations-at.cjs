'use strict';

module.exports = function observationsAt(snapshot, now) {
  return {
    ...snapshot,
    observedAt: Math.min(snapshot.observedAt, now),
    products: structuredClone(snapshot.products.filter(product => product.checkedAt <= now))
  };
};
