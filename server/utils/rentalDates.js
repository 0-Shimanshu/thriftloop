const dayMs = 24 * 60 * 60 * 1000;

export const parseDateOnly = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const dateOnlyIso = (date = new Date()) => {
  const value = date instanceof Date ? date : new Date(date);
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))
    .toISOString()
    .slice(0, 10);
};

export const daysBetweenRentalDates = (startDate, endDate) => {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start || !end) return null;
  return Math.ceil((end.getTime() - start.getTime()) / dayMs);
};

export const validateRentalDates = ({ startDate, endDate, today = new Date() }) => {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start || !end) return { ok: false, message: 'Valid rental start and end dates are required' };

  const todayStart = parseDateOnly(dateOnlyIso(today));
  if (start.getTime() < todayStart.getTime()) {
    return { ok: false, message: 'Rental start date cannot be in the past' };
  }

  const days = daysBetweenRentalDates(startDate, endDate);
  if (!Number.isFinite(days) || days < 1) {
    return { ok: false, message: 'Rental end date must be after start date' };
  }

  return { ok: true, days };
};
