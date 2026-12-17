import { useEffect, useMemo, useState } from 'react';
import { fetchVehicles } from '../api/client';
import { COMMERCIAL_CATEGORIES, COMMERCIAL_VEHICLES } from '../data/vehicleCatalog';
import { formatINR, getVehicleFallbackPhoto } from '../utils/format';

export default function VehiclesPage({
  initialCategory = 'all',
  onBookVehicle,
  onViewDetails,
}) {
  const [category, setCategory] = useState(initialCategory);

  useEffect(() => {
    setCategory(initialCategory || 'all');
  }, [initialCategory]);
  const [searchQuery, setSearchQuery] = useState('');
  const [minCapacity, setMinCapacity] = useState('0');
  const [locationFilter, setLocationFilter] = useState('');
  const [maxPriceKm, setMaxPriceKm] = useState('200');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState('default');
  const [liveVehicles, setLiveVehicles] = useState([]);

  useEffect(() => {
    fetchVehicles('all')
      .then((res) => setLiveVehicles(res.vehicles || []))
      .catch(() => setLiveVehicles([]));
  }, []);

  const allVehicles = useMemo(() => {
    const mappedLive = liveVehicles.map((v) => ({
      ...v,
      id: v.id,
      backendType: v.type,
      category: v.type === 'bike' ? 'small' : v.type === 'car' ? 'small' : 'medium',
      categoryLabel: v.type?.toUpperCase(),
      subType: v.capacity_label,
      capacityTons: v.load_capacity_kg ? v.load_capacity_kg / 1000 : 1,
      capacityLabel: v.capacity_label,
      pricePerKm: Number(v.price_per_km),
      pricePerDay: Number(v.price_per_day),
      isAvailable: v.is_available,
      locations: ['Pan-India'],
      suitableCargo: ['General Cargo', 'Passengers', 'Parcels'],
      images: [v.photo_url || getVehicleFallbackPhoto(v.type)],
    }));

    return [...COMMERCIAL_VEHICLES, ...mappedLive];
  }, [liveVehicles]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const minCap = Number(minCapacity) || 0;
    const maxKm = Number(maxPriceKm) || 999;

    const list = allVehicles.filter((v) => {
      if (category !== 'all' && v.category !== category) return false;
      if (onlyAvailable && !v.isAvailable) return false;
      if ((v.capacityTons || 0) < minCap) return false;
      if ((v.pricePerKm || 0) > maxKm) return false;

      if (loc) {
        const locs = (v.locations || []).join(' ').toLowerCase();
        if (!locs.includes(loc) && !locs.includes('pan-india')) return false;
      }

      if (q) {
        const haystack = [
          v.model,
          v.subType,
          v.categoryLabel,
          v.bodyType,
          ...(v.suitableCargo || []),
          ...(v.locations || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => (a.pricePerKm || 0) - (b.pricePerKm || 0));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => (b.pricePerKm || 0) - (a.pricePerKm || 0));
    }
    if (sortBy === 'cap_desc') {
      return [...list].sort((a, b) => (b.capacityTons || 0) - (a.capacityTons || 0));
    }
    return list;
  }, [allVehicles, category, searchQuery, minCapacity, locationFilter, maxPriceKm, onlyAvailable, sortBy]);

  return (
    <section className="vehicles-page-wrap">
      <div className="card">
        <div className="section-header">
          <div>
            <h2 className="section-title">Our Commercial &amp; Passenger Fleet</h2>
            <p className="section-subtitle">
              Browse Small, Medium, Heavy, and Specialized vehicles across India.
            </p>
          </div>
          <span className="fleet-badge">{filteredVehicles.length} Vehicles Found</span>
        </div>

        {/* Category Tabs */}
        <div className="filter-row" style={{ marginTop: 16 }}>
          {COMMERCIAL_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`filter-btn ${category === c.key ? 'active' : ''}`}
              onClick={() => setCategory(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Advanced Search & Filters */}
        <div className="advanced-filters-grid">
          <label className="field-label">
            Search Vehicle / Cargo
            <input
              type="text"
              placeholder="e.g. 17-foot, Reefer, Tata Ace, Crane..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>

          <label className="field-label">
            Pickup / Delivery City
            <input
              type="text"
              placeholder="e.g. Bengaluru, Mumbai, Delhi"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            />
          </label>

          <label className="field-label">
            Min. Loading Capacity
            <select value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)}>
              <option value="0">Any Capacity</option>
              <option value="0.5">0.5+ Tons (500 kg+)</option>
              <option value="1">1+ Ton</option>
              <option value="5">5+ Tons</option>
              <option value="10">10+ Tons</option>
              <option value="20">20+ Tons</option>
            </select>
          </label>

          <label className="field-label">
            Max Price: <strong>₹{maxPriceKm}/km</strong>
            <input
              type="range"
              min="10"
              max="200"
              step="5"
              value={maxPriceKm}
              onChange={(e) => setMaxPriceKm(e.target.value)}
            />
          </label>

          <label className="field-label">
            Sort By
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="default">Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="cap_desc">Capacity: High to Low</option>
            </select>
          </label>

          <label className="checkbox-inline" style={{ alignSelf: 'end', paddingBottom: 10 }}>
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
            />
            <span>Available Only</span>
          </label>
        </div>
      </div>

      {/* Vehicle Grid */}
      {filteredVehicles.length === 0 ? (
        <div className="card">
          <p>No vehicles match your current filters. Try clearing some filters.</p>
        </div>
      ) : (
        <div className="grid-4">
          {filteredVehicles.map((v) => (
            <article key={v.id} className="vehicle-mini-card">
              <img
                src={v.images?.[0] || getVehicleFallbackPhoto(v.backendType || 'lorry')}
                alt={v.model}
                className="vehicle-mini-img"
                loading="lazy"
              />
              <div className="vehicle-mini-body">
                <div className="vehicle-top">
                  <span className="fleet-badge">{v.categoryLabel}</span>
                  <span className={`avail-badge ${v.isAvailable ? 'yes' : 'no'}`}>
                    {v.isAvailable ? 'Available' : 'Booked'}
                  </span>
                </div>
                <h3 className="vehicle-mini-title">{v.model}</h3>
                <p className="vehicle-mini-cap">
                  <strong>Capacity:</strong> {v.capacityLabel}
                </p>
                {v.dimensions && (
                  <p className="vehicle-mini-cap">
                    <strong>Size:</strong> {v.dimensions}
                  </p>
                )}
                <div className="fleet-price">
                  {formatINR(v.pricePerKm)}/km • {formatINR(v.pricePerDay)}/day
                </div>
                <div className="card-btn-row">
                  <button
                    type="button"
                    className="btn-secondary-outline"
                    onClick={() => onViewDetails(v)}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    className="btn-accent"
                    onClick={() => onBookVehicle(v)}
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
