const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function calculateNights(checkInDate, checkOutDate) {
  if (!isValidIsoDate(checkInDate) || !isValidIsoDate(checkOutDate)) {
    throw new Error('Invalid check-in or check-out date format (expected YYYY-MM-DD).');
  }
  const start = new Date(`${checkInDate}T00:00:00.000Z`).getTime();
  const end = new Date(`${checkOutDate}T00:00:00.000Z`).getTime();
  if (end <= start) {
    throw new Error('checkOutDate must be after checkInDate.');
  }
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function enumerateDates(startDate, endDate, maxDays = 90) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    throw new Error('Invalid date range (expected YYYY-MM-DD).');
  }
  const cursor = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (end < cursor) {
    throw new Error('endDate must be on or after startDate.');
  }

  const dates = [];
  while (cursor <= end && dates.length < maxDays) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function isoDateOffset(daysOffset = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

module.exports = {
  isValidIsoDate,
  calculateNights,
  enumerateDates,
  isoDateOffset,
};
