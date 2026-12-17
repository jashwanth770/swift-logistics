const BUSINESS_NAME = import.meta.env.VITE_BUSINESS_NAME || 'SwiftMove Logistics';

export default function AboutPage({ onNavigate }) {
  return (
    <div className="card">
      <h2 className="section-title">About {BUSINESS_NAME}</h2>
      <p>
        <strong>{BUSINESS_NAME}</strong> is a modern Indian transport and logistics
        platform built to make booking any vehicle — from a quick delivery bike to a
        45-seater luxury bus or heavy commercial lorry — fast, transparent, and
        dependable.
      </p>
      <div className="services-grid" style={{ marginTop: 16 }}>
        <div className="service-item">
          <h4>Transparent ₹ Pricing</h4>
          <p>
            Every trip shows an upfront fare estimate in Indian Rupees based on clear
            per-km and minimum daily rates.
          </p>
        </div>
        <div className="service-item">
          <h4>Zero Double-Bookings</h4>
          <p>
            Real-time schedule checks ensure a vehicle cannot be booked twice for
            overlapping dates and times in IST.
          </p>
        </div>
        <div className="service-item">
          <h4>Instant Owner Dispatch</h4>
          <p>
            The moment you confirm, our dispatch team receives instant Email & WhatsApp
            alerts to assign your driver quickly.
          </p>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('book')}>
          Book a Vehicle Now
        </button>
      </div>
    </div>
  );
}
