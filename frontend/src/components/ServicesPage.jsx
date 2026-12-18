const SERVICES = [
  {
    icon: '✈️',
    title: 'Air Freight',
    desc: 'Priority air cargo and charter solutions connecting major international airports with customs clearance and tarmac-to-door delivery.',
    cta: 'Book Air Freight',
  },
  {
    icon: '🚢',
    title: 'Sea Freight',
    desc: 'Full Container Load (FCL) and Less than Container Load (LCL) ocean shipping across global ports with end-to-end documentation.',
    cta: 'Book Sea Freight',
  },
  {
    icon: '🚛',
    title: 'Road Freight',
    desc: 'Pan-India and cross-border FTL/LTL trucking with GPS-tracked mini trucks, container carriers, and heavy trailers.',
    cta: 'Book Road Freight',
  },
  {
    icon: '🏭',
    title: 'Warehousing',
    desc: 'Climate-controlled fulfillment centers, bonded storage, palletization, and real-time inventory visibility.',
    cta: 'Request Storage',
  },
  {
    icon: '⚡',
    title: 'Express Delivery',
    desc: 'Time-definite same-day and next-day parcel delivery for urgent commercial, pharma, and e-commerce shipments.',
    cta: 'Book Express',
  },
  {
    icon: '🌐',
    title: 'International Shipping',
    desc: 'Seamless cross-border freight forwarding, export-import compliance, and multi-modal customs brokerage.',
    cta: 'Ship Internationally',
  },
  {
    icon: '🔗',
    title: 'Supply Chain Management',
    desc: 'End-to-end control tower orchestration, route optimization, vendor consolidation, and SLA analytics.',
    cta: 'Consult Our Team',
  },
];

export default function ServicesPage({ onNavigate }) {
  return (
    <section className="section-block">
      <div className="card">
        <h2 className="section-title">Global Logistics &amp; Supply Chain Services</h2>
        <p className="section-subtitle">
          Enterprise-grade Air, Sea, Road, Warehousing, and Supply Chain solutions engineered for reliability.
        </p>
      </div>

      <div className="grid-3">
        {SERVICES.map((s) => (
          <article key={s.title} className="feature-card">
            <div className="feature-icon" aria-hidden="true">
              {s.icon}
            </div>
            <h3 className="feature-title">{s.title}</h3>
            <p className="feature-desc">{s.desc}</p>
            <button
              type="button"
              className="btn-accent"
              style={{ marginTop: 'auto' }}
              onClick={() => onNavigate('book')}
            >
              {s.cta} →
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
