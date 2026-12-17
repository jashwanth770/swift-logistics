import { useState } from 'react';
import { formatINR } from '../utils/format';

const BUSINESS_PHONE = import.meta.env.VITE_BUSINESS_PHONE || '+91 98765 43210';

export default function VehicleDetailsPage({ vehicle, onBack, onBookVehicle }) {
  const images =
    vehicle?.images?.length > 0
      ? vehicle.images
      : [vehicle?.photo_url].filter(Boolean);
  const [activeImg, setActiveImg] = useState(0);

  if (!vehicle) {
    return (
      <section className="card">
        <h2>Vehicle Not Found</h2>
        <p>Please select a vehicle from our catalogue.</p>
        <button type="button" className="btn-accent" onClick={onBack}>
          ← Back to Vehicles
        </button>
      </section>
    );
  }

  const whatsappDigits = BUSINESS_PHONE.replace(/\D/g, '');
  const whatsappText = encodeURIComponent(
    `Hi, I would like to enquire about booking: ${vehicle.model} (${vehicle.capacityLabel || vehicle.capacity_label}).`
  );

  return (
    <section className="details-page">
      <button type="button" className="btn-secondary-outline" onClick={onBack}>
        ← Back to Our Vehicles
      </button>

      <div className="details-grid">
        {/* Left: Image Gallery */}
        <div className="details-gallery card">
          <img
            src={images[activeImg] || images[0]}
            alt={vehicle.model}
            className="details-main-img"
          />
          {images.length > 1 && (
            <div className="details-thumbs">
              {images.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  className={`details-thumb-btn ${activeImg === idx ? 'active' : ''}`}
                  onClick={() => setActiveImg(idx)}
                >
                  <img src={src} alt={`${vehicle.model} view ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Specs & Booking CTA */}
        <div className="details-info card">
          <div className="details-top-badges">
            <span className="fleet-badge">
              {vehicle.categoryLabel || vehicle.type?.toUpperCase()}
            </span>
            <span
              className={`avail-badge ${vehicle.isAvailable ?? vehicle.is_available ? 'yes' : 'no'}`}
            >
              {vehicle.isAvailable ?? vehicle.is_available ? 'Available Now' : 'Currently Booked'}
            </span>
          </div>

          <h2 className="details-title">{vehicle.model}</h2>
          {vehicle.subType && <p className="details-subtitle">{vehicle.subType}</p>}

          <div className="details-pricing-row">
            <div className="details-price-box">
              <span>Per Kilometre</span>
              <strong>{formatINR(vehicle.pricePerKm ?? vehicle.price_per_km)}/km</strong>
            </div>
            <div className="details-price-box">
              <span>Daily Rental</span>
              <strong>{formatINR(vehicle.pricePerDay ?? vehicle.price_per_day)}/day</strong>
            </div>
            <div className="details-price-box">
              <span>Min. Booking</span>
              <strong>{formatINR(vehicle.minBookingCharge || 500)}</strong>
            </div>
          </div>

          <div className="details-specs-grid">
            <div>
              <span className="spec-label">Loading Capacity</span>
              <strong className="spec-val">
                {vehicle.capacityLabel || vehicle.capacity_label}
              </strong>
            </div>
            <div>
              <span className="spec-label">Dimensions (L × W × H)</span>
              <strong className="spec-val">{vehicle.dimensions || 'Standard Fleet'}</strong>
            </div>
            <div>
              <span className="spec-label">Body Type</span>
              <strong className="spec-val">{vehicle.bodyType || 'Commercial Body'}</strong>
            </div>
            <div>
              <span className="spec-label">Fuel Type</span>
              <strong className="spec-val">{vehicle.fuelType || 'Diesel / CNG'}</strong>
            </div>
            <div>
              <span className="spec-label">Wheels &amp; Axles</span>
              <strong className="spec-val">{vehicle.wheelsAxles || 'Standard'}</strong>
            </div>
            <div>
              <span className="spec-label">Available Locations</span>
              <strong className="spec-val">
                {(vehicle.locations || ['Pan-India']).join(', ')}
              </strong>
            </div>
          </div>

          {vehicle.suitableCargo && (
            <div className="details-section">
              <h4>Suitable Cargo Types</h4>
              <div className="chip-row">
                {vehicle.suitableCargo.map((cargo) => (
                  <span key={cargo} className="info-chip">
                    {cargo}
                  </span>
                ))}
              </div>
            </div>
          )}

          {vehicle.additionalServices && (
            <div className="details-section">
              <h4>Additional Services &amp; Charges</h4>
              <ul className="details-list">
                {vehicle.additionalServices.map((srv) => (
                  <li key={srv}>{srv}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="details-actions">
            <button
              type="button"
              className="btn-accent btn-full"
              onClick={() => onBookVehicle(vehicle)}
            >
              Book This Vehicle →
            </button>
            <div className="details-secondary-actions">
              <a
                href={`https://wa.me/${whatsappDigits}?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary-outline"
              >
                💬 WhatsApp Enquiry
              </a>
              <a
                href={`tel:${BUSINESS_PHONE.replace(/\s+/g, '')}`}
                className="btn-secondary-outline"
              >
                📞 Call Now
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
