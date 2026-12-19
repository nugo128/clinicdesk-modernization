import { addDays, hhmm, initials, isDate, longDate, minutesOfDay, SLOT_TIMES } from './time';

describe('time helpers (no browser time zone involved)', () => {
  it('formats wall-clock strings without converting them', () => {
    expect(hhmm('2031-03-10T09:45')).toBe('09:45');
    expect(minutesOfDay('2031-03-10T09:45')).toBe(585);
  });

  it('moves across month and year ends', () => {
    expect(addDays('2031-12-31', 1)).toBe('2032-01-01');
    expect(addDays('2031-03-01', -1)).toBe('2031-02-28');
  });

  it('writes a long date for the calendar day itself', () => {
    expect(longDate('2031-03-10')).toBe('Monday, March 10, 2031');
  });

  it('validates yyyy-MM-dd', () => {
    expect(isDate('2031-03-10')).toBe(true);
    expect(isDate('not-a-date')).toBe(false);
    expect(isDate(null)).toBe(false);
  });

  it('builds doctor initials and the bookable slots', () => {
    expect(initials('Dr. Amara Reyes')).toBe('AR');
    expect(SLOT_TIMES[0]).toBe('08:00');
    expect(SLOT_TIMES.at(-1)).toBe('17:45');
  });
});
