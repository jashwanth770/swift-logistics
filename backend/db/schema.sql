-- PostgreSQL Schema for Logistics & Vehicle Booking Platform
-- All timestamps stored as TIMESTAMPTZ (displayed in Asia/Kolkata IST in app & notifications)

CREATE TABLE IF NOT EXISTS vehicles (
  id SERIAL PRIMARY KEY,
  type VARCHAR(20) NOT NULL CHECK (type IN ('bike', 'car', 'bus', 'lorry')),
  model VARCHAR(120) NOT NULL,
  registration_number VARCHAR(30) NOT NULL UNIQUE,
  capacity_label VARCHAR(80) NOT NULL,
  seat_capacity INTEGER DEFAULT 0,
  load_capacity_kg INTEGER DEFAULT 0,
  price_per_km NUMERIC(10, 2) NOT NULL CHECK (price_per_km >= 0),
  price_per_day NUMERIC(10, 2) NOT NULL CHECK (price_per_day >= 0),
  driver_daily_rate NUMERIC(10, 2) NOT NULL DEFAULT 500.00,
  photo_url TEXT,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS drivers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  license_number VARCHAR(50) NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otp_verifications (
  id SERIAL PRIMARY KEY,
  mobile VARCHAR(20) NOT NULL,
  otp_hash VARCHAR(128) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_mobile_created ON otp_verifications (mobile, created_at DESC);

CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  address TEXT NOT NULL,
  password_hash VARCHAR(256) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  booking_code VARCHAR(30) NOT NULL UNIQUE,
  tracking_id VARCHAR(36) NOT NULL UNIQUE,
  invoice_number VARCHAR(36) NOT NULL UNIQUE,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  assigned_driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,

  -- Customer info
  customer_name VARCHAR(120) NOT NULL,
  customer_mobile VARCHAR(20) NOT NULL,
  customer_email VARCHAR(160) NOT NULL,
  customer_address TEXT NOT NULL,

  -- Trip info
  pickup_location TEXT NOT NULL,
  drop_location TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  estimated_km NUMERIC(10, 2) NOT NULL CHECK (estimated_km > 0),

  -- Extra info
  passengers_count INTEGER,
  goods_type VARCHAR(120),
  goods_weight_kg NUMERIC(10, 2),
  with_driver BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,

  -- Fare & Status
  estimated_fare_inr NUMERIC(12, 2) NOT NULL CHECK (estimated_fare_inr >= 0),
  status VARCHAR(25) NOT NULL DEFAULT 'pending'
    CHECK (status IN (
      'pending', 'accepted', 'dispatched', 'in_transit',
      'out_for_delivery', 'completed', 'rejected', 'cancelled'
    )),

  -- Payment Details
  payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'paid', 'cod_pending')),
  payment_method VARCHAR(40),
  payment_id VARCHAR(80),
  paid_at TIMESTAMPTZ,

  -- Live GPS Telemetry
  gps_lat NUMERIC(9, 6),
  gps_lng NUMERIC(9, 6),
  gps_location_name VARCHAR(200),
  gps_speed_kmh INTEGER DEFAULT 0,
  gps_progress_percent INTEGER DEFAULT 0,
  gps_updated_at TIMESTAMPTZ,

  -- Owner Notification Tracking (flags failures for dashboard & retries)
  email_notification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (email_notification_status IN ('pending', 'sent', 'failed')),
  whatsapp_notification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (whatsapp_notification_status IN ('pending', 'sent', 'failed')),
  customer_email_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (customer_email_status IN ('pending', 'sent', 'failed')),
  notification_attempts INTEGER NOT NULL DEFAULT 0,
  last_notification_error TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_time
  ON bookings (vehicle_id, start_time, end_time)
  WHERE status IN ('pending', 'accepted', 'dispatched', 'in_transit', 'out_for_delivery');

CREATE INDEX IF NOT EXISTS idx_bookings_track
  ON bookings (booking_code, tracking_id, customer_mobile);

CREATE INDEX IF NOT EXISTS idx_bookings_notification_flag
  ON bookings (email_notification_status, whatsapp_notification_status);

CREATE TABLE IF NOT EXISTS notification_logs (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('owner_email', 'owner_whatsapp', 'customer_email')),
  recipient VARCHAR(180) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('sent', 'failed')),
  attempt_number INTEGER NOT NULL DEFAULT 1,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS delivery_tracking_events (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  status VARCHAR(25) NOT NULL,
  location_name VARCHAR(200) NOT NULL,
  lat NUMERIC(9, 6),
  lng NUMERIC(9, 6),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
