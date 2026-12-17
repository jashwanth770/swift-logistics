-- Sample Vehicles (Car, Bus, Bike, Lorry) with Indian Rupees (₹) pricing

INSERT INTO vehicles (
  type, model, registration_number, capacity_label,
  seat_capacity, load_capacity_kg, price_per_km, price_per_day, driver_daily_rate, photo_url, is_available
) VALUES
  (
    'bike',
    'Honda Activa 6G Cargo',
    'KA01AB1021',
    '25 kg Express Parcel',
    1,
    25,
    8.00,
    600.00,
    400.00,
    'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
    TRUE
  ),
  (
    'bike',
    'Bajaj Pulsar 150 Courier',
    'KA01AB1022',
    '30 kg City Courier',
    1,
    30,
    9.00,
    700.00,
    400.00,
    'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
    TRUE
  ),
  (
    'car',
    'Maruti Suzuki Dzire',
    'KA03CD2045',
    '4 Seats + 2 Suitcases',
    4,
    200,
    14.00,
    1800.00,
    600.00,
    'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
    TRUE
  ),
  (
    'car',
    'Toyota Innova Crysta',
    'KA03CD2099',
    '7 Seats Family / Corporate',
    7,
    350,
    20.00,
    2800.00,
    700.00,
    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
    TRUE
  ),
  (
    'bus',
    'Force Traveller 20-Seater AC',
    'KA05EF3011',
    '20 Seats AC Pushback',
    20,
    1000,
    32.00,
    5500.00,
    1000.00,
    'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=800&q=80',
    TRUE
  ),
  (
    'bus',
    'Volvo Multi-Axle 45-Seater',
    'KA05EF3088',
    '45 Seats Luxury AC',
    45,
    2500,
    55.00,
    11000.00,
    1200.00,
    'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80',
    TRUE
  ),
  (
    'lorry',
    'Tata Ace Gold Mini Truck',
    'KA09GH4012',
    '750 kg Mini Freight',
    2,
    750,
    18.00,
    2200.00,
    700.00,
    'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
    TRUE
  ),
  (
    'lorry',
    'Ashok Leyland Ecomet 14ft',
    'KA09GH4055',
    '5 Ton Closed Container',
    2,
    5000,
    36.00,
    6500.00,
    1100.00,
    'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=800&q=80',
    TRUE
  )
ON CONFLICT (registration_number) DO NOTHING;

INSERT INTO drivers (name, mobile, license_number, is_active) VALUES
  ('Ramesh Kumar', '+919800000001', 'KA01-20180012345', TRUE),
  ('Suresh Nair', '+919800000002', 'KA03-20190054321', TRUE),
  ('Mahesh Gowda', '+919800000003', 'KA05-20200067890', TRUE)
ON CONFLICT (license_number) DO NOTHING;
