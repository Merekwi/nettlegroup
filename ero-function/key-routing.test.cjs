const test = require("node:test");
const assert = require("node:assert/strict");
const {
  poolKeyRoutingWeight,
  weightedRandomPoolKey
} = require("./api-handler.cjs");

const now = Date.now();

test("new keys start with a neutral routing weight", () => {
  const weight = poolKeyRoutingWeight({}, now);
  assert.ok(Math.abs(weight - 1.1) < 1e-12);
});

test("recent successful history raises a key's chance without making it deterministic", () => {
  const strong = poolKeyRoutingWeight({
    recent_successes: 8,
    recent_provider_errors: 0,
    recent_network_errors: 0,
    last_success_at: new Date(now - 1000)
  }, now);
  const neutral = poolKeyRoutingWeight({}, now);
  assert.ok(strong > neutral);
  assert.ok(strong <= 1.3);
  assert.ok(strong >= 0.7);
});

test("recent provider failures lower a key's chance, especially a 403", () => {
  const failing = poolKeyRoutingWeight({
    recent_successes: 0,
    recent_provider_errors: 5,
    recent_network_errors: 0,
    last_failure_at: new Date(now - 1000),
    latest_status_code: 403
  }, now);
  const neutral = poolKeyRoutingWeight({}, now);
  assert.ok(failing < neutral);
  assert.ok(failing >= 0.7);
});

test("old failure timestamps naturally lose their cooling effect", () => {
  const staleFailure = poolKeyRoutingWeight({
    last_failure_at: new Date(now - 24 * 60 * 60 * 1000),
    latest_status_code: 403
  }, now);
  assert.ok(Math.abs(staleFailure - 1.1) < 0.001);
});

test("weighted choice remains random and can select a lower-scored key", () => {
  const strong = {
    id: "strong",
    recent_successes: 8,
    last_success_at: new Date(now - 1000)
  };
  const weak = {
    id: "weak",
    recent_provider_errors: 5,
    last_failure_at: new Date(now - 1000),
    latest_status_code: 403
  };

  assert.equal(weightedRandomPoolKey([strong, weak], () => 0, now).id, "strong");
  assert.equal(weightedRandomPoolKey([strong, weak], () => 0.999999, now).id, "weak");
});

test("weighted choice safely handles an empty candidate pool", () => {
  assert.equal(weightedRandomPoolKey([], () => 0.5, now), null);
});
