export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  lastActivityDate: string | null;
  activeToday: boolean;
  sortedDates: string[];
}

/**
 * Formats an ISO timestamp into a YYYY-MM-DD calendar day string in the given IANA timezone.
 * Falls back to local server timezone if the timezone string is invalid or omitted.
 */
export function toLocalDateKey(isoOrDate: string | Date, timeZone?: string): string | null {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return null;

  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(date); // YYYY-MM-DD
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const ms = new Date(`${dateKey}T12:00:00Z`).getTime() + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Pure, deterministic streak calculator strictly driven by qualifying learning activities.
 * - Multiple qualifying activities on the same calendar day count as 1 streak day.
 * - Consecutive calendar days increment the streak.
 * - Skipping a full calendar day resets currentStreak to 0 (or 1 on the next qualifying activity).
 * - longestStreak never decreases.
 * - Login/logout/page views must never be included in activityTimestamps.
 */
export function calculateStreak(
  activityTimestamps: Array<string | undefined | null>,
  options?: { now?: Date; timeZone?: string; previousLongestStreak?: number }
): StreakResult {
  const timeZone = options?.timeZone;
  const todayKey = toLocalDateKey(options?.now ?? new Date(), timeZone)!;
  const yesterdayKey = addDaysToDateKey(todayKey, -1);

  const uniqueDates = new Set<string>();
  for (const ts of activityTimestamps) {
    if (!ts) continue;
    const key = toLocalDateKey(ts, timeZone);
    if (key) uniqueDates.add(key);
  }

  const sortedDates = Array.from(uniqueDates).sort();
  let computedLongest = 0;
  let running = 0;
  let prevKey: string | null = null;

  for (const key of sortedDates) {
    if (prevKey && addDaysToDateKey(prevKey, 1) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > computedLongest) computedLongest = running;
    prevKey = key;
  }

  const longestStreak = Math.max(computedLongest, options?.previousLongestStreak ?? 0);
  const activeToday = uniqueDates.has(todayKey);

  let currentStreak = 0;
  if (activeToday || uniqueDates.has(yesterdayKey)) {
    let cursor = activeToday ? todayKey : yesterdayKey;
    while (uniqueDates.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToDateKey(cursor, -1);
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: sortedDates.length,
    lastActivityDate: sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null,
    activeToday,
    sortedDates,
  };
}
