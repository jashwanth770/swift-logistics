export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

/**
 * Returns an input[type="datetime-local"] string in Asia/Kolkata (IST)
 * offset from now by `addHours`.
 */
export function getDefaultISTDateTimeInput(addHours = 1) {
  const target = new Date(Date.now() + addHours * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(target);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export function getVehicleTypeLabel(type) {
  switch (type) {
    case 'bike':
      return 'Bike';
    case 'car':
      return 'Car';
    case 'bus':
      return 'Bus';
    case 'lorry':
      return 'Lorry';
    default:
      return type;
  }
}

export function getVehicleFallbackPhoto(type) {
  const labels = {
    bike: { title: 'Express Bike', emoji: '🏍️' },
    car: { title: 'Sedan / SUV', emoji: '🚗' },
    bus: { title: 'AC Charter Bus', emoji: '🚌' },
    lorry: { title: 'Cargo Lorry', emoji: '🚛' },
  };
  const info = labels[type] || { title: 'Fleet Vehicle', emoji: '🚚' };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="320" viewBox="0 0 600 320">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0a2e52"/>
        <stop offset="100%" stop-color="#1d64b4"/>
      </linearGradient>
    </defs>
    <rect width="600" height="320" fill="url(#g)"/>
    <circle cx="510" cy="70" r="95" fill="#f97316" fill-opacity="0.18"/>
    <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" font-size="68">${info.emoji}</text>
    <text x="50%" y="72%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700">${info.title}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
