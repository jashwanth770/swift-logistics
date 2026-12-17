const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'local-data.json');

const SEED_DATA = {
  counters: {
    vehicles: 8,
    drivers: 3,
    customers: 0,
    otp_verifications: 0,
    bookings: 0,
    notification_logs: 0,
    delivery_tracking_events: 0,
  },
  vehicles: [
    {
      id: 1,
      type: 'bike',
      model: 'Honda Activa 6G Cargo',
      registration_number: 'KA01AB1021',
      capacity_label: '25 kg Express Parcel',
      seat_capacity: 1,
      load_capacity_kg: 25,
      price_per_km: 8,
      price_per_day: 600,
      driver_daily_rate: 400,
      photo_url:
        'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 2,
      type: 'bike',
      model: 'Bajaj Pulsar 150 Courier',
      registration_number: 'KA01AB1022',
      capacity_label: '30 kg City Courier',
      seat_capacity: 1,
      load_capacity_kg: 30,
      price_per_km: 9,
      price_per_day: 700,
      driver_daily_rate: 400,
      photo_url:
        'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 3,
      type: 'car',
      model: 'Maruti Suzuki Dzire',
      registration_number: 'KA03CD2045',
      capacity_label: '4 Seats + 2 Suitcases',
      seat_capacity: 4,
      load_capacity_kg: 200,
      price_per_km: 14,
      price_per_day: 1800,
      driver_daily_rate: 600,
      photo_url:
        'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 4,
      type: 'car',
      model: 'Toyota Innova Crysta',
      registration_number: 'KA03CD2099',
      capacity_label: '7 Seats Family / Corporate',
      seat_capacity: 7,
      load_capacity_kg: 350,
      price_per_km: 20,
      price_per_day: 2800,
      driver_daily_rate: 700,
      photo_url:
        'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 5,
      type: 'bus',
      model: 'Force Traveller 20-Seater AC',
      registration_number: 'KA05EF3011',
      capacity_label: '20 Seats AC Pushback',
      seat_capacity: 20,
      load_capacity_kg: 1000,
      price_per_km: 32,
      price_per_day: 5500,
      driver_daily_rate: 1000,
      photo_url:
        'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 6,
      type: 'bus',
      model: 'Volvo Multi-Axle 45-Seater',
      registration_number: 'KA05EF3088',
      capacity_label: '45 Seats Luxury AC',
      seat_capacity: 45,
      load_capacity_kg: 2500,
      price_per_km: 55,
      price_per_day: 11000,
      driver_daily_rate: 1200,
      photo_url:
        'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 7,
      type: 'lorry',
      model: 'Tata Ace Gold Mini Truck',
      registration_number: 'KA09GH4012',
      capacity_label: '750 kg Mini Freight',
      seat_capacity: 2,
      load_capacity_kg: 750,
      price_per_km: 18,
      price_per_day: 2200,
      driver_daily_rate: 700,
      photo_url:
        'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 8,
      type: 'lorry',
      model: 'Ashok Leyland Ecomet 14ft',
      registration_number: 'KA09GH4055',
      capacity_label: '5 Ton Closed Container',
      seat_capacity: 2,
      load_capacity_kg: 5000,
      price_per_km: 36,
      price_per_day: 6500,
      driver_daily_rate: 1100,
      photo_url:
        'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=800&q=80',
      is_available: true,
      created_at: new Date().toISOString(),
    },
  ],
  drivers: [
    {
      id: 1,
      name: 'Ramesh Kumar',
      mobile: '+919800000001',
      license_number: 'KA01-20180012345',
      is_active: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 2,
      name: 'Suresh Nair',
      mobile: '+919800000002',
      license_number: 'KA03-20190054321',
      is_active: true,
      created_at: new Date().toISOString(),
    },
    {
      id: 3,
      name: 'Mahesh Gowda',
      mobile: '+919800000003',
      license_number: 'KA05-20200067890',
      is_active: true,
      created_at: new Date().toISOString(),
    },
  ],
  customers: [],
  otp_verifications: [],
  bookings: [],
  notification_logs: [],
  delivery_tracking_events: [],
};

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_DATA, null, 2), 'utf8');
  }
  const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  parsed.counters = {
    vehicles: parsed.counters?.vehicles ?? 8,
    drivers: parsed.counters?.drivers ?? 3,
    customers: parsed.counters?.customers ?? 0,
    otp_verifications: parsed.counters?.otp_verifications ?? 0,
    bookings: parsed.counters?.bookings ?? 0,
    notification_logs: parsed.counters?.notification_logs ?? 0,
    delivery_tracking_events: parsed.counters?.delivery_tracking_events ?? 0,
  };
  parsed.customers = parsed.customers || [];
  parsed.delivery_tracking_events = parsed.delivery_tracking_events || [];
  return parsed;
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function initLocalStore() {
  if (!fs.existsSync(DATA_FILE)) {
    writeData(SEED_DATA);
  }
  return readData();
}

function getISTDateKey(dateInput) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(dateInput));
}

function getISTMonthKey(dateInput) {
  return getISTDateKey(dateInput).slice(0, 7);
}

module.exports = {
  readData,
  writeData,
  initLocalStore,
  getISTDateKey,
  getISTMonthKey,
  DATA_FILE,
};
