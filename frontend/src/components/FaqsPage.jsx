import { useState } from 'react';

const ALL_FAQS = [
  {
    q: 'How is the ₹ fare calculated for my trip?',
    a: 'Your fare is calculated using the vehicle’s per-km rate multiplied by estimated distance, or the minimum daily rate (whichever is higher), plus optional driver allowance or helper charges.',
  },
  {
    q: 'What types of commercial trucks do you offer?',
    a: 'We offer Small vehicles (2-wheelers, 3-wheelers, Tata Ace), Medium trucks (14ft, 17ft, 19ft, 20ft), Heavy trucks (22ft, 24ft, 32ft SXL/MXL, 40ft containers, trailers), and Specialized vehicles (reefers, flatbeds, tippers, tankers, cranes, car carriers).',
  },
  {
    q: 'Why do I need to verify my mobile number with OTP?',
    a: 'OTP verification prevents duplicate or fake bookings, locks your vehicle slot immediately in our database, and enables live WhatsApp/SMS dispatch updates.',
  },
  {
    q: 'How do I track my active booking?',
    a: 'Go to the Track page and enter your Booking Reference Code and registered 10-digit mobile number to view live status and GPS progress.',
  },
  {
    q: 'Can I cancel or reschedule a booking?',
    a: 'Yes. Log in to your Customer Dashboard to view upcoming bookings, download invoices, or cancel a booking before dispatch.',
  },
  {
    q: 'Do you provide GST invoices and transit insurance?',
    a: 'Yes, downloadable digital invoices are generated for every booking, and transit insurance can be added on medium, heavy, and specialized vehicle bookings.',
  },
];

export default function FaqsPage({ onNavigate }) {
  const [search, setSearch] = useState('');
  const [openIdx, setOpenIdx] = useState(0);

  const filtered = ALL_FAQS.filter(
    (f) =>
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="section-block">
      <div className="card">
        <h2 className="section-title">Frequently Asked Questions</h2>
        <p className="section-subtitle">
          Find answers about pricing, vehicle capacity, OTP verification, and live tracking.
        </p>
        <div style={{ marginTop: 16, maxWidth: 460 }}>
          <input
            type="text"
            className="field-input"
            placeholder="Search FAQs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: 10,
              border: '1px solid var(--border)',
            }}
          />
        </div>
      </div>

      <div className="faq-list">
        {filtered.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className={`faq-item ${isOpen ? 'open' : ''}`}>
              <button
                type="button"
                className="faq-question"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              >
                <span>{item.q}</span>
                <span className="faq-toggle">{isOpen ? '−' : '+'}</span>
              </button>
              {isOpen && <div className="faq-answer">{item.a}</div>}
            </div>
          );
        })}
      </div>

      <div className="card" style={{ textAlign: 'center' }}>
        <h3>Still have questions?</h3>
        <p style={{ color: 'var(--muted)' }}>
          Our dispatch team is available 24×7 to help you choose the right vehicle.
        </p>
        <button type="button" className="btn-accent" onClick={() => onNavigate('contact')}>
          Contact Dispatch Team
        </button>
      </div>
    </section>
  );
}
