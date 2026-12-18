import { useEffect, useState } from 'react';
import {
  cancelCustomerBooking,
  simulateBookingGps,
  trackBooking,
} from '../api/client';
import { formatINR, getVehicleTypeLabel } from '../utils/format';
import InvoiceModal from './InvoiceModal';
import PaymentModal from './PaymentModal';

const DELIVERY_STAGES = [
  { key: 'pending', label: 'Booked' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'completed', label: 'Completed' },
];

export default function TrackBookingPage({ initialLookup = null }) {
  const [bookingCode, setBookingCode] = useState(initialLookup?.code || '');
  const [mobile, setMobile] = useState(initialLookup?.mobile || '');
  const [loading, setLoading] = useState(false);
  const [simulatingGps, setSimulatingGps] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);
  const [actionMessage, setActionMessage] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);
  const [showPayment, setShowPayment] = useState(false);

  async function runLookup(codeVal, mobileVal) {
    setError('');
    setActionMessage('');
    setLoading(true);
    try {
      const res = await trackBooking(codeVal, mobileVal);
      setBooking(res.booking);
    } catch (err) {
      setBooking(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialLookup?.code && initialLookup?.mobile) {
      setBookingCode(initialLookup.code);
      setMobile(initialLookup.mobile);
      runLookup(initialLookup.code, initialLookup.mobile);
    }
  }, [initialLookup]);

  function handleShowDemoModel() {
    setError('');
    setActionMessage('Showing Live Tracking Demonstration Model (Sample Data).');
    setBooking({
      bookingCode: 'BK-DEMO-2026',
      trackingId: 'TRK-DEMO-884210',
      invoiceNumber: 'INV-DEMO-2026',
      status: 'in_transit',
      vehicleType: 'lorry',
      vehicleModel: '17-Foot Eicher Pro 2059 (Closed Container)',
      registrationNumber: 'KA01TR8842',
      customerName: 'Demo Customer',
      customerMobile: '9876543210',
      pickupLocation: 'Peenya Industrial Area, Bengaluru',
      dropLocation: 'SIPCO Industrial Park, Hosur',
      startTimeIST: '18 Dec 2026, 09:30 AM IST',
      endTimeIST: '18 Dec 2026, 02:30 PM IST',
      estimatedKm: 52,
      estimatedFareInr: 2368,
      paymentStatus: 'paid',
      withDriver: true,
      driverName: 'Ramesh Kumar',
      driverMobile: '+91 98450 11223',
      gpsProgressPercent: 68,
      gpsLocationName: 'Attibele Toll Plaza, NH-44',
      gpsSpeedKmh: 58,
      gpsLat: 12.7823,
      gpsLng: 77.7702,
      gpsUpdatedAtIST: '18 Dec 2026, 11:04 AM IST',
      trackingEvents: [
        {
          id: 1,
          status: 'pending',
          locationName: 'TRANSOVA Control Tower',
          note: 'Booking confirmed & slot locked.',
          createdAtIST: '18 Dec 2026, 08:45 AM IST',
        },
        {
          id: 2,
          status: 'accepted',
          locationName: 'Bengaluru Dispatch Hub',
          note: 'Driver Ramesh Kumar assigned (KA01TR8842).',
          createdAtIST: '18 Dec 2026, 09:00 AM IST',
        },
        {
          id: 3,
          status: 'dispatched',
          locationName: 'Peenya Industrial Area, Bengaluru',
          note: 'Cargo loaded & sealed. Departed pickup point.',
          createdAtIST: '18 Dec 2026, 09:35 AM IST',
        },
        {
          id: 4,
          status: 'in_transit',
          locationName: 'Attibele Toll Plaza, NH-44',
          note: 'Moving smoothly at 58 km/h. ETA: 12:15 PM IST.',
          createdAtIST: '18 Dec 2026, 11:04 AM IST',
        },
      ],
    });
  }

  async function handleSearch(e) {
    e.preventDefault();
    await runLookup(bookingCode, mobile);
  }

  async function handleSimulateGps() {
    if (!booking) return;
    setSimulatingGps(true);
    setError('');
    try {
      await simulateBookingGps(booking.bookingCode, mobile || booking.customerMobile);
      await runLookup(booking.bookingCode, mobile || booking.customerMobile);
    } catch (err) {
      setError(err.message);
    } finally {
      setSimulatingGps(false);
    }
  }

  async function handleCancel() {
    if (!booking) return;
    setError('');
    setActionMessage('');
    setLoading(true);
    try {
      const res = await cancelCustomerBooking(booking.bookingCode, mobile);
      setBooking({ ...booking, status: res.status });
      setActionMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const canCancel = booking && ['pending', 'accepted'].includes(booking.status);
  const currentStageIndex = booking
    ? DELIVERY_STAGES.findIndex((s) => s.key === booking.status)
    : -1;

  const osmEmbedUrl = booking?.gps
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${booking.gps.lng - 0.03}%2C${
        booking.gps.lat - 0.02
      }%2C${booking.gps.lng + 0.03}%2C${booking.gps.lat + 0.02}&layer=mapnik&marker=${
        booking.gps.lat
      }%2C${booking.gps.lng}`
    : '';

  return (
    <div className="home-stack">
      <div className="card">
        <h2 className="section-title">Live GPS Tracking &amp; Delivery Status</h2>
        <p style={{ color: '#475569', marginTop: 0 }}>
          Enter your <strong>Booking ID</strong> (e.g. <code>BK-...</code>) or{' '}
          <strong>Tracking ID</strong> (e.g. <code>TRK-...</code>) along with your
          registered 10-digit mobile number.
        </p>

        <form onSubmit={handleSearch} className="form-grid" style={{ marginBottom: 12 }}>
          <div className="field">
            <label htmlFor="trackCode">Booking ID or Tracking ID *</label>
            <input
              id="trackCode"
              type="text"
              placeholder="e.g. TRK-20261215-123456 or BK-..."
              value={bookingCode}
              onChange={(e) => setBookingCode(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="trackMobile">Registered Mobile Number *</label>
            <input
              id="trackMobile"
              type="tel"
              placeholder="e.g. 9876543210"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              required
            />
          </div>
          <div className="field full" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="btn-accent" disabled={loading}>
              {loading ? 'Locating Vehicle...' : 'Track Live Status & GPS'}
            </button>
            <button
              type="button"
              className="btn-secondary-outline"
              onClick={handleShowDemoModel}
            >
              Preview Live Tracking Model (Demo)
            </button>
          </div>
        </form>

        {error && <div className="alert alert-error">{error}</div>}
        {actionMessage && <div className="alert alert-success">{actionMessage}</div>}
      </div>

      {booking && (
        <>
          {/* Live GPS & Progress */}
          <div className="card">
            <div className="owner-header">
              <div>
                <h3 className="section-title" style={{ marginBottom: 4, border: 'none', padding: 0 }}>
                  Live GPS Telemetry — {booking.trackingId}
                </h3>
                <span className="vehicle-meta">
                  Booking ID: <strong>{booking.bookingCode}</strong> • Updated:{' '}
                  {booking.gps?.updatedAtIST}
                </span>
              </div>
              <span className={`booking-status-badge status-${booking.status}`}>
                {booking.status.replace(/_/g, ' ')}
              </span>
            </div>

            {!['rejected', 'cancelled'].includes(booking.status) && (
              <div className="stage-stepper">
                {DELIVERY_STAGES.map((st, idx) => (
                  <div
                    key={st.key}
                    className={`stage-step ${
                      idx <= currentStageIndex ? 'done' : ''
                    } ${idx === currentStageIndex ? 'current' : ''}`}
                  >
                    <div className="stage-dot">{idx <= currentStageIndex ? '✓' : idx + 1}</div>
                    <span>{st.label}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="gps-layout">
              <div className="gps-telemetry-box">
                <div className="gps-progress-bar">
                  <div
                    className="gps-progress-fill"
                    style={{ width: `${booking.gps?.progressPercent || 0}%` }}
                  />
                </div>
                <div className="gps-stats">
                  <div>
                    <span className="vehicle-meta">Current Location</span>
                    <div style={{ fontWeight: 700 }}>{booking.gps?.locationName}</div>
                  </div>
                  <div>
                    <span className="vehicle-meta">Coordinates</span>
                    <div style={{ fontWeight: 700 }}>
                      {booking.gps?.lat}, {booking.gps?.lng}
                    </div>
                  </div>
                  <div>
                    <span className="vehicle-meta">Speed / Progress</span>
                    <div style={{ fontWeight: 700 }}>
                      {booking.gps?.speedKmh} km/h • {booking.gps?.progressPercent}%
                    </div>
                  </div>
                </div>

                {!['completed', 'rejected', 'cancelled'].includes(booking.status) && (
                  <button
                    type="button"
                    className="btn btn-blue"
                    style={{ marginTop: 12, width: '100%' }}
                    onClick={handleSimulateGps}
                    disabled={simulatingGps}
                  >
                    {simulatingGps ? 'Pinging Vehicle GPS...' : 'Refresh / Simulate Live GPS Ping'}
                  </button>
                )}
              </div>

              <div className="gps-map-frame">
                <iframe
                  title="Live GPS Vehicle Map"
                  src={osmEmbedUrl}
                  loading="lazy"
                />
              </div>
            </div>
          </div>

          {/* Summary, Actions & Delivery Timeline */}
          <div className="card">
            <h3 className="section-title">Trip Details, Payment &amp; Timeline</h3>
            <table className="summary-table">
              <tbody>
                <tr>
                  <td>Vehicle</td>
                  <td>
                    {getVehicleTypeLabel(booking.vehicleType)} — {booking.vehicleModel} (
                    {booking.registrationNumber})
                  </td>
                </tr>
                <tr>
                  <td>Route</td>
                  <td>
                    {booking.pickupLocation} → {booking.dropLocation} ({booking.estimatedKm} km)
                  </td>
                </tr>
                <tr>
                  <td>Schedule (IST)</td>
                  <td>
                    {booking.startTimeIST} to {booking.endTimeIST}
                  </td>
                </tr>
                <tr>
                  <td>Estimated Fare</td>
                  <td>
                    <strong style={{ color: '#ea580c' }}>
                      {formatINR(booking.estimatedFareInr)}
                    </strong>{' '}
                    <span
                      className={`status-chip ${
                        booking.paymentStatus === 'paid' ? 'status-sent' : 'status-pending'
                      }`}
                    >
                      {booking.paymentStatus === 'paid'
                        ? `Paid (${booking.paymentMethod})`
                        : booking.paymentStatus === 'cod_pending'
                          ? 'COD'
                          : 'Unpaid'}
                    </span>
                  </td>
                </tr>
                {booking.driver && (
                  <tr>
                    <td>Assigned Driver</td>
                    <td>
                      {booking.driver.name} (
                      <a href={`tel:${booking.driver.mobile}`}>{booking.driver.mobile}</a>)
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="hero-actions" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowInvoice(true)}
              >
                View / Print Tax Invoice
              </button>
              {booking.paymentStatus === 'unpaid' &&
                !['rejected', 'cancelled'].includes(booking.status) && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: 'auto' }}
                    onClick={() => setShowPayment(true)}
                  >
                    Pay {formatINR(booking.estimatedFareInr)} Now
                  </button>
                )}
              {canCancel && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleCancel}
                  disabled={loading}
                >
                  Cancel Booking
                </button>
              )}
            </div>

            {booking.events?.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <h4 style={{ marginBottom: 10, color: '#0a2e52' }}>
                  Delivery Status Timeline (IST)
                </h4>
                <div className="timeline-list">
                  {[...booking.events].reverse().map((ev) => (
                    <div key={ev.id} className="timeline-item">
                      <div className="timeline-dot" />
                      <div>
                        <div>
                          <strong style={{ textTransform: 'uppercase', color: '#0f4c81' }}>
                            {ev.status.replace(/_/g, ' ')}
                          </strong>{' '}
                          • <span className="vehicle-meta">{ev.timeIST}</span>
                        </div>
                        <div style={{ fontSize: '0.9rem' }}>
                          {ev.locationName} — {ev.note}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {showInvoice && booking && (
        <InvoiceModal
          bookingCode={booking.bookingCode}
          onClose={() => setShowInvoice(false)}
        />
      )}

      {showPayment && booking && (
        <PaymentModal
          bookingCode={booking.bookingCode}
          amountInr={booking.estimatedFareInr}
          onClose={() => setShowPayment(false)}
          onSuccess={(payment) => {
            setShowPayment(false);
            setBooking({
              ...booking,
              paymentStatus: payment.paymentStatus,
              paymentMethod: payment.paymentMethod,
            });
          }}
        />
      )}
    </div>
  );
}
