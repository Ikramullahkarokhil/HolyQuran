import assert from "node:assert/strict";
import {
  getDateKey,
  getDateKeysForWeek,
  getGoalStreakStats,
  isGoalComplete,
} from "../components/dailyListeningUtils.js";

assert.equal(isGoalComplete(9, 10), false);
assert.equal(isGoalComplete(10, 10), true);
assert.equal(isGoalComplete(2, 1), true);

const today = new Date(2027, 0, 2, 12);
const week = getDateKeysForWeek(today);
assert.equal(week.length, 7);
assert.equal(new Set(week).size, 7);
assert.equal(week.at(-1), getDateKey(today));
assert.equal(week[0], getDateKey(new Date(2026, 11, 27, 12)));

assert.deepEqual(
  getGoalStreakStats(
    ["2025-03-01", "2025-03-02", "2025-03-02", "2025-03-05"],
    new Date(2025, 2, 6, 12),
  ),
  { currentStreak: 1, longestStreak: 2 },
);
assert.deepEqual(
  getGoalStreakStats(["2025-03-01", "2025-03-03"], new Date(2025, 2, 5, 12)),
  { currentStreak: 0, longestStreak: 1 },
);

console.log("Daily listening logic tests passed");
