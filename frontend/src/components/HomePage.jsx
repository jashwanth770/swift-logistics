import { useEffect, useMemo, useState } from 'react';
import { fetchVehicles } from '../api/client';
import { formatINR, getVehicleFallbackPhoto } from '../utils/format';

const BUSINESS_NAME = 'TRANSOVA';

const VEHICLE_CATEGORIES = [
  {
    type: 'bike',
    badge: 'Express Parcel',
    title: 'Bikes & Scooters',
    capacity: 'Up to 30 kg parcel load',
    idealFor: 'Documents, pharma & urgent city courier',
    priceLabel: '₹8/km • ₹600/day',
    image:
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
  },
  {
    type: 'car',
    badge: 'Passenger & Cab',
    title: 'Cars & SUVs',
    capacity: '4 to 7 passengers',
    idealFor: 'Airport drops, corporate & outstation rides',
    priceLabel: '₹14/km • ₹1,800/day',
    image:
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
  },
  {
    type: 'bus',
    badge: 'Group Travel',
    title: 'Buses & Travellers',
    capacity: '20 to 45 AC pushback seats',
    idealFor: 'Weddings, corporate offsites & group tours',
    priceLabel: '₹32/km • ₹5,500/day',
    image:
      'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80',
  },
  {
    type: 'lorry',
    badge: 'Heavy Cargo',
    title: 'Lorries & Mini Trucks',
    capacity: '750 kg to 5 Ton cargo',
    idealFor: 'Home shifting, B2B freight & warehouse loads',
    priceLabel: '₹18/km • ₹2,200/day',
    image:
      'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
  },
];

const TRUST_STATS = [
  { value: '12,500+', label: 'Trips & Deliveries Completed' },
  { value: '99.2%', label: 'On-Time IST Dispatch Rate' },
  { value: '100%', label: 'OTP-Verified & Insured Rides' },
  { value: '24×7', label: 'Live GPS & Owner Support' },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Choose Vehicle & Route',
    desc: 'Select Bike, Car, Bus, or Lorry and enter pickup, drop, and IST schedule.',
  },
  {
    step: '02',
    title: 'Check Upfront ₹ Fare',
    desc: 'See exact per-km, daily minimum, and optional driver allowance with zero hidden fees.',
  },
  {
    step: '03',
    title: 'Verify Mobile via OTP',
    desc: 'Confirm your 10-digit Indian mobile number with an instant 6-digit OTP.',
  },
  {
    step: '04',
    title: 'Track Live in IST',
    desc: 'Owner receives instant WhatsApp & Email alert; track your vehicle live until delivery.',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: '🔒',
    title: 'Zero Double-Booking',
    desc: 'Real-time IST slot locking ensures your reserved vehicle is never overbooked.',
  },
  {
    icon: '⚡',
    title: 'Instant Owner Dispatch',
    desc: 'Every confirmed booking triggers immediate Email & WhatsApp alerts for fast driver assignment.',
  },
  {
    icon: '₹',
    title: 'Transparent ₹ Pricing',
    desc: 'Clear per-km and daily rates in INR with GST-ready digital invoices.',
  },
  {
    icon: '📍',
    title: 'Live GPS & OTP Security',
    desc: 'OTP-verified bookings and real-time GPS tracking from pickup to final drop.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Booked a 3-ton closed container lorry from Peenya to Hosur. The ₹ fare matched the estimate exactly and the driver arrived 10 minutes early.',
    name: 'Raghavendra Rao',
    role: 'Warehouse Manager, Bengaluru',
  },
  {
    quote:
      'We hired a 35-seater AC bus for a family wedding. Clean interiors, polite driver, and smooth IST coordination.',
    name: 'Meenakshi Iyer',
    role: 'Event Coordinator, Chennai',
  },
  {
    quote:
      'Our pharmacy uses SwiftMove bikes for same-day city deliveries. Instant WhatsApp updates keep our customers informed.',
    name: 'Arjun Deshmukh',
    role: 'Operations Lead, Pune',
  },
];

const FAQS = [
  {
    q: 'How is the ₹ fare calculated for my trip?',
    a: 'Your fare is calculated using the vehicle’s per-km rate multiplied by estimated distance, or the minimum daily rate (whichever is higher), plus optional driver allowance if selected.',
  },
  {
    q: 'Why do I need to verify my mobile number with OTP?',
    a: 'OTP verification prevents fake bookings, locks your vehicle slot immediately, and enables SMS/WhatsApp dispatch updates.',
  },
  {
    q: 'Can I book a car or bike without a driver?',
    a: 'Yes, select vehicles support self-drive or with-driver options. You can choose your preference in the booking form.',
  },
  {
    q: 'How do I track my active booking?',
    a: 'Use the Track page with your Booking Code (e.g., SM-...) and registered 10-digit mobile number to view live status and GPS progress.',
  },
];

const ESTIMATOR_RATES = {
  bike: { label: 'Bike / Scooter', perKm: 8, minDay: 600, driver: 400 },
  car: { label: 'Car / SUV', perKm: 14, minDay: 1800, driver: 500 },
  bus: { label: 'Bus / Traveller', perKm: 32, minDay: 5500, driver: 800 },
  lorry: { label: 'Lorry / Mini Truck', perKm: 18, minDay: 2200, driver: 600 },
};

export default function HomePage({ onNavigate, onBookCategory, onBookVehicle, onTrackLookup }) {
  const [featuredVehicles, setFeaturedVehicles] = useState([]);
  const [trackCode, setTrackCode] = useState('');
  const [trackMobile, setTrackMobile] = useState('');
  const [estType, setEstType] = useState('car');
  const [estKm, setEstKm] = useState(45);
  const [estWithDriver, setEstWithDriver] = useState(true);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    fetchVehicles({ availableOnly: true })
      .then((res) => setFeaturedVehicles((res.vehicles || []).slice(0, 4)))
      .catch(() => setFeaturedVehicles([]));
  }, []);

  const estimatedFare = useMemo(() => {
    const rate = ESTIMATOR_RATES[estType] || ESTIMATOR_RATES.car;
    const distanceCost = Math.max(1, Number(estKm) || 1) * rate.perKm;
    const base = Math.max(distanceCost, rate.minDay);
    return base + (estWithDriver ? rate.driver : 0);
  }, [estType, estKm, estWithDriver]);

  return (
    <div className="home-stack">
      {/* 3. Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <span className="hero-pill">TRANSOVA • Global Logistics &amp; Supply Chain</span>
          <h2 className="hero-title">Moving Your Business Forward.</h2>
          <p className="hero-subtext">
            Enterprise-grade Air, Sea, Road Freight, and Fleet Booking across India and
            global trade corridors with real-time tracking and transparent ₹ INR pricing.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (onTrackLookup) {
                onTrackLookup(trackCode.trim(), trackMobile.trim());
              } else {
                onNavigate('track');
              }
            }}
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 20,
              background: 'rgba(255,255,255,0.1)',
              padding: 10,
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            <input
              type="text"
              placeholder="Tracking / Booking ID (e.g. SM-1001)"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              style={{
                flex: '1 1 180px',
                padding: '10px 12px',
                borderRadius: 8,
                border: 'none',
                fontSize: '0.9rem',
              }}
            />
            <input
              type="text"
              placeholder="Mobile (optional)"
              value={trackMobile}
              onChange={(e) => setTrackMobile(e.target.value)}
              style={{
                flex: '0 1 140px',
                padding: '10px 12px',
                borderRadius: 8,
                border: 'none',
                fontSize: '0.9rem',
              }}
            />
            <button type="submit" className="btn-accent">
              Track Shipment
            </button>
          </form>
          <div className="hero-cta-row">
            <button
              type="button"
              className="btn-accent"
              onClick={() => onBookCategory('all')}
            >
              Get a Quote / Book Shipment
            </button>
            <button
              type="button"
              className="btn-outline-light"
              onClick={() => onNavigate('services')}
            >
              Explore Services
            </button>
          </div>
        </div>

        <div className="hero-collage">
          <img
            src="/assets/hero-truck.jpg"
            alt="TRANSOVA Goods Transport Truck"
            className="hero-collage-main"
          />
          <img
            src="https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=600&q=80"
            alt="TRANSOVA Sports Bike"
            className="hero-collage-sub"
          />
          <img
            src="https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=600&q=80"
            alt="TRANSOVA Luxury Car"
            className="hero-collage-sub"
          />
        </div>
      </section>

      {/* 4. Trust Strip (4 Stats) */}
      <section className="trust-strip" aria-label="Platform statistics">
        {TRUST_STATS.map((stat) => (
          <div key={stat.label} className="trust-stat-item">
            <div className="trust-stat-value">{stat.value}</div>
            <div className="trust-stat-label">{stat.label}</div>
          </div>
        ))}
      </section>

      {/* 5. Vehicle Cards (4-column grid) */}
      <section className="section-block">
        <div className="section-header">
          <div>
            <h3 className="section-title">Our Fleet Categories</h3>
            <p className="section-subtitle">
              Choose the right vehicle for parcels, passenger travel, or heavy freight.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary-outline"
            onClick={() => onNavigate('vehicles')}
          >
            View All Vehicles →
          </button>
        </div>

        <div className="grid-4">
          {VEHICLE_CATEGORIES.map((cat) => (
            <article key={cat.type} className="vehicle-mini-card">
              <img
                src={cat.image}
                alt={cat.title}
                className="vehicle-mini-img"
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = getVehicleFallbackPhoto(cat.type);
                }}
              />
              <div className="vehicle-mini-body">
                <span className="fleet-badge">{cat.badge}</span>
                <h4 className="fleet-title">{cat.title}</h4>
                <p className="fleet-meta">
                  <strong>Capacity:</strong> {cat.capacity}
                </p>
                <p className="fleet-meta">
                  <strong>Ideal for:</strong> {cat.idealFor}
                </p>
                <div className="fleet-price">{cat.priceLabel}</div>
                <button
                  type="button"
                  className="btn-accent btn-full"
                  onClick={() => onBookCategory(cat.type)}
                >
                  Book {cat.title.split(' ')[0]}
                </button>
              </div>
            </article>
          ))}
        </div>

        {featuredVehicles.length > 0 && (
          <div className="featured-live-wrap">
            <h4 className="featured-live-heading">Available Now for Instant Booking</h4>
            <div className="grid-4">
              {featuredVehicles.map((v) => (
                <article key={v.id} className="vehicle-mini-card">
                  <img
                    src={v.photo_url || getVehicleFallbackPhoto(v.type)}
                    alt={v.model}
                    className="vehicle-mini-img"
                  />
                  <div className="vehicle-mini-body">
                    <span className="fleet-badge">{v.type.toUpperCase()}</span>
                    <h5 className="vehicle-mini-title">{v.model}</h5>
                    <p className="vehicle-mini-cap">{v.capacity_label}</p>
                    <div className="fleet-price">
                      {formatINR(v.price_per_km)}/km • {formatINR(v.price_per_day)}/day
                    </div>
                    <button
                      type="button"
                      className="btn-accent btn-full"
                      onClick={() => onBookVehicle(v)}
                    >
                      Book Now
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 6. How It Works (4-step section) */}
      <section className="section-block">
        <div className="section-header-center">
          <h3 className="section-title">How It Works</h3>
          <p className="section-subtitle">
            From selection to live GPS tracking in 4 simple steps.
          </p>
        </div>
        <div className="grid-4">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.step} className="step-card">
              <div className="step-number">{item.step}</div>
              <h4 className="step-title">{item.title}</h4>
              <p className="step-desc">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Why Choose Us (Single merged section with 4 feature cards) */}
      <section className="section-block">
        <div className="section-header-center">
          <h3 className="section-title">Why Choose {BUSINESS_NAME}</h3>
          <p className="section-subtitle">
            Built for reliable Indian logistics, transparent billing, and zero dispatch delays.
          </p>
        </div>
        <div className="grid-4">
          {WHY_CHOOSE_US.map((feat) => (
            <div key={feat.title} className="feature-card">
              <div className="feature-icon" aria-hidden="true">
                {feat.icon}
              </div>
              <h4 className="feature-title">{feat.title}</h4>
              <p className="feature-desc">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Interactive Fare Estimator */}
      <section className="estimator-section">
        <div className="estimator-left">
          <h3 className="section-title">Interactive ₹ Fare Estimator</h3>
          <p className="section-subtitle">
            Estimate your trip cost in seconds before booking. Final fare is locked at
            confirmation.
          </p>

          <div className="estimator-controls">
            <label className="field-label">
              Vehicle Category
              <select value={estType} onChange={(e) => setEstType(e.target.value)}>
                {Object.entries(ESTIMATOR_RATES).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.label} (₹{val.perKm}/km)
                  </option>
                ))}
              </select>
            </label>

            <label className="field-label">
              Estimated Distance: <strong>{estKm} km</strong>
              <input
                type="range"
                min="5"
                max="500"
                step="5"
                value={estKm}
                onChange={(e) => setEstKm(Number(e.target.value))}
              />
            </label>

            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={estWithDriver}
                onChange={(e) => setEstWithDriver(e.target.checked)}
              />
              <span>Include Driver Allowance (₹{ESTIMATOR_RATES[estType].driver})</span>
            </label>
          </div>
        </div>

        <div className="estimator-result-card">
          <span className="estimator-label">Estimated Total Fare</span>
          <div className="estimator-price">{formatINR(estimatedFare)}</div>
          <p className="estimator-note">
            Includes minimum daily rate protection &amp; IST scheduling
          </p>
          <button
            type="button"
            className="btn-accent btn-full"
            onClick={() => onBookCategory(estType)}
          >
            Book {ESTIMATOR_RATES[estType].label} →
          </button>
        </div>
      </section>

      {/* 9. Testimonials & FAQ Accordion */}
      <section className="section-block">
        <div className="section-header-center">
          <h3 className="section-title">Trusted by Businesses &amp; Families</h3>
          <p className="section-subtitle">
            Real feedback from customers across India.
          </p>
        </div>
        <div className="grid-3">
          {TESTIMONIALS.map((t) => (
            <blockquote key={t.name} className="testimonial-card">
              <p className="testimonial-quote">“{t.quote}”</p>
              <footer className="testimonial-author">
                <strong>{t.name}</strong>
                <span>{t.role}</span>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      <section className="section-block">
        <div className="section-header-center">
          <h3 className="section-title">Frequently Asked Questions</h3>
        </div>
        <div className="faq-list">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className={`faq-item ${isOpen ? 'open' : ''}`}>
                <button
                  type="button"
                  className="faq-question"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                >
                  <span>{item.q}</span>
                  <span className="faq-toggle">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && <div className="faq-answer">{item.a}</div>}
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Final CTA Banner */}
      <section className="cta-banner">
        <div>
          <h3 className="cta-banner-title">Ready to Move? Book Your Vehicle in 60 Seconds</h3>
          <p className="cta-banner-sub">
            Instant OTP verification, transparent ₹ billing, and live GPS tracking.
          </p>
        </div>
        <div className="cta-banner-actions">
          <button
            type="button"
            className="btn-accent"
            onClick={() => onBookCategory('all')}
          >
            Book Now
          </button>
          <button
            type="button"
            className="btn-outline-light"
            onClick={() => onNavigate('contact')}
          >
            Contact Dispatch
          </button>
        </div>
      </section>
    </div>
  );
}
