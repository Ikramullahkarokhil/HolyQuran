export const DAILY_HISTORY_PAGE_SIZE = 30;

export const getDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

export const getDateKeysForWeek = (date = new Date()) => {
  const keys = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(date);
    day.setDate(day.getDate() - offset);
    keys.push(getDateKey(day));
  }
  return keys;
};

export const isGoalComplete = (verseCount, goalTarget) =>
  Number(verseCount) >= Math.max(1, Number(goalTarget) || 1);

export const getGoalStreakStats = (dayKeys, today = new Date()) => {
  const sortedDays = [...new Set(dayKeys)]
    .map((key) => Date.parse(`${key}T00:00:00Z`))
    .filter(Number.isFinite)
    .sort((left, right) => left - right);

  let longestStreak = 0;
  let streak = 0;
  let previousDay = null;
  for (const day of sortedDays) {
    const nextStreak =
      previousDay != null && day - previousDay === 24 * 60 * 60 * 1000
        ? streak + 1
        : 1;
    streak = nextStreak;
    longestStreak = Math.max(longestStreak, streak);
    previousDay = day;
  }

  const todayKey = getDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const latestDay = sortedDays.at(-1);
  const latestKey =
    latestDay == null
      ? null
      : new Date(latestDay).toISOString().slice(0, 10);
  const currentStreak =
    latestKey === todayKey || latestKey === getDateKey(yesterday)
      ? streak
      : 0;

  return { currentStreak, longestStreak };
};
