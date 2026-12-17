const BUSINESS_NAME = import.meta.env.VITE_BUSINESS_NAME || 'SwiftMove Logistics';
const BUSINESS_PHONE = import.meta.env.VITE_BUSINESS_PHONE || '+91 98765 43210';
const BUSINESS_EMAIL = import.meta.env.VITE_BUSINESS_EMAIL || 'support@swiftmovelogistics.in';
const BUSINESS_ADDRESS =
  import.meta.env.VITE_BUSINESS_ADDRESS ||
  '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038';

export default function ContactPage({ onNavigate }) {
  const cleanPhone = BUSINESS_PHONE.replace(/\D/g, '');

  return (
    <div className="card">
      <h2 className="section-title">Contact {BUSINESS_NAME}</h2>
      <p style={{ color: '#475569' }}>
        Have questions about bulk lorry bookings, outstation bus charters, or an active
        trip? Reach our team directly.
      </p>

      <table className="summary-table" style={{ marginTop: 12 }}>
        <tbody>
          <tr>
            <td>Phone Support</td>
            <td>
              <a href={`tel:+${cleanPhone}`}>{BUSINESS_PHONE}</a>
            </td>
          </tr>
          <tr>
            <td>WhatsApp Desk</td>
            <td>
              <a
                href={`https://wa.me/${cleanPhone}`}
                target="_blank"
                rel="noreferrer"
              >
                Chat on WhatsApp ({BUSINESS_PHONE})
              </a>
            </td>
          </tr>
          <tr>
            <td>Email</td>
            <td>
              <a href={`mailto:${BUSINESS_EMAIL}`}>{BUSINESS_EMAIL}</a>
            </td>
          </tr>
          <tr>
            <td>Office Address</td>
            <td>{BUSINESS_ADDRESS}</td>
          </tr>
          <tr>
            <td>Operating Hours</td>
            <td>24×7 Dispatch Support (Indian Standard Time)</td>
          </tr>
        </tbody>
      </table>

      <div className="hero-actions" style={{ marginTop: 20 }}>
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('book')}>
          Book a Vehicle
        </button>
        <button type="button" className="btn btn-blue" onClick={() => onNavigate('track')}>
          Track Existing Booking
        </button>
      </div>
    </div>
  );
}
