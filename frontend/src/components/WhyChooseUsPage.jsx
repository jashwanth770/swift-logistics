const BUSINESS_NAME = import.meta.env.VITE_BUSINESS_NAME || 'SwiftMove Logistics';

const PILLARS = [
  {
    icon: '⚡',
    tag: 'Speed & Punctuality',
    title: 'Fast Delivery',
    points: [
      'Instant admin dispatch alerts via Email & WhatsApp within seconds of booking.',
      'Dedicated express bikes for same-day city parcels & commercial lorries for highway freight.',
      'Route-optimized IST scheduling so pickups and drops happen right on time.',
    ],
  },
  {
    icon: '📍',
    tag: 'Live Telemetry',
    title: 'Real-Time Tracking',
    points: [
      'Automatic Tracking ID (TRK-...) generated for every single trip.',
      'Live GPS coordinates, map pin, vehicle speed, and route progress percentage.',
      'Timestamped delivery status updates: Accepted → Dispatched → In Transit → Delivered.',
    ],
  },
  {
    icon: '₹',
    tag: 'Zero Hidden Charges',
    title: 'Affordable Pricing',
    points: [
      'Transparent ₹/km and ₹/day rates shown clearly before you confirm.',
      'Flexible With-Driver or Without-Driver options to match your budget.',
      'Instant digital GST tax invoices and flexible UPI, Card, NetBanking, or COD payment.',
    ],
  },
  {
    icon: '🛡️',
    tag: 'Verified & Protected',
    title: 'Secure Transportation',
    points: [
      '10-digit Indian mobile OTP verification prevents fake or duplicate bookings.',
      'Transaction-locked vehicle slots ensure zero double-bookings for overlapping times.',
      'Licensed, verified drivers with direct phone contact shown in your tracking view.',
    ],
  },
];

export default function WhyChooseUsPage({ onNavigate }) {
  return (
    <div className="home-stack">
      <section className="hero-split" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
        <div className="hero-left">
          <span className="hero-tag">Why Choose {BUSINESS_NAME}</span>
          <h2>Fast, Trackable, Affordable &amp; Secure Logistics Across India</h2>
          <p>
            Whether you are sending a 5 kg parcel across town, booking a family SUV,
            chartering a 45-seater AC bus, or moving 5 tons of cargo—every trip is built
            for speed, live visibility, and complete safety.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary hero-cta"
              onClick={() => onNavigate('book')}
            >
              Book a Vehicle Now
            </button>
            <button
              type="button"
              className="btn hero-secondary"
              onClick={() => onNavigate('track')}
            >
              Try Live GPS Tracking
            </button>
          </div>
        </div>

        <aside className="hero-metrics-card">
          <h3>Service Guarantees</h3>
          <div className="metric-grid">
            <div className="metric-tile">
              <div className="metric-num">&lt; 60 sec</div>
              <div className="metric-lbl">Dispatch Alert Time</div>
            </div>
            <div className="metric-tile">
              <div className="metric-num">Live GPS</div>
              <div className="metric-lbl">Real-Time Map &amp; ETA</div>
            </div>
            <div className="metric-tile">
              <div className="metric-num">₹8 / km</div>
              <div className="metric-lbl">Starting Fleet Rate</div>
            </div>
            <div className="metric-tile">
              <div className="metric-num">100%</div>
              <div className="metric-lbl">OTP &amp; Slot Protected</div>
            </div>
          </div>
        </aside>
      </section>

      <section className="card">
        <h2 className="section-title">Four Pillars of Our Logistics Service</h2>
        <div className="why-grid">
          {PILLARS.map((item) => (
            <article key={item.title} className="why-card">
              <div className="why-card-head">
                <span className="why-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <div>
                  <span className="cap-pill">{item.tag}</span>
                  <h3>{item.title}</h3>
                </div>
              </div>
              <ul className="why-list">
                {item.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="card contact-strip">
        <div>
          <h3 className="section-title" style={{ marginBottom: 6 }}>
            Ready to Move Your Goods or Group?
          </h3>
          <p style={{ margin: 0, color: '#475569' }}>
            Get an instant ₹ estimate, pay securely online or via Cash on Delivery, and
            download your GST invoice right after booking.
          </p>
        </div>
        <div className="hero-actions" style={{ marginTop: 0 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: 'auto', minWidth: 180 }}
            onClick={() => onNavigate('book')}
          >
            Book Now
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onNavigate('vehicles')}
          >
            View Fleet &amp; Prices
          </button>
        </div>
      </section>
    </div>
  );
}
