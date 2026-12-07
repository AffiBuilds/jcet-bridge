const LIBRARY_TIME_ZONE = 'Asia/Kolkata';

function getLocalDateParts(date: Date): { year: number; month: number; day: number } {
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError('A valid date is required.');
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: LIBRARY_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const partValues = new Map(parts.map((part) => [part.type, part.value]));

  return {
    year: Number(partValues.get('year')),
    month: Number(partValues.get('month')),
    day: Number(partValues.get('day')),
  };
}

export function dueDateAfterDays(baseDate: Date, days: number): Date {
  if (!Number.isInteger(days) || days < 0) {
    throw new RangeError('Days must be a non-negative integer.');
  }

  const { year, month, day } = getLocalDateParts(baseDate);
  const targetDate = new Date(Date.UTC(year, month - 1, day + days));

  return new Date(
    Date.UTC(
      targetDate.getUTCFullYear(),
      targetDate.getUTCMonth(),
      targetDate.getUTCDate(),
      18,
      29,
      59,
      999
    )
  );
}

export function dueDateFromToday(now: Date, loanDays: number): Date {
  return dueDateAfterDays(now, loanDays);
}

export function extendDueDate(currentDueDate: Date, loanDays: number): Date {
  return dueDateAfterDays(currentDueDate, loanDays);
}

/**
 * Returns 09:00:00.000 IST (03:30:00.000 UTC) on the IST calendar date
 * offset by `offsetDays` from `baseDate`.
 */
export function istNineAmAfterDays(baseDate: Date, offsetDays: number): Date {
  if (!Number.isInteger(offsetDays)) {
    throw new RangeError('offsetDays must be an integer.');
  }

  const { year, month, day } = getLocalDateParts(baseDate);
  const targetDate = new Date(Date.UTC(year, month - 1, day + offsetDays));

  return new Date(
    Date.UTC(
      targetDate.getUTCFullYear(),
      targetDate.getUTCMonth(),
      targetDate.getUTCDate(),
      3,
      30,
      0,
      0
    )
  );
}
