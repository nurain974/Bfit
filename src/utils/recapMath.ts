import type { DailyLogEntry } from '../services/dailyLogs';

export interface RecapSnapshot {
  month: string;
  daysLogged: number;
  longestStreak: number;
  trainingDays: number;
  trainingMinutes: number;
  avgSleep: number | null;
  weightStart: number | null;
  weightEnd: number | null;
  weightChange: number | null;
  avgCalories: number | null;
  mealPlanAdherencePct: number | null;
  studyHours: number;
  jobHours: number;
  foodSpendInr: number;
  wins: string[];
  topFixes: string[];
  insights: string[];
  focusPoints: string[];
  sparringRounds?: number;
  injuriesCount?: number;
  fightSummary?: string;
  contentPosts?: number;
}

// Third-last day = last day of the month minus 2.
// Examples: 29 Dec (31-day), 28 Nov (30-day), 26 Feb (28-day), 27 Feb (leap year).
export function getThirdLastDayOfMonth(year: number, month1Based: number): number {
  const lastDay = new Date(year, month1Based, 0).getDate();
  return lastDay - 2;
}

// True from the third-last day through the final day of the month.
export function isRecapBannerWindow(date = new Date()): boolean {
  const year = date.getFullYear();
  const month1Based = date.getMonth() + 1;
  const triggerDay = getThirdLastDayOfMonth(year, month1Based);
  return date.getDate() >= triggerDay;
}

function longestStreakInMonth(datesSorted: string[]): number {
  if (datesSorted.length === 0) return 0;
  let maxStreak = 1;
  let current = 1;
  for (let i = 1; i < datesSorted.length; i += 1) {
    const prev = new Date(`${datesSorted[i - 1]}T00:00:00`).getTime();
    const curr = new Date(`${datesSorted[i]}T00:00:00`).getTime();
    const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
    if (diffDays === 1) {
      current += 1;
      maxStreak = Math.max(maxStreak, current);
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return maxStreak;
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const total = nums.reduce((a, b) => a + b, 0);
  return Math.round((total / nums.length) * 10) / 10;
}

export function buildMonthlyRecapSnapshot(
  month: string,
  allLogs: DailyLogEntry[],
  extras?: {
    sparringRounds?: number;
    injuriesCount?: number;
    fightSummary?: string;
    contentPosts?: number;
  },
): RecapSnapshot {
  const logs = allLogs
    .filter((entry) => entry.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));

  const trainingDays = logs.filter((l) => l.trained === 'yes').length;
  const trainingMinutes = logs.reduce((s, l) => s + (l.training_minutes ?? 0), 0);
  const sleepValues = logs.map((l) => l.sleep_hours).filter((v): v is number => v !== null);
  const weightValues = logs.map((l) => l.weight_kg).filter((v): v is number => v !== null);
  const calorieValues = logs.map((l) => l.calories_eaten).filter((v): v is number => v !== null);
  const planValues = logs.map((l) => l.followed_plan).filter((v): v is boolean => v !== null);

  const weightStart = weightValues[0] ?? null;
  const weightEnd = weightValues.length > 0 ? weightValues[weightValues.length - 1] : null;
  const weightChange =
    weightStart !== null && weightEnd !== null
      ? Math.round((weightEnd - weightStart) * 10) / 10
      : null;

  const avgSleep = avg(sleepValues);
  const sleepTrained = avg(
    logs
      .filter((l) => l.trained === 'yes' && l.sleep_hours !== null)
      .map((l) => l.sleep_hours as number),
  );
  const sleepMissed = avg(
    logs
      .filter((l) => l.trained === 'missed' && l.sleep_hours !== null)
      .map((l) => l.sleep_hours as number),
  );

  const mealPlanAdherencePct =
    planValues.length > 0
      ? Math.round((planValues.filter(Boolean).length / planValues.length) * 100)
      : null;

  const insights: string[] = [];
  if (sleepMissed !== null && sleepTrained !== null) {
    insights.push(
      `Sleep averaged ${sleepTrained} h on training days vs ${sleepMissed} h on missed days.`,
    );
  } else if (avgSleep !== null && avgSleep < 7) {
    insights.push(`Sleep averaged ${avgSleep} h — aiming for 7+ hours can boost recovery.`);
  }
  if (mealPlanAdherencePct !== null) {
    insights.push(`You followed your meal plan on ${mealPlanAdherencePct}% of logged days.`);
  }
  if (trainingDays > 0) {
    insights.push(
      `You averaged ${Math.round(trainingMinutes / trainingDays)} training minutes per active day.`,
    );
  }

  const focusPoints: string[] = [];
  if (logs.length < 15) focusPoints.push('Log at least 5 days every week to build consistency.');
  if (avgSleep !== null && avgSleep < 7) focusPoints.push('Protect a consistent 7–8 hour sleep window.');
  if (mealPlanAdherencePct !== null && mealPlanAdherencePct < 75) {
    focusPoints.push('Prep simple protein-rich meals ahead of busy days.');
  }
  if (focusPoints.length < 2) {
    focusPoints.push('Keep progressing one rep or 2.5 kg at a time on your main lifts.');
  }

  const fixCounts = new Map<string, number>();
  for (const l of logs) {
    const key = l.fix_tomorrow.trim();
    if (!key) continue;
    fixCounts.set(key, (fixCounts.get(key) ?? 0) + 1);
  }
  const topFixes = [...fixCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([text]) => text);

  return {
    month,
    daysLogged: logs.length,
    longestStreak: longestStreakInMonth(logs.map((l) => l.date)),
    trainingDays,
    trainingMinutes,
    avgSleep,
    weightStart,
    weightEnd,
    weightChange,
    avgCalories: avg(calorieValues),
    mealPlanAdherencePct,
    studyHours: Math.round(logs.reduce((s, l) => s + (l.study_hours ?? 0), 0) * 10) / 10,
    jobHours: Math.round(logs.reduce((s, l) => s + (l.job_hours ?? 0), 0) * 10) / 10,
    foodSpendInr: Math.round(logs.reduce((s, l) => s + (l.food_spend ?? 0), 0)),
    wins: logs.map((l) => l.win.trim()).filter(Boolean).slice(-6),
    topFixes,
    insights,
    focusPoints: focusPoints.slice(0, 3),
    ...extras,
  };
}
