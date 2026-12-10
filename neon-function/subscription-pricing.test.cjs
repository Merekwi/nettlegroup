"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { subscriptionPricing } = require("./subscription-pricing.cjs");

test("four devices keep the 149 RUB base price", () => {
  assert.equal(subscriptionPricing(14900, 4, 1).priceKopecks, 14900);
});

test("six devices receive a 5 percent volume discount", () => {
  const quote = subscriptionPricing(14900, 6, 1);
  assert.equal(quote.undiscountedMonthlyKopecks, 19900);
  assert.equal(quote.deviceCoefficient, 0.95);
  assert.equal(quote.monthlyPriceKopecks, 18900);
});

test("ten devices receive a 10 percent volume discount", () => {
  const quote = subscriptionPricing(14900, 10, 1);
  assert.equal(quote.monthlyPriceKopecks, 26900);
  assert.equal(quote.deviceCoefficient, 0.90);
});

test("twenty devices receive a 15 percent volume discount", () => {
  const quote = subscriptionPricing(14900, 20, 1);
  assert.equal(quote.monthlyPriceKopecks, 46700);
  assert.equal(quote.deviceCoefficient, 0.85);
});

test("twelve months combine volume and 25 percent term discounts", () => {
  const quote = subscriptionPricing(14900, 10, 12);
  assert.equal(quote.priceKopecks, 242100);
  assert.equal(quote.termCoefficient, 0.75);
  assert.equal(quote.totalDiscountPercent, 32.5);
});

test("one year on the base four-device plan costs 1,341 RUB", () => {
  assert.equal(subscriptionPricing(14900, 4, 12).priceKopecks, 134100);
});

test("device count below four, above one hundred, or unsupported term is rejected", () => {
  assert.equal(subscriptionPricing(14900, 3, 1), null);
  assert.equal(subscriptionPricing(14900, 101, 1), null);
  assert.equal(subscriptionPricing(14900, 4, 2), null);
});
