import { describe, expect, it } from 'vitest';
import {
  filterByPeriod,
  formatPeriodLabel,
  getCurrentPeriod,
  getDayIndexInPeriod,
  getPeriodAt,
  getPeriodKey,
  getPreviousPeriod,
  dateInputToIso,
  isAddedToPastPeriod,
  isInLedger,
  todayInputValue,
  isDateInPeriod,
} from './period';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe('getCurrentPeriod', () => {
  it('starts this month when today >= startDay', () => {
    const p = getCurrentPeriod(5, d(2026, 9, 12));
    expect(p.start).toEqual(d(2026, 9, 5));
    expect(p.end.getDate()).toBe(4);
    expect(p.end.getMonth()).toBe(9); // October
    expect(p.daysTotal).toBe(30);
    expect(p.daysElapsed).toBe(8);
    expect(p.daysRemaining).toBe(23);
  });

  it('starts last month when today < startDay', () => {
    const p = getCurrentPeriod(25, d(2026, 3, 3));
    expect(p.start).toEqual(d(2026, 2, 25));
    expect(p.end.getDate()).toBe(24);
    expect(p.end.getMonth()).toBe(2); // March
  });

  it('handles January rollover', () => {
    const p = getCurrentPeriod(10, d(2026, 1, 4));
    expect(p.start).toEqual(d(2025, 12, 10));
  });

  it('startDay 1 covers the calendar month', () => {
    const p = getCurrentPeriod(1, d(2026, 2, 15));
    expect(p.start).toEqual(d(2026, 2, 1));
    expect(p.end.getDate()).toBe(28);
    expect(p.daysTotal).toBe(28);
  });

  it('counts today as a remaining day (first and last day)', () => {
    const first = getCurrentPeriod(5, d(2026, 9, 5));
    expect(first.daysElapsed).toBe(1);
    expect(first.daysRemaining).toBe(first.daysTotal);

    const last = getCurrentPeriod(5, d(2026, 10, 4));
    expect(last.daysElapsed).toBe(last.daysTotal);
    expect(last.daysRemaining).toBe(1);
  });

  it('elapsed + remaining = total + 1 on every day, across DST changes', () => {
    // March and October contain European DST switches
    for (const month of [3, 10]) {
      for (let day = 1; day <= 31; day++) {
        const ref = d(2026, month, day);
        if (ref.getMonth() !== month - 1) continue;
        const p = getCurrentPeriod(1, ref);
        expect(p.daysElapsed).toBe(day);
        expect(p.daysElapsed + p.daysRemaining).toBe(p.daysTotal + 1);
      }
    }
  });

  it('clamps startDay to 1-28', () => {
    expect(getCurrentPeriod(31, d(2026, 5, 30)).startDay).toBe(28);
    expect(getCurrentPeriod(0, d(2026, 5, 30)).startDay).toBe(1);
  });
});

describe('isDateInPeriod', () => {
  const p = getCurrentPeriod(5, d(2026, 9, 12));
  it('includes boundaries', () => {
    expect(isDateInPeriod(d(2026, 9, 5), p)).toBe(true);
    expect(isDateInPeriod(new Date(2026, 9, 4, 22, 0), p)).toBe(true);
  });
  it('excludes outside dates', () => {
    expect(isDateInPeriod(d(2026, 9, 4), p)).toBe(false);
    expect(isDateInPeriod(d(2026, 10, 5), p)).toBe(false);
  });
});

describe('period navigation helpers', () => {
  it('previous period is correct on the 31st', () => {
    const prev = getPreviousPeriod(1, d(2026, 3, 31));
    expect(prev.start).toEqual(d(2026, 2, 1));
    expect(prev.end.getDate()).toBe(28);
  });

  it('getPeriodAt walks back and forth across years', () => {
    const back = getPeriodAt(5, -3, d(2026, 2, 10));
    expect(back.start).toEqual(d(2025, 11, 5));
    const fwd = getPeriodAt(5, 2, d(2025, 12, 10));
    expect(fwd.start).toEqual(d(2026, 2, 5));
  });

  it('keys and labels', () => {
    const p = getCurrentPeriod(5, d(2026, 9, 12));
    expect(getPeriodKey(p)).toBe('2026-09-05');
    expect(formatPeriodLabel(getCurrentPeriod(1, d(2026, 9, 12)))).toBe('Septembre 2026');
    expect(formatPeriodLabel(p)).toContain('5');
  });

  it('day index and filtering', () => {
    const p = getCurrentPeriod(5, d(2026, 9, 12));
    expect(getDayIndexInPeriod(d(2026, 9, 5), p)).toBe(1);
    expect(getDayIndexInPeriod(new Date(2026, 9, 4, 23), p)).toBe(30);
    const items = [{ date: d(2026, 9, 4).toISOString() }, { date: d(2026, 9, 6).toISOString() }];
    expect(filterByPeriod(items, p)).toHaveLength(1);
  });
});

describe('isAddedToPastPeriod (§3.2ter)', () => {
  it('flags a transaction entered after its period ended', () => {
    // Period 5 Sept - 4 Oct; income dated 2 Oct (previous period when entered on 6 Oct)
    expect(
      isAddedToPastPeriod(5, { date: d(2026, 10, 2).toISOString(), createdAt: d(2026, 10, 6).toISOString() })
    ).toBe(true);
  });
  it('does not flag a transaction entered during its period, or legacy data', () => {
    expect(
      isAddedToPastPeriod(5, { date: d(2026, 10, 2).toISOString(), createdAt: d(2026, 10, 3).toISOString() })
    ).toBe(false);
    expect(isAddedToPastPeriod(5, { date: d(2026, 1, 2).toISOString() })).toBe(false);
  });
});

describe('local dates and ledger start', () => {
  it('today input value is the local date', () => {
    expect(todayInputValue(new Date(2026, 9, 2, 0, 30))).toBe('2026-10-02');
  });
  it('a past date becomes local noon, today becomes now', () => {
    const now = new Date(2026, 9, 2, 18, 45);
    expect(new Date(dateInputToIso('2026-09-28', now))).toEqual(new Date(2026, 8, 28, 12));
    expect(dateInputToIso('2026-10-02', now)).toBe(now.toISOString());
  });
  it('the ledger start is compared by day', () => {
    const start = new Date(2026, 9, 2, 14, 0).toISOString();
    expect(isInLedger(new Date(2026, 9, 2, 1, 0).toISOString(), start)).toBe(true);
    expect(isInLedger(new Date(2026, 9, 1, 23, 0).toISOString(), start)).toBe(false);
    expect(isInLedger(new Date(2020, 0, 1).toISOString(), undefined)).toBe(true);
  });
});

describe('daylight saving time (Brest, Paris…)', () => {
  const inParis = process.env.TEST_TZ === 'Europe/Paris';

  it.runIf(inParis)('the suite really runs with DST (setup check)', () => {
    // 25 Oct 2026: clocks go back one hour in France
    expect(new Date(2026, 9, 24, 12).getTimezoneOffset()).toBe(-120);
    expect(new Date(2026, 9, 26, 12).getTimezoneOffset()).toBe(-60);
  });

  it('a period spanning the October change has the right day counts', () => {
    // Period 5 Oct - 4 Nov 2026 contains the 25 Oct change (25-hour day)
    const before = getCurrentPeriod(5, d(2026, 10, 24));
    const after = getCurrentPeriod(5, d(2026, 10, 26));
    expect(before.daysTotal).toBe(31);
    expect(before.daysElapsed).toBe(20);
    expect(after.daysElapsed).toBe(22);
    expect(after.daysRemaining).toBe(10);
  });

  it('a period spanning the March change has the right day counts', () => {
    // 29 Mar 2026: clocks go forward (23-hour day)
    const p = getCurrentPeriod(25, d(2026, 3, 30));
    expect(p.start).toEqual(d(2026, 3, 25));
    expect(p.daysElapsed).toBe(6);
    expect(p.daysTotal).toBe(31);
  });

  it('an expense at 00:30 on the night of the change stays on its day', () => {
    const p = getCurrentPeriod(1, d(2026, 10, 12));
    expect(getDayIndexInPeriod(new Date(2026, 9, 25, 0, 30), p)).toBe(25);
    expect(getDayIndexInPeriod(new Date(2026, 9, 25, 23, 30), p)).toBe(25);
  });
});
