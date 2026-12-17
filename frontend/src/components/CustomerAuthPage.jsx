import { useEffect, useState } from 'react';
import {
  customerLogin,
  customerRegister,
  fetchMyBookings,
} from '../api/client';
import { formatINR, getVehicleTypeLabel } from '../utils/format';
import InvoiceModal from './InvoiceModal';
import PaymentModal from './PaymentModal';

export default function CustomerAuthPage({
  customer,
  customerToken,
  onAuthSuccess,
  onLogout,
  onTrackBooking,
  onNavigate,
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [myBookings, setMyBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [invoiceCode, setInvoiceCode] = useState('');
  const [payBooking, setPayBooking] = useState(null);

  function loadBookings() {
    if (!customerToken) return;
    setLoadingBookings(true);
    fetchMyBookings(customerToken)
      .then((res) => setMyBookings(res.bookings || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoadingBookings(false));
  }

  useEffect(() => {
    if (customerToken) {
      loadBookings();
    }
  }, [customerToken]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await customerLogin(identifier, password);
      onAuthSuccess(res.token, res.customer);
      setPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await customerRegister({ name, mobile, email, address, password });
      onAuthSuccess(res.token, res.customer);
      setPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (customer && customerToken) {
    return (
      <div className="home-stack">
        <section className="card">
          <div className="owner-header">
            <div>
              <h2 className="section-title" style={{ marginBottom: 4, border: 'none', padding: 0 }}>
                Welcome, {customer.name}
              </h2>
              <span className="vehicle-meta">
                {customer.mobile} • {customer.email} • {customer.address}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: 'auto' }}
                onClick={() => onNavigate('book')}
              >
                New Booking
              </button>
              <button type="button" className="btn btn-outline" onClick={loadBookings}>
                Refresh
              </button>
              <button type="button" className="btn btn-danger" onClick={onLogout}>
                Logout
              </button>
            </div>
          </div>
        </section>

        <section className="card">
          <h3 className="section-title">My Bookings, Tracking &amp; Invoices</h3>
          {error && <div className="alert alert-error">{error}</div>}
          {loadingBookings ? (
            <p>Loading your bookings...</p>
          ) : myBookings.length === 0 ? (
            <p>
              You have no bookings yet.{' '}
              <button
                type="button"
                className="btn btn-blue"
                onClick={() => onNavigate('book')}
              >
                Book Your First Vehicle
              </button>
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {myBookings.map((b) => (
                <div key={b.bookingCode} className="admin-booking-card">
                  <div className="admin-booking-top">
                    <div>
                      <strong style={{ color: '#0a2e52' }}>{b.bookingCode}</strong> •{' '}
                      <span className="vehicle-meta">
                        Tracking ID: <strong>{b.trackingId}</strong>
                      </span>{' '}
                      <span className={`booking-status-badge status-${b.status}`}>
                        {b.status.replace(/_/g, ' ')}
                      </span>{' '}
                      <span
                        className={`status-chip ${
                          b.paymentStatus === 'paid' ? 'status-sent' : 'status-pending'
                        }`}
                      >
                        {b.paymentStatus === 'paid'
                          ? `Paid (${b.paymentMethod})`
                          : b.paymentStatus === 'cod_pending'
                            ? 'COD'
                            : 'Unpaid'}
                      </span>
                    </div>
                    <strong style={{ color: '#ea580c', fontSize: '1.1rem' }}>
                      {formatINR(b.estimatedFareInr)}
                    </strong>
                  </div>

                  <div className="admin-booking-grid">
                    <div>
                      <strong>Vehicle:</strong> {getVehicleTypeLabel(b.vehicleType)} —{' '}
                      {b.vehicleModel} ({b.registrationNumber})
                    </div>
                    <div>
                      <strong>Route:</strong> {b.pickupLocation} → {b.dropLocation}
                    </div>
                    <div>
                      <strong>Schedule (IST):</strong> {b.startTimeIST} to {b.endTimeIST}
                    </div>
                    <div>
                      <strong>Live GPS:</strong> {b.gps.locationName} ({b.gps.progressPercent}%)
                    </div>
                  </div>

                  <div className="admin-booking-actions">
                    <button
                      type="button"
                      className="btn btn-blue"
                      onClick={() => onTrackBooking(b.trackingId, customer.mobile)}
                    >
                      Track Live GPS
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setInvoiceCode(b.bookingCode)}
                    >
                      View / Print Invoice
                    </button>
                    {b.paymentStatus === 'unpaid' &&
                      !['rejected', 'cancelled'].includes(b.status) && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ width: 'auto' }}
                          onClick={() => setPayBooking(b)}
                        >
                          Pay {formatINR(b.estimatedFareInr)}
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {invoiceCode && (
          <InvoiceModal bookingCode={invoiceCode} onClose={() => setInvoiceCode('')} />
        )}
        {payBooking && (
          <PaymentModal
            bookingCode={payBooking.bookingCode}
            amountInr={payBooking.estimatedFareInr}
            onClose={() => setPayBooking(null)}
            onSuccess={() => {
              setPayBooking(null);
              loadBookings();
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="card" style={{ maxWidth: 540, margin: '12px auto' }}>
      <h2 className="section-title">
        {mode === 'login' ? 'Customer Login' : 'Customer Registration'}
      </h2>

      <div className="filter-row">
        <button
          type="button"
          className={`filter-btn ${mode === 'login' ? 'active' : ''}`}
          onClick={() => {
            setMode('login');
            setError('');
          }}
        >
          Login
        </button>
        <button
          type="button"
          className={`filter-btn ${mode === 'register' ? 'active' : ''}`}
          onClick={() => {
            setMode('register');
            setError('');
          }}
        >
          Register New Account
        </button>
      </div>

      {mode === 'login' ? (
        <form onSubmit={handleLogin} className="form-grid">
          <div className="field full">
            <label htmlFor="custLoginId">Email or 10-digit Mobile *</label>
            <input
              id="custLoginId"
              type="text"
              placeholder="e.g. aarav@example.com or 9876543210"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>
          <div className="field full">
            <label htmlFor="custLoginPass">Password *</label>
            <input
              id="custLoginPass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && (
            <div className="field full">
              <div className="alert alert-error">{error}</div>
            </div>
          )}
          <div className="field full">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Logging In...' : 'Login to My Account'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleRegister} className="form-grid">
          <div className="field">
            <label htmlFor="regName">Full Name *</label>
            <input
              id="regName"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="regMobile">Mobile Number (10-digit) *</label>
            <input
              id="regMobile"
              type="tel"
              placeholder="9876543210"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              required
            />
          </div>
          <div className="field full">
            <label htmlFor="regEmail">Email Address *</label>
            <input
              id="regEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field full">
            <label htmlFor="regAddr">Address *</label>
            <textarea
              id="regAddr"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </div>
          <div className="field full">
            <label htmlFor="regPass">Password (min 6 characters) *</label>
            <input
              id="regPass"
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && (
            <div className="field full">
              <div className="alert alert-error">{error}</div>
            </div>
          )}
          <div className="field full">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Customer Account'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
