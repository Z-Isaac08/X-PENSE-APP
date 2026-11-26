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

/** Period that contains `date` (alias that reads better at call sites). */
export const getPeriodForDate = (startDay: number, date: Date | string): PeriodType =>
  getCurrentPeriod(startDay, new Date(date));

/**
 * Period `offset` steps away from the one containing `referenceDate`
 * (0 = current, -1 = previous, -2 = the one before…). Safe on the 29th-31st.
 */
export const getPeriodAt = (
  startDay: number,
  offset: number,
  referenceDate: Date = new Date()
): PeriodType => {
  let period = getCurrentPeriod(startDay, referenceDate);
  for (let i = 0; i > offset; i--) {
    const dayBefore = new Date(period.start);
    dayBefore.setDate(dayBefore.getDate() - 1);
    period = getCurrentPeriod(startDay, dayBefore);
  }
  for (let i = 0; i < offset; i++) {
    const dayAfter = new Date(period.end);
    dayAfter.setHours(0, 0, 0, 0);
    dayAfter.setDate(dayAfter.getDate() + 1);
    period = getCurrentPeriod(startDay, dayAfter);
  }
  return period;
};

export const getPreviousPeriod = (startDay: number, referenceDate: Date = new Date()) =>
  getPeriodAt(startDay, -1, referenceDate);

/** Stable identifier, e.g. "2026-09-05". */
export const getPeriodKey = (period: PeriodType) => {
  const s = period.start;
  return `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}`;
};

/**
 * Human label. A period starting on the 1st reads as its month ("Septembre 2026"),
 * otherwise as a range ("5 sept. – 4 oct. 2026").
 */
export const formatPeriodLabel = (period: PeriodType, locale = 'fr-FR') => {
  if (period.start.getDate() === 1) {
    const label = period.start.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  const sameYear = period.start.getFullYear() === period.end.getFullYear();
  const start = period.start.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const end = period.end.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${start} – ${end}`;
};

/** 1-based day index of `date` inside `period` (1 = first day). */
export const getDayIndexInPeriod = (date: Date, period: PeriodType) =>
  calendarDaysBetween(period.start, date) + 1;

/** Keep only items dated inside `period`. */
export const filterByPeriod = <T extends { date: string }>(items: T[], period: PeriodType) =>
  items.filter(item => isDateInPeriod(new Date(item.date), period));

/** Compact label for chart axes: "sept. 26" (start on the 1st) or "5 sept." */
export const formatPeriodShortLabel = (period: PeriodType, locale = 'fr-FR') =>
  period.start.getDate() === 1
    ? period.start.toLocaleDateString(locale, { month: 'short', year: '2-digit' })
    : period.start.toLocaleDateString(locale, { day: 'numeric', month: 'short' });

/**
 * Vrai si la transaction a été saisie après la fin de la période à laquelle elle appartient
 * (§3.2ter). Les transactions sans date de saisie (anciennes) ne sont jamais signalées.
 */
export const isAddedToPastPeriod = (
  startDay: number,
  item: { date: string; createdAt?: string }
) => {
  if (!item.createdAt) return false;
  const period = getPeriodForDate(startDay, item.date);
  return new Date(item.createdAt) > period.end;
};

/**
 * Une transaction fait partie du grand livre si elle est datée du jour de démarrage ou après
 * (comparaison au jour près : une dépense saisie le jour de l'onboarding compte toujours).
 */
export const isInLedger = (date: string | Date, ledgerStartDate?: string) => {
  if (!ledgerStartDate) return true;
  const start = new Date(ledgerStartDate);
  start.setHours(0, 0, 0, 0);
  return new Date(date) >= start;
};

/** Date du jour au format AAAA-MM-JJ, en heure locale (toISOString() donnerait la date UTC). */
export const todayInputValue = (now: Date = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/**
 * Convertit la valeur d'un <input type="date"> en ISO, en heure locale.
 * Aujourd'hui -> maintenant (l'ordre des saisies du jour est conservé) ; autre jour -> midi local,
 * pour qu'aucun fuseau ne fasse basculer la transaction sur la veille ou le lendemain.
 */
export const dateInputToIso = (value: string, now: Date = new Date()) => {
  if (value === todayInputValue(now)) return now.toISOString();
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toISOString();
};
