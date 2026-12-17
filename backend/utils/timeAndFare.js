const IST_TIMEZONE = 'Asia/Kolkata';

function formatIST(dateInput) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Invalid Date';
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date) + ' IST'
  );
}

/**
 * Parse datetime string treating timezone-less strings (e.g. datetime-local "2026-12-15T10:30") as IST (+05:30).
 */
function parseISTDateTime(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  const hasOffset = /([zZ]|[+-]\d{2}:\d{2})$/.test(trimmed);
  const isoString = hasOffset ? trimmed : `${trimmed}+05:30`;
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function normalizeIndianMobile(raw) {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  let tenDigit = '';
  if (digits.length === 10) {
    tenDigit = digits;
  } else if (digits.length === 12 && digits.startsWith('91')) {
    tenDigit = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    tenDigit = digits.slice(1);
  } else {
    return null;
  }

  if (!/^[6-9]\d{9}$/.test(tenDigit)) {
    return null;
  }
  return `+91${tenDigit}`;
}

function calculateFareBreakdown({ vehicle, startTime, endTime, estimatedKm, withDriver }) {
  const ms = endTime.getTime() - startTime.getTime();
  const hours = Math.max(1, ms / (1000 * 60 * 60));
  const billingDays = Math.max(1, Math.ceil(hours / 24));

  const distanceKm = Number(estimatedKm);
  const perKmRate = Number(vehicle.price_per_km);
  const perDayRate = Number(vehicle.price_per_day);
  const driverDailyRate = Number(vehicle.driver_daily_rate || 0);

  const distanceFare = Math.round(distanceKm * perKmRate * 100) / 100;
  const minDailyFare = Math.round(billingDays * perDayRate * 100) / 100;
  const baseTripFare = Math.max(distanceFare, minDailyFare);
  const driverFee = withDriver ? Math.round(billingDays * driverDailyRate * 100) / 100 : 0;
  const totalEstimatedFare = Math.round((baseTripFare + driverFee) * 100) / 100;

  return {
    billingDays,
    distanceKm,
    distanceFare,
    minDailyFare,
    baseTripFare,
    driverFee,
    totalEstimatedFare,
    pricingRuleApplied:
      distanceFare >= minDailyFare ? 'distance_rate' : 'minimum_daily_rate',
  };
}

function validateBookingPayload(body, vehicle) {
  const errors = {};

  const customerName = String(body.customerName || '').trim();
  const normalizedMobile = normalizeIndianMobile(body.customerMobile);
  const customerEmail = String(body.customerEmail || '').trim().toLowerCase();
  const customerAddress = String(body.customerAddress || '').trim();
  const pickupLocation = String(body.pickupLocation || '').trim();
  const dropLocation = String(body.dropLocation || '').trim();
  const startTime = parseISTDateTime(body.startTime);
  const endTime = parseISTDateTime(body.endTime);
  const estimatedKm = Number(body.estimatedKm);
  const withDriver = Boolean(body.withDriver);
  const notes = String(body.notes || '').trim();

  if (customerName.length < 2) {
    errors.customerName = 'Please enter a valid full name (at least 2 characters).';
  }
  if (!normalizedMobile) {
    errors.customerMobile = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    errors.customerEmail = 'Enter a valid email address.';
  }
  if (customerAddress.length < 5) {
    errors.customerAddress = 'Please enter your complete address.';
  }
  if (pickupLocation.length < 3) {
    errors.pickupLocation = 'Please enter a valid pickup location.';
  }
  if (dropLocation.length < 3) {
    errors.dropLocation = 'Please enter a valid drop location.';
  }
  if (!startTime) {
    errors.startTime = 'Select a valid start date and time (IST).';
  }
  if (!endTime) {
    errors.endTime = 'Select a valid end date and time (IST).';
  }
  if (startTime && startTime.getTime() < Date.now() - 5 * 60 * 1000) {
    errors.startTime = 'Start time cannot be in the past.';
  }
  if (startTime && endTime && endTime.getTime() <= startTime.getTime()) {
    errors.endTime = 'End date & time must be after start date & time.';
  }
  if (!Number.isFinite(estimatedKm) || estimatedKm <= 0 || estimatedKm > 10000) {
    errors.estimatedKm = 'Estimated distance must be between 1 and 10,000 km.';
  }

  let passengersCount = null;
  let goodsType = null;
  let goodsWeightKg = null;

  if (vehicle) {
    if (vehicle.type === 'car' || vehicle.type === 'bus') {
      const pax = Number(body.passengersCount);
      if (!Number.isInteger(pax) || pax < 1 || pax > vehicle.seat_capacity) {
        errors.passengersCount = `Passengers must be between 1 and ${vehicle.seat_capacity} for this ${vehicle.type}.`;
      } else {
        passengersCount = pax;
      }
    }

    if (vehicle.type === 'bike' || vehicle.type === 'lorry') {
      goodsType = String(body.goodsType || '').trim();
      const weight = Number(body.goodsWeightKg);
      if (goodsType.length < 2) {
        errors.goodsType = 'Please specify the type of goods/parcel.';
      }
      if (!Number.isFinite(weight) || weight <= 0 || weight > vehicle.load_capacity_kg) {
        errors.goodsWeightKg = `Weight must be between 0.5 kg and ${vehicle.load_capacity_kg} kg for this ${vehicle.type}.`;
      } else {
        goodsWeightKg = weight;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      customerName,
      customerMobile: normalizedMobile,
      customerEmail,
      customerAddress,
      pickupLocation,
      dropLocation,
      startTime,
      endTime,
      estimatedKm,
      passengersCount,
      goodsType,
      goodsWeightKg,
      withDriver,
      notes,
    },
  };
}

module.exports = {
  IST_TIMEZONE,
  formatIST,
  parseISTDateTime,
  formatINR,
  normalizeIndianMobile,
  calculateFareBreakdown,
  validateBookingPayload,
};
