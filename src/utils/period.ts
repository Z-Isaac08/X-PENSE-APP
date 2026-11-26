/**
 * Central period utility for budget calculations
 * Handles custom budget period (start day can be 1-28, not just month start)
 */

export interface PeriodType {
  start: Date;
  end: Date;
  daysTotal: number;
  daysElapsed: number; // includes today
  daysRemaining: number; // includes today
  startDay: number;
}

const calendarDaysBetween = (from: Date, to: Date) =>
  Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
      (1000 * 60 * 60 * 24)
  );

/**
 * Calculate the current budget period based on custom start day
 * @param startDay - Day of month when budget period starts (1-28)
 * @param referenceDate - Reference date (default: today)
 * @returns Period object with start, end, and day counts
 *
 * Example: If startDay=5 and today is 2026-09-12:
 * - Period started on 2026-09-05
 * - Period ends on 2026-10-04
 * - 8 days elapsed (day 8/30), 23 days remaining (today included)
 */
export const getCurrentPeriod = (
  startDay: number,
  referenceDate: Date = new Date()
): PeriodType => {
  // Normalize startDay to 1-28 range
  const normalizedStartDay = Math.max(1, Math.min(28, startDay));

  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const currentDay = today.getDate();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  let periodStart: Date;
  let periodEnd: Date;

  // Determine if period has started this month
  if (currentDay >= normalizedStartDay) {
    // Period started this month
    periodStart = new Date(currentYear, currentMonth, normalizedStartDay);
    periodEnd = new Date(currentYear, currentMonth + 1, normalizedStartDay - 1);
  } else {
    // Period started last month
    periodStart = new Date(currentYear, currentMonth - 1, normalizedStartDay);
    periodEnd = new Date(currentYear, currentMonth, normalizedStartDay - 1);
  }

  // Ensure end is at end of day
  periodEnd.setHours(23, 59, 59, 999);

  // Calculate days (calendar-day difference, immune to DST hour shifts)
  const daysTotal = calendarDaysBetween(periodStart, periodEnd) + 1;

  // Today counts as an elapsed day ("Jour 8/30")...
  const daysElapsed = calendarDaysBetween(periodStart, today) + 1;

  // ...and as a remaining day: today's spending still has to come out of the allowance.
  const daysRemaining = daysTotal - daysElapsed + 1;

  return {
    start: periodStart,
    end: periodEnd,
    daysTotal,
    daysElapsed,
    daysRemaining,
    startDay: normalizedStartDay,
  };
};

/**
 * Check if a given date falls within a specific period
 */
export const isDateInPeriod = (date: Date, period: PeriodType): boolean => {
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  const periodStart = new Date(period.start);
  periodStart.setHours(0, 0, 0, 0);
  const periodEnd = new Date(period.end);
  periodEnd.setHours(0, 0, 0, 0);

  return checkDate >= periodStart && checkDate <= periodEnd;
};

/**
 * Get all periods from a start date to today
 * Useful for reports, historical data
 */
export const getPeriodsBetween = (
  startDay: number,
  fromDate: Date,
  toDate: Date = new Date()
): PeriodType[] => {
  const periods: PeriodType[] = [];
  let current = new Date(fromDate);

  while (current <= toDate) {
    const period = getCurrentPeriod(startDay, current);

    if (!periods.some(p => p.start.getTime() === period.start.getTime())) {
      periods.push(period);
    }

    // Move to next period
    current = new Date(period.end.getTime() + 1000);
  }

  return periods;
};
