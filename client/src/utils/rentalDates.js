const dayMs = 24 * 60 * 60 * 1000;
const pad = (value) => String(value).padStart(2, '0');

export const dateOnlyIso = (date = new Date()) => {
  const value = date instanceof Date ? date : new Date(date);
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
};

export const addDaysIso = (date, days) => {
  const value = date instanceof Date ? date : new Date(`${date}T00:00:00`);
  return dateOnlyIso(new Date(value.getTime() + days * dayMs));
};

export const rentalDayCount = (startDate, endDate) => {
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  const days = Math.ceil((end - start) / dayMs);
  return Number.isFinite(days) && days > 0 ? days : null;
};

export const rentalDateError = ({ startDate, endDate, today = new Date() }) => {
  if (!startDate || !endDate) return 'Choose rental start and end dates';
  if (startDate < dateOnlyIso(today)) return 'Start date cannot be in the past';
  if (!rentalDayCount(startDate, endDate)) return 'End date must be after start date';
  return '';
};

export const rentalPriceSummary = ({ startDate, endDate, pricePerDay = 0, deposit = 0, today = new Date() }) => {
  const error = rentalDateError({ startDate, endDate, today });
  const days = rentalDayCount(startDate, endDate) || 0;
  const rent = days * Number(pricePerDay || 0);
  const depositAmount = Number(deposit || 0);
  return {
    days,
    rent,
    deposit: depositAmount,
    total: rent + depositAmount,
    error
  };
};
