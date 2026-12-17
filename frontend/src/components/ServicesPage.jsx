const SERVICES = [
  {
    icon: '⚡',
    title: 'Express Parcel & Last-Mile',
    desc: 'Same-day 2-wheeler and 3-wheeler deliveries for documents, pharma, food, and e-commerce parcels.',
    cta: 'Book Small Vehicle',
  },
  {
    icon: '🚛',
    title: 'Full Truckload (FTL) Freight',
    desc: 'Dedicated 14ft, 17ft, 20ft, 24ft, and 32ft SXL/MXL container trucks for pan-India B2B & factory cargo.',
    cta: 'Book Truck',
  },
  {
    icon: '❄️',
    title: 'Cold Chain & Reefer Logistics',
    desc: 'Temperature-controlled refrigerated trucks (-20°C to +15°C) with live thermal monitoring.',
    cta: 'Book Reefer',
  },
  {
    icon: '🏗️',
    title: 'Heavy, Crane & Hydraulic ODC',
    desc: 'Flatbeds, tippers, tankers, hydra cranes, and hydraulic modular axles for industrial & project cargo.',
    cta: 'Book Specialized',
  },
  {
    icon: '🚌',
    title: 'Corporate & Group Passenger Fleet',
    desc: 'AC sedans, SUVs, and 20–45 seater luxury coaches for airport transfers, weddings, and offsites.',
    cta: 'Book Passenger Fleet',
  },
  {
    icon: '🏠',
    title: 'Home & Office Relocation',
    desc: 'End-to-end packing, loading helpers, weatherproof closed containers, and transit insurance.',
    cta: 'Book Relocation',
  },
];

export default function ServicesPage({ onNavigate }) {
  return (
    <section className="section-block">
      <div className="card">
        <h2 className="section-title">Our Logistics &amp; Transport Services</h2>
        <p className="section-subtitle">
          Comprehensive commercial freight, specialized haulage, and passenger mobility across India.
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
              onClick={() => onNavigate('vehicles')}
            >
              {s.cta} →
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
