import { useEffect, useState } from 'react';
import {
  adminLogin,
  assignBookingDriver,
  createAdminDriver,
  createAdminVehicle,
  deleteAdminVehicle,
  fetchAdminBookings,
  fetchAdminDrivers,
  fetchAdminSummary,
  fetchVehicles,
  retryBookingNotifications,
  updateAdminBookingGps,
  updateAdminVehicle,
  updateBookingStatus,
} from '../api/client';
import { formatINR, getVehicleTypeLabel } from '../utils/format';
import InvoiceModal from './InvoiceModal';

const STORAGE_KEY = 'logistics_admin_token';

const NEXT_STAGE_BUTTONS = {
  pending: [
    { status: 'accepted', label: 'Accept', cls: 'btn-blue' },
    { status: 'rejected', label: 'Reject', cls: 'btn-danger' },
  ],
  accepted: [{ status: 'dispatched', label: 'Dispatch Vehicle', cls: 'btn-blue' }],
  dispatched: [{ status: 'in_transit', label: 'Mark In Transit', cls: 'btn-blue' }],
  in_transit: [
    { status: 'out_for_delivery', label: 'Out for Delivery', cls: 'btn-blue' },
  ],
  out_for_delivery: [
    { status: 'completed', label: 'Mark Completed', cls: 'btn-primary' },
  ],
};

export default function OwnerDashboard() {
  const [token, setToken] = useState(() => sessionStorage.getItem(STORAGE_KEY) || '');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState('bookings');
  const [summary, setSummary] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [failedOnly, setFailedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // GPS inline editor & invoice modal
  const [gpsEditId, setGpsEditId] = useState(null);
  const [gpsLocation, setGpsLocation] = useState('');
  const [gpsSpeed, setGpsSpeed] = useState('45');
  const [gpsProgress, setGpsProgress] = useState('60');
  const [gpsNote, setGpsNote] = useState('');
  const [invoiceCode, setInvoiceCode] = useState('');

  // Add vehicle
  const [newVehicle, setNewVehicle] = useState({
    type: 'car',
    model: '',
    registrationNumber: '',
    capacityLabel: '',
    seatCapacity: '4',
    loadCapacityKg: '200',
    pricePerKm: '15',
    pricePerDay: '2000',
    driverDailyRate: '600',
    photoUrl: '',
  });

  // Edit vehicle price
  const [editingVehicleId, setEditingVehicleId] = useState(null);
  const [editPricePerKm, setEditPricePerKm] = useState('');
  const [editPricePerDay, setEditPricePerDay] = useState('');

  // Add driver
  const [newDriver, setNewDriver] = useState({
    name: '',
    mobile: '',
    licenseNumber: '',
  });

  async function loadDashboardData(activeToken = token) {
    if (!activeToken) return;
    setLoadingData(true);
    setErrorMsg('');
    try {
      const [sumRes, bookRes, vehRes, drvRes] = await Promise.all([
        fetchAdminSummary(activeToken),
        fetchAdminBookings(activeToken, {
          status: statusFilter,
          type: typeFilter,
          failedOnly,
          search: searchQuery,
        }),
        fetchVehicles('all'),
        fetchAdminDrivers(activeToken),
      ]);
      setSummary(sumRes.summary);
      setBookings(bookRes.bookings || []);
      setVehicles(vehRes.vehicles || []);
      setDrivers(drvRes.drivers || []);
    } catch (err) {
      if (err.status === 401) {
        sessionStorage.removeItem(STORAGE_KEY);
        setToken('');
      }
      setErrorMsg(err.message);
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (token) {
      loadDashboardData(token);
    }
  }, [token, statusFilter, typeFilter, failedOnly]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await adminLogin(password);
      sessionStorage.setItem(STORAGE_KEY, res.token);
      setToken(res.token);
      setPassword('');
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(STORAGE_KEY);
    setToken('');
  }

  async function handleStatusChange(bookingId, status) {
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await updateBookingStatus(token, bookingId, status);
      setFeedback(res.message);
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveGpsUpdate(bookingId) {
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await updateAdminBookingGps(token, bookingId, {
        locationName: gpsLocation,
        speedKmh: Number(gpsSpeed),
        progressPercent: Number(gpsProgress),
        note: gpsNote || `GPS updated to ${gpsLocation}`,
      });
      setFeedback(res.message);
      setGpsEditId(null);
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleDriverAssign(bookingId, driverId) {
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await assignBookingDriver(token, bookingId, driverId);
      setFeedback(res.message);
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleRetryNotifications(bookingId) {
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await retryBookingNotifications(token, bookingId);
      setFeedback(
        `Notification retry finished — Email: ${res.result.ownerEmail}, WhatsApp: ${res.result.ownerWhatsApp}`
      );
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleAddVehicle(e) {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');
    try {
      await createAdminVehicle(token, {
        ...newVehicle,
        seatCapacity: Number(newVehicle.seatCapacity),
        loadCapacityKg: Number(newVehicle.loadCapacityKg),
        pricePerKm: Number(newVehicle.pricePerKm),
        pricePerDay: Number(newVehicle.pricePerDay),
        driverDailyRate: Number(newVehicle.driverDailyRate),
      });
      setFeedback('New vehicle added to fleet.');
      setNewVehicle({
        type: 'car',
        model: '',
        registrationNumber: '',
        capacityLabel: '',
        seatCapacity: '4',
        loadCapacityKg: '200',
        pricePerKm: '15',
        pricePerDay: '2000',
        driverDailyRate: '600',
        photoUrl: '',
      });
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleToggleVehicleAvail(v) {
    setFeedback('');
    setErrorMsg('');
    try {
      await updateAdminVehicle(token, v.id, { isAvailable: !v.is_available });
      setFeedback(`${v.model} marked ${!v.is_available ? 'Available' : 'Unavailable'}.`);
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveVehiclePrice(v) {
    setFeedback('');
    setErrorMsg('');
    const km = Number(editPricePerKm);
    const day = Number(editPricePerDay);
    if (!Number.isFinite(km) || km <= 0 || !Number.isFinite(day) || day <= 0) {
      setErrorMsg('Please enter valid prices greater than ₹0.');
      return;
    }
    try {
      await updateAdminVehicle(token, v.id, {
        pricePerKm: km,
        pricePerDay: day,
      });
      setEditingVehicleId(null);
      setFeedback(`Updated prices for ${v.model}.`);
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleDeleteVehicle(v) {
    setFeedback('');
    setErrorMsg('');
    try {
      await deleteAdminVehicle(token, v.id);
      setFeedback(`Removed ${v.model}.`);
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleAddDriver(e) {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');
    try {
      await createAdminDriver(token, newDriver);
      setFeedback('Driver added.');
      setNewDriver({ name: '', mobile: '', licenseNumber: '' });
      await loadDashboardData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  if (!token) {
    return (
      <div className="card" style={{ maxWidth: 460, margin: '24px auto' }}>
        <h2 className="section-title">Admin Dashboard Login</h2>
        <p style={{ color: '#475569', marginTop: 0 }}>
          Enter the admin password configured in <code>backend/.env</code> (
          <code>OWNER_DASHBOARD_PASSWORD</code>).
        </p>
        <form onSubmit={handleLogin} className="field">
          <label htmlFor="ownerPassword">Admin Password *</label>
          <input
            id="ownerPassword"
            type="password"
            placeholder="Enter admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {loginError && <div className="alert alert-error">{loginError}</div>}
          <button
            type="submit"
            className="btn btn-primary"
            style={{ marginTop: 10 }}
            disabled={loggingIn}
          >
            {loggingIn ? 'Signing In...' : 'Login to Admin Dashboard'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div>
      {/* Top Summary Bar */}
      <div className="card">
        <div className="owner-header">
          <div>
            <h2 className="section-title" style={{ marginBottom: 4, border: 'none', padding: 0 }}>
              Admin Dashboard (IST)
            </h2>
            <span style={{ fontSize: '0.88rem', color: '#64748b' }}>
              Manage bookings, live GPS tracking, fleet pricing, drivers &amp; notifications
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline" onClick={() => loadDashboardData()}>
              Refresh
            </button>
            <button type="button" className="btn btn-danger" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>

        {summary && (
          <div className="stats-grid">
            <div className="stat-box">
              <div className="stat-label">Today&apos;s Bookings (IST)</div>
              <div className="stat-val">{summary.todayBookings}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Today&apos;s Earnings</div>
              <div className="stat-val orange">{formatINR(summary.todayEarningsInr)}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Monthly Bookings</div>
              <div className="stat-val">{summary.monthBookings}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Monthly Earnings</div>
              <div className="stat-val orange">{formatINR(summary.monthEarningsInr)}</div>
            </div>
          </div>
        )}

        {summary && summary.failedNotificationsCount > 0 && (
          <div
            className="alert alert-error"
            style={{
              marginTop: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <span>
              <strong>Alert:</strong> {summary.failedNotificationsCount} booking(s) have failed
              Email or WhatsApp notifications!
            </span>
            <button
              type="button"
              className="btn btn-blue"
              style={{ minHeight: 38, padding: '6px 14px' }}
              onClick={() => {
                setTab('bookings');
                setFailedOnly(true);
              }}
            >
              Show Flagged Bookings
            </button>
          </div>
        )}

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {errorMsg && <div className="alert alert-error">{errorMsg}</div>}
      </div>

      {/* Dashboard Tabs */}
      <div className="filter-row">
        <button
          type="button"
          className={`filter-btn ${tab === 'bookings' ? 'active' : ''}`}
          onClick={() => setTab('bookings')}
        >
          Bookings ({bookings.length})
        </button>
        <button
          type="button"
          className={`filter-btn ${tab === 'vehicles' ? 'active' : ''}`}
          onClick={() => setTab('vehicles')}
        >
          Vehicles &amp; Prices ({vehicles.length})
        </button>
        <button
          type="button"
          className={`filter-btn ${tab === 'drivers' ? 'active' : ''}`}
          onClick={() => setTab('drivers')}
        >
          Drivers ({drivers.length})
        </button>
      </div>

      {/* TAB 1: BOOKINGS */}
      {tab === 'bookings' && (
        <section className="card">
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <form
              className="field"
              onSubmit={(e) => {
                e.preventDefault();
                loadDashboardData();
              }}
            >
              <label htmlFor="ownerSearch">
                Search (Booking ID, Tracking ID, Name, Mobile, Reg No)
              </label>
              <div className="otp-row">
                <input
                  id="ownerSearch"
                  type="text"
                  placeholder="Search bookings..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="btn btn-blue">
                  Search
                </button>
              </div>
            </form>

            <div className="field">
              <label>Filter by Status &amp; Type</label>
              <div className="otp-row">
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="in_transit">In Transit</option>
                  <option value="out_for_delivery">Out for Delivery</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="all">All Vehicles</option>
                  <option value="bike">Bike</option>
                  <option value="car">Car</option>
                  <option value="bus">Bus</option>
                  <option value="lorry">Lorry</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                style={{ width: 20, minHeight: 20 }}
                checked={failedOnly}
                onChange={(e) => setFailedOnly(e.target.checked)}
              />
              Show only bookings with failed admin notifications
            </label>
          </div>

          {loadingData ? (
            <p>Loading bookings...</p>
          ) : bookings.length === 0 ? (
            <p>No bookings match the selected filters.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {bookings.map((b) => {
                const hasNotifFailure =
                  b.email_notification_status === 'failed' ||
                  b.whatsapp_notification_status === 'failed';
                const stageActions = NEXT_STAGE_BUTTONS[b.status] || [];
                const isGpsEditing = gpsEditId === b.id;

                return (
                  <div
                    key={b.id}
                    className={`admin-booking-card ${hasNotifFailure ? 'flagged' : ''}`}
                  >
                    <div className="admin-booking-top">
                      <div>
                        <strong style={{ fontSize: '1.05rem', color: '#0a2e52' }}>
                          {b.booking_code}
                        </strong>{' '}
                        <span className="vehicle-meta">
                          • Track: <strong>{b.tracking_id || b.booking_code}</strong>
                        </span>{' '}
                        <span className={`booking-status-badge status-${b.status}`}>
                          {b.status.replace(/_/g, ' ')}
                        </span>{' '}
                        <span
                          className={`status-chip ${
                            b.payment_status === 'paid' ? 'status-sent' : 'status-pending'
                          }`}
                        >
                          {b.payment_status === 'paid'
                            ? `Paid (${b.payment_method})`
                            : b.payment_status === 'cod_pending'
                              ? 'COD'
                              : 'Unpaid'}
                        </span>
                        <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
                          Booked: {b.bookedAtIST}
                        </div>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#ea580c' }}>
                        {formatINR(b.estimated_fare_inr)}
                      </div>
                    </div>

                    <div className="admin-booking-grid">
                      <div>
                        <strong>Customer:</strong> {b.customer_name} (
                        <a href={`tel:${b.customer_mobile}`}>{b.customer_mobile}</a>)
                        <div className="vehicle-meta">
                          {b.customer_email} • {b.customer_address}
                        </div>
                      </div>
                      <div>
                        <strong>Vehicle:</strong> {getVehicleTypeLabel(b.vehicle_type)} —{' '}
                        {b.vehicle_model} ({b.registration_number})
                        <div className="vehicle-meta">
                          {b.with_driver ? 'With Driver' : 'Without Driver'} •{' '}
                          {b.passengers_count
                            ? `${b.passengers_count} passengers`
                            : `${b.goods_type} (${b.goods_weight_kg} kg)`}
                        </div>
                      </div>
                      <div>
                        <strong>Route &amp; GPS:</strong> {b.pickup_location} → {b.drop_location}
                        <div className="vehicle-meta">
                          {b.startTimeIST} to {b.endTimeIST} ({b.estimated_km} km)
                        </div>
                        <div className="vehicle-meta">
                          GPS: {b.gps_location_name || b.pickup_location} (
                          {b.gps_progress_percent || 0}%)
                        </div>
                      </div>
                      <div>
                        <strong>Admin Alerts:</strong>{' '}
                        <span className={`status-chip status-${b.email_notification_status}`}>
                          Email: {b.email_notification_status}
                        </span>{' '}
                        <span className={`status-chip status-${b.whatsapp_notification_status}`}>
                          WhatsApp: {b.whatsapp_notification_status}
                        </span>
                        {b.last_notification_error && (
                          <div className="field-error" style={{ marginTop: 4 }}>
                            {b.last_notification_error}
                          </div>
                        )}
                      </div>
                    </div>

                    {b.notes && (
                      <div style={{ fontSize: '0.88rem', marginTop: 6 }}>
                        <strong>Notes:</strong> {b.notes}
                      </div>
                    )}

                    <div className="admin-booking-actions">
                      <select
                        value={b.assigned_driver_id || ''}
                        onChange={(e) => handleDriverAssign(b.id, e.target.value)}
                        style={{ maxWidth: 230 }}
                      >
                        <option value="">-- Assign Driver --</option>
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.mobile})
                          </option>
                        ))}
                      </select>

                      {stageActions.map((act) => (
                        <button
                          key={act.status}
                          type="button"
                          className={`btn ${act.cls}`}
                          style={{ width: 'auto' }}
                          onClick={() => handleStatusChange(b.id, act.status)}
                        >
                          {act.label}
                        </button>
                      ))}

                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => {
                          if (isGpsEditing) {
                            setGpsEditId(null);
                          } else {
                            setGpsEditId(b.id);
                            setGpsLocation(b.gps_location_name || b.pickup_location);
                            setGpsSpeed(String(b.gps_speed_kmh || 45));
                            setGpsProgress(String(b.gps_progress_percent || 50));
                            setGpsNote('');
                          }
                        }}
                      >
                        {isGpsEditing ? 'Close GPS' : 'Update GPS'}
                      </button>

                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setInvoiceCode(b.booking_code)}
                      >
                        Invoice
                      </button>

                      {hasNotifFailure && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => handleRetryNotifications(b.id)}
                        >
                          Retry Notification
                        </button>
                      )}
                    </div>

                    {isGpsEditing && (
                      <div className="gps-edit-panel">
                        <div className="form-grid">
                          <div className="field">
                            <label>Current GPS Location</label>
                            <input
                              type="text"
                              value={gpsLocation}
                              onChange={(e) => setGpsLocation(e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Speed (km/h) &amp; Progress (%)</label>
                            <div className="otp-row">
                              <input
                                type="number"
                                value={gpsSpeed}
                                onChange={(e) => setGpsSpeed(e.target.value)}
                                placeholder="km/h"
                              />
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={gpsProgress}
                                onChange={(e) => setGpsProgress(e.target.value)}
                                placeholder="%"
                              />
                            </div>
                          </div>
                          <div className="field full">
                            <label>Checkpoint Note</label>
                            <input
                              type="text"
                              placeholder="e.g. Crossed Silk Board Toll Plaza"
                              value={gpsNote}
                              onChange={(e) => setGpsNote(e.target.value)}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-blue"
                          style={{ marginTop: 10 }}
                          onClick={() => handleSaveGpsUpdate(b.id)}
                        >
                          Save Live GPS Checkpoint
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: VEHICLES & PRICES */}
      {tab === 'vehicles' && (
        <div>
          <section className="card">
            <h3 className="section-title">Add New Vehicle</h3>
            <form onSubmit={handleAddVehicle} className="form-grid">
              <div className="field">
                <label>Type *</label>
                <select
                  value={newVehicle.type}
                  onChange={(e) => setNewVehicle({ ...newVehicle, type: e.target.value })}
                >
                  <option value="bike">Bike</option>
                  <option value="car">Car</option>
                  <option value="bus">Bus</option>
                  <option value="lorry">Lorry</option>
                </select>
              </div>
              <div className="field">
                <label>Model *</label>
                <input
                  type="text"
                  placeholder="e.g. Tata 407"
                  value={newVehicle.model}
                  onChange={(e) => setNewVehicle({ ...newVehicle, model: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Registration Number *</label>
                <input
                  type="text"
                  placeholder="e.g. KA01XY9988"
                  value={newVehicle.registrationNumber}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, registrationNumber: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field">
                <label>Capacity Label *</label>
                <input
                  type="text"
                  placeholder="e.g. 2.5 Ton / 4 Seats"
                  value={newVehicle.capacityLabel}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, capacityLabel: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field">
                <label>Seat Capacity</label>
                <input
                  type="number"
                  value={newVehicle.seatCapacity}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, seatCapacity: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Load Capacity (kg)</label>
                <input
                  type="number"
                  value={newVehicle.loadCapacityKg}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, loadCapacityKg: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Price per km (₹) *</label>
                <input
                  type="number"
                  value={newVehicle.pricePerKm}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, pricePerKm: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field">
                <label>Price per day (₹) *</label>
                <input
                  type="number"
                  value={newVehicle.pricePerDay}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, pricePerDay: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field">
                <label>Driver Daily Rate (₹)</label>
                <input
                  type="number"
                  value={newVehicle.driverDailyRate}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, driverDailyRate: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Photo URL (optional)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={newVehicle.photoUrl}
                  onChange={(e) =>
                    setNewVehicle({ ...newVehicle, photoUrl: e.target.value })
                  }
                />
              </div>
              <div className="field full">
                <button type="submit" className="btn btn-primary">
                  Add Vehicle to Fleet
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <h3 className="section-title">Manage Fleet &amp; Pricing</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {vehicles.map((v) => {
                const isEditing = editingVehicleId === v.id;
                return (
                  <div key={v.id} className="admin-booking-card">
                    <div className="admin-booking-top">
                      <div>
                        <span className="type-badge">{getVehicleTypeLabel(v.type)}</span>{' '}
                        <strong>{v.model}</strong> ({v.registration_number})
                        <div className="vehicle-meta">{v.capacity_label}</div>
                      </div>
                      <span className={`avail-badge ${v.is_available ? 'yes' : 'no'}`}>
                        {v.is_available ? 'Available' : 'Unavailable'}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="otp-row" style={{ marginTop: 10 }}>
                        <input
                          type="number"
                          value={editPricePerKm}
                          onChange={(e) => setEditPricePerKm(e.target.value)}
                          placeholder="₹/km"
                        />
                        <input
                          type="number"
                          value={editPricePerDay}
                          onChange={(e) => setEditPricePerDay(e.target.value)}
                          placeholder="₹/day"
                        />
                        <button
                          type="button"
                          className="btn btn-blue"
                          onClick={() => handleSaveVehiclePrice(v)}
                        >
                          Save Prices
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setEditingVehicleId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="admin-booking-actions">
                        <span style={{ fontWeight: 700, color: '#ea580c' }}>
                          {formatINR(v.price_per_km)}/km • {formatINR(v.price_per_day)}/day
                        </span>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => {
                            setEditingVehicleId(v.id);
                            setEditPricePerKm(v.price_per_km);
                            setEditPricePerDay(v.price_per_day);
                          }}
                        >
                          Edit Price
                        </button>
                        <button
                          type="button"
                          className="btn btn-blue"
                          onClick={() => handleToggleVehicleAvail(v)}
                        >
                          {v.is_available ? 'Set Unavailable' : 'Set Available'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => handleDeleteVehicle(v)}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: DRIVERS */}
      {tab === 'drivers' && (
        <div>
          <section className="card">
            <h3 className="section-title">Add New Driver</h3>
            <form onSubmit={handleAddDriver} className="form-grid">
              <div className="field">
                <label>Driver Name *</label>
                <input
                  type="text"
                  value={newDriver.name}
                  onChange={(e) => setNewDriver({ ...newDriver, name: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Mobile Number *</label>
                <input
                  type="tel"
                  placeholder="+9198..."
                  value={newDriver.mobile}
                  onChange={(e) => setNewDriver({ ...newDriver, mobile: e.target.value })}
                  required
                />
              </div>
              <div className="field full">
                <label>Driving License Number *</label>
                <input
                  type="text"
                  value={newDriver.licenseNumber}
                  onChange={(e) =>
                    setNewDriver({ ...newDriver, licenseNumber: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field full">
                <button type="submit" className="btn btn-primary">
                  Add Driver
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <h3 className="section-title">Active Drivers</h3>
            <table className="summary-table">
              <tbody>
                {drivers.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name}</td>
                    <td>
                      {d.mobile} • License: {d.license_number}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {invoiceCode && (
        <InvoiceModal bookingCode={invoiceCode} onClose={() => setInvoiceCode('')} />
      )}
    </div>
  );
}
