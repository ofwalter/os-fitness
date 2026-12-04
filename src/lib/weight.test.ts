import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, totalLoss, weeklyChange, withTrend } from "./weight.ts";

const log = (...entries: [day: number, pounds: number][]) =>
  withTrend(entries.map(([day, pounds], i) => ({ id: String(i), at: day * DAY, pounds })));

test("trend weight averages the 7 days up to each weigh-in", () => {
  assert.deepEqual(log([0, 200], [3, 198], [7, 196]).map((p) => p.trend), [200, 199, 197]);
});

test("weigh-ins are ordered by time, so a backdated one becomes the start", () => {
  const points = log([10, 190], [0, 200]);
  assert.equal(points[0].pounds, 200);
  assert.equal(totalLoss(points), 10);
});

test("total loss is 0 after one weigh-in and negative after a gain", () => {
  assert.equal(totalLoss(log([0, 180])), 0);
  assert.equal(totalLoss(log([0, 180], [20, 183])), -3);
  assert.equal(totalLoss([]), null);
});

test("weekly change is blank until there is a week of history, or after a long gap", () => {
  assert.equal(weeklyChange(log([0, 200], [6, 199])), null);
  assert.equal(weeklyChange(log([0, 200], [7, 198])), -2);
  assert.equal(weeklyChange(log([0, 200], [60, 190])), null);
});
