"use strict";

const EXTRA_DEVICE_PRICE_KOPECKS = 2500;
const DEVICE_TIERS = Object.freeze([
  { from: 4, to: 5, coefficient: 1.00 },
  { from: 6, to: 9, coefficient: 0.95 },
  { from: 10, to: 19, coefficient: 0.90 },
  { from: 20, to: 49, coefficient: 0.85 },
  { from: 50, to: 100, coefficient: 0.80 }
]);
const TERM_COEFFICIENTS = Object.freeze({ 1: 1.00, 3: 0.92, 6: 0.85, 12: 0.75 });

function roundToRuble(kopecks) {
  return Math.round(kopecks / 100) * 100;
}

function subscriptionPricing(baseKopecks, deviceCount, months) {
  const count = Number(deviceCount);
  const term = Number(months);
  const base = Number(baseKopecks);

  if (!Number.isSafeInteger(base) || base < 1 ||
      !Number.isInteger(count) || count < 4 || count > 100 ||
      !Object.prototype.hasOwnProperty.call(TERM_COEFFICIENTS, term)) {
    return null;
  }

  const tier = DEVICE_TIERS.find(item => count >= item.from && count <= item.to);
  if (!tier) return null;

  // The catalogue price covers four devices. Extra slots cost 25 RUB/month each
  // before volume and long-term discounts.
  const undiscountedMonthlyKopecks = base + (count - 4) * EXTRA_DEVICE_PRICE_KOPECKS;
  const monthlyPriceKopecks = roundToRuble(undiscountedMonthlyKopecks * tier.coefficient);
  const termCoefficient = TERM_COEFFICIENTS[term];
  const priceKopecks = roundToRuble(monthlyPriceKopecks * term * termCoefficient);
  const undiscountedTotalKopecks = undiscountedMonthlyKopecks * term;

  return {
    priceKopecks,
    monthlyPriceKopecks,
    averageMonthlyKopecks: roundToRuble(priceKopecks / term),
    undiscountedMonthlyKopecks,
    undiscountedTotalKopecks,
    savingsKopecks: Math.max(0, undiscountedTotalKopecks - priceKopecks),
    extraDevicePriceKopecks: EXTRA_DEVICE_PRICE_KOPECKS,
    deviceCoefficient: tier.coefficient,
    termCoefficient,
    totalDiscountPercent: Math.round((1 - priceKopecks / undiscountedTotalKopecks) * 1000) / 10
  };
}

module.exports = {
  EXTRA_DEVICE_PRICE_KOPECKS,
  DEVICE_TIERS,
  TERM_COEFFICIENTS,
  subscriptionPricing
};
