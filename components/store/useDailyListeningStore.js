import { create } from "zustand";
import * as SQLite from "expo-sqlite";
import {
  DAILY_HISTORY_PAGE_SIZE,
  getDateKey,
  getDateKeysForWeek,
  getGoalStreakStats,
} from "../dailyListeningUtils";

const DATABASE_NAME = "daily-listening.db";
const DAILY_GOAL_TABLE = "daily_listening_goals";
const PLAYED_VERSE_TABLE = "daily_listening_verses";

let databasePromise;
let databaseQueue = Promise.resolve();

const getDatabase = () => {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME)
      .then(async (database) => {
        await database.execAsync(`
          CREATE TABLE IF NOT EXISTS ${DAILY_GOAL_TABLE} (
            day TEXT PRIMARY KEY NOT NULL,
            verse_count INTEGER NOT NULL DEFAULT 0,
            goal_target INTEGER NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            completed_at TEXT,
            updated_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS ${PLAYED_VERSE_TABLE} (
            day TEXT NOT NULL,
            verse_id TEXT NOT NULL,
            PRIMARY KEY (day, verse_id)
          );
          CREATE INDEX IF NOT EXISTS daily_listening_completed_day_idx
            ON ${DAILY_GOAL_TABLE} (completed, day);
        `);
        return database;
      })
      .catch((error) => {
        databasePromise = null;
        throw error;
      });
  }
  return databasePromise;
};

const runDatabaseTask = (task) => {
  const result = databaseQueue.then(async () => task(await getDatabase()));
  databaseQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
};

const toDayRecord = (row) => ({
  day: row.day,
  verseCount: Number(row.verse_count) || 0,
  goalTarget: Number(row.goal_target) || 1,
  completed: row.completed === 1,
  completedAt: row.completed_at || null,
});

const readSummary = async (database) => {
  const totals = await database.getFirstAsync(
    `SELECT
       COALESCE(SUM(verse_count), 0) AS total_verses,
       COALESCE(SUM(completed), 0) AS completed_goals
     FROM ${DAILY_GOAL_TABLE}`,
  );
  const completedDays = await database.getAllAsync(
    `SELECT day FROM ${DAILY_GOAL_TABLE}
     WHERE completed = 1 ORDER BY day ASC`,
  );
  const streaks = getGoalStreakStats(completedDays.map((row) => row.day));
  return {
    totalVerses: Number(totals?.total_verses) || 0,
    completedGoals: Number(totals?.completed_goals) || 0,
    ...streaks,
  };
};

const readDashboard = async (database, goalTarget) => {
  const today = getDateKey();
  const weekDays = getDateKeysForWeek();
  const weekRows = await database.getAllAsync(
    `SELECT day, verse_count, goal_target, completed, completed_at
     FROM ${DAILY_GOAL_TABLE}
     WHERE day >= ? AND day <= ? ORDER BY day ASC`,
    weekDays[0],
    weekDays[weekDays.length - 1],
  );
  const weekRecords = weekRows.map(toDayRecord);
  const todayRecord = weekRecords.find((row) => row.day === today);
  const stats = await readSummary(database);
  return {
    todayCount: todayRecord?.verseCount || 0,
    todayCompleted: todayRecord?.completed || false,
    todayGoalTarget: todayRecord?.goalTarget || goalTarget,
    weekRecords,
    stats,
  };
};

const readHistoryPage = async (database, offset) => {
  const rows = await database.getAllAsync(
    `SELECT day, verse_count, goal_target, completed, completed_at
     FROM ${DAILY_GOAL_TABLE}
     ORDER BY day DESC LIMIT ? OFFSET ?`,
    DAILY_HISTORY_PAGE_SIZE,
    offset,
  );
  return rows.map(toDayRecord);
};

const useDailyListeningStore = create((set, get) => ({
  todayCount: 0,
  todayCompleted: false,
  todayGoalTarget: 10,
  weekRecords: [],
  history: [],
  historyOffset: 0,
  hasMoreHistory: true,
  stats: {
    totalVerses: 0,
    completedGoals: 0,
    currentStreak: 0,
    longestStreak: 0,
  },
  initialized: false,
  isLoading: false,
  error: null,

  initialize: async (goalTarget = get().todayGoalTarget) => {
    set({ isLoading: true, error: null });
    try {
      const snapshot = await runDatabaseTask(async (database) => {
        await database.runAsync(
          `DELETE FROM ${PLAYED_VERSE_TABLE} WHERE day <> ?`,
          getDateKey(),
        );
        const dashboard = await readDashboard(database, goalTarget);
        const history = await readHistoryPage(database, 0);
        return { ...dashboard, history };
      });
      set({
        ...snapshot,
        initialized: true,
        historyOffset: snapshot.history.length,
        hasMoreHistory: snapshot.history.length === DAILY_HISTORY_PAGE_SIZE,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      console.error("Failed to load daily listening history:", error);
      set({ isLoading: false, error });
      throw error;
    }
  },

  refresh: async (goalTarget = get().todayGoalTarget) => {
    try {
      const snapshot = await runDatabaseTask((database) =>
        readDashboard(database, goalTarget),
      );
      set({ ...snapshot, initialized: true, error: null });
    } catch (error) {
      console.error("Failed to refresh daily listening progress:", error);
      set({ error });
      throw error;
    }
  },

  loadMoreHistory: async () => {
    const state = get();
    if (state.isLoading || !state.hasMoreHistory) return;
    set({ isLoading: true, error: null });
    try {
      const nextPage = await runDatabaseTask((database) =>
        readHistoryPage(database, state.historyOffset),
      );
      set((current) => ({
        history: [...current.history, ...nextPage],
        historyOffset: current.historyOffset + nextPage.length,
        hasMoreHistory: nextPage.length === DAILY_HISTORY_PAGE_SIZE,
        isLoading: false,
        error: null,
      }));
    } catch (error) {
      console.error("Failed to load more daily listening history:", error);
      set({ isLoading: false, error });
      throw error;
    }
  },
}));

export const recordDailyListeningVerse = async (
  surah,
  ayah,
  goalTarget,
) => {
  const day = getDateKey();
  const verseId = `${Number(surah)}:${Number(ayah)}`;
  if (!/^\d{1,3}:\d{1,3}$/.test(verseId)) return;
  const target = Math.max(1, Number(goalTarget) || 1);

  let result;
  try {
    result = await runDatabaseTask(async (database) => {
      let updatedRecord;
      let inserted = false;
      let changedCompletion = false;
      await database.withTransactionAsync(async () => {
        await database.runAsync(
          `INSERT OR IGNORE INTO ${DAILY_GOAL_TABLE}
            (day, verse_count, goal_target, completed, completed_at, updated_at)
           VALUES (?, 0, ?, 0, NULL, CURRENT_TIMESTAMP)`,
          day,
          target,
        );
        await database.runAsync(
          `DELETE FROM ${PLAYED_VERSE_TABLE} WHERE day <> ?`,
          day,
        );
        const before = await database.getFirstAsync(
          `SELECT completed FROM ${DAILY_GOAL_TABLE} WHERE day = ?`,
          day,
        );
        await database.runAsync(
          `UPDATE ${DAILY_GOAL_TABLE} SET goal_target = ?,
             completed = CASE WHEN verse_count >= ? THEN 1 ELSE 0 END,
             completed_at = CASE
               WHEN verse_count >= ? THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
               ELSE NULL
             END,
             updated_at = CURRENT_TIMESTAMP
           WHERE day = ?`,
          target,
          target,
          target,
          day,
        );
        const insertResult = await database.runAsync(
          `INSERT OR IGNORE INTO ${PLAYED_VERSE_TABLE} (day, verse_id)
           VALUES (?, ?)`,
          day,
          verseId,
        );
        inserted = insertResult.changes > 0;
        if (inserted) {
          await database.runAsync(
            `UPDATE ${DAILY_GOAL_TABLE}
             SET verse_count = verse_count + 1,
                 completed = CASE WHEN verse_count + 1 >= goal_target THEN 1 ELSE 0 END,
                 completed_at = CASE
                   WHEN completed = 0 AND verse_count + 1 >= goal_target
                     THEN CURRENT_TIMESTAMP
                   ELSE completed_at
                 END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE day = ?`,
            day,
          );
        }

        const row = await database.getFirstAsync(
          `SELECT day, verse_count, goal_target, completed, completed_at
           FROM ${DAILY_GOAL_TABLE} WHERE day = ?`,
          day,
        );
        updatedRecord = toDayRecord(row);
        changedCompletion = (before?.completed === 1) !== updatedRecord.completed;
      });

      const stats =
        inserted && changedCompletion ? await readSummary(database) : null;
      return { inserted, record: updatedRecord, stats };
    });
  } catch (error) {
    useDailyListeningStore.setState({ error });
    throw error;
  }

  if (!result.inserted) return;
  const state = useDailyListeningStore.getState();
  if (!state.initialized) {
    await state.refresh(target);
    return;
  }

  useDailyListeningStore.setState((current) => {
    const existing = current.weekRecords.some((row) => row.day === day);
    const weekRecords = existing
      ? current.weekRecords.map((row) =>
          row.day === day ? result.record : row,
        )
      : [...current.weekRecords, result.record].sort((a, b) =>
          a.day.localeCompare(b.day),
        );
    const historyRecordExists = current.history.some((row) => row.day === day);
    const history = historyRecordExists
      ? current.history.map((row) =>
          row.day === day ? result.record : row,
        )
      : [result.record, ...current.history];
    return {
      todayCount: result.record.verseCount,
      todayCompleted: result.record.completed,
      todayGoalTarget: result.record.goalTarget,
      weekRecords,
      history,
      historyOffset: historyRecordExists
        ? current.historyOffset
        : current.historyOffset + 1,
      stats: result.stats || {
        ...current.stats,
        totalVerses: current.stats.totalVerses + 1,
      },
    };
  });
};

export const updateDailyListeningGoal = async (goalTarget) => {
  const target = Math.max(1, Number(goalTarget) || 1);
  const day = getDateKey();
  let result;
  try {
    result = await runDatabaseTask(async (database) => {
      const before = await database.getFirstAsync(
        `SELECT completed FROM ${DAILY_GOAL_TABLE} WHERE day = ?`,
        day,
      );
      if (!before) return null;

      await database.runAsync(
        `UPDATE ${DAILY_GOAL_TABLE}
         SET goal_target = ?, completed = CASE WHEN verse_count >= ? THEN 1 ELSE 0 END,
             completed_at = CASE
               WHEN verse_count >= ? THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
               ELSE NULL
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE day = ?`,
        target,
        target,
        target,
        day,
      );
      const row = await database.getFirstAsync(
        `SELECT day, verse_count, goal_target, completed, completed_at
         FROM ${DAILY_GOAL_TABLE} WHERE day = ?`,
        day,
      );
      const record = toDayRecord(row);
      const changedCompletion = (before.completed === 1) !== record.completed;
      return {
        record,
        stats: changedCompletion ? await readSummary(database) : null,
      };
    });
  } catch (error) {
    useDailyListeningStore.setState({ error });
    throw error;
  }

  if (!result) return;
  useDailyListeningStore.setState((state) => ({
    todayCount: result.record.verseCount,
    todayCompleted: result.record.completed,
    todayGoalTarget: target,
    weekRecords: state.weekRecords.map((row) =>
      row.day === day ? result.record : row,
    ),
    history: state.history.map((row) =>
      row.day === day ? result.record : row,
    ),
    stats: result.stats || state.stats,
  }));
};

export { getDateKey };
export default useDailyListeningStore;
