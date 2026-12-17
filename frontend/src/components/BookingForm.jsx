import { useEffect, useState } from 'react';
import {
  createBooking,
  estimateBookingFare,
  fetchVehicles,
  sendMobileOtp,
  verifyMobileOtp,
} from '../api/client';
import {
  formatINR,
  getDefaultISTDateTimeInput,
  getVehicleFallbackPhoto,
  getVehicleTypeLabel,
} from '../utils/format';

const VEHICLE_FILTERS = [
  { key: 'all', label: 'All Vehicles' },
  { key: 'bike', label: 'Bike' },
  { key: 'car', label: 'Car' },
  { key: 'bus', label: 'Bus' },
  { key: 'lorry', label: 'Lorry' },
];

export default function BookingForm({
  onBookingConfirmed,
  initialVehicleId = null,
  initialTypeFilter = 'all',
  initialCatalogVehicle = null,
  initialQuickDraft = null,
  customer = null,
  customerToken = '',
}) {
  const [vehicles, setVehicles] = useState([]);
  const [typeFilter, setTypeFilter] = useState(initialTypeFilter || 'all');
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState(initialVehicleId);

  // Customer details (auto-filled when logged in)
  const [customerName, setCustomerName] = useState(customer?.name || '');
  const [customerMobile, setCustomerMobile] = useState(customer?.mobile || '');
  const [customerEmail, setCustomerEmail] = useState(customer?.email || '');
  const [customerAddress, setCustomerAddress] = useState(customer?.address || '');

  // OTP state
  const [otpInput, setOtpInput] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState(null);
  const [otpVerifiedToken, setOtpVerifiedToken] = useState('');
  const [verifiedMobile, setVerifiedMobile] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');

  // Trip details
  const [pickupLocation, setPickupLocation] = useState(initialQuickDraft?.pickup || '');
  const [dropLocation, setDropLocation] = useState(initialQuickDraft?.drop || '');
  const [startTime, setStartTime] = useState(
    () => initialQuickDraft?.datetime || getDefaultISTDateTimeInput(2)
  );
  const [endTime, setEndTime] = useState(() => getDefaultISTDateTimeInput(8));
  const [estimatedKm, setEstimatedKm] = useState('25');

  // Extra details
  const [passengersCount, setPassengersCount] = useState('2');
  const [goodsType, setGoodsType] = useState('');
  const [goodsWeightKg, setGoodsWeightKg] = useState('10');
  const [withDriver, setWithDriver] = useState(true);
  const [notes, setNotes] = useState('');

  // Fare estimate & submission
  const [estimateResult, setEstimateResult] = useState(null);
  const [estimateError, setEstimateError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name || '');
      setCustomerMobile((prev) => prev || customer.mobile || '');
      setCustomerEmail((prev) => prev || customer.email || '');
      setCustomerAddress((prev) => prev || customer.address || '');
    }
  }, [customer]);

  useEffect(() => {
    if (initialTypeFilter) setTypeFilter(initialTypeFilter);
    if (initialVehicleId) setSelectedVehicleId(initialVehicleId);
  }, [initialVehicleId, initialTypeFilter]);

  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name || '');
      setCustomerMobile((prev) => prev || customer.mobile || '');
      setCustomerEmail((prev) => prev || customer.email || '');
      setCustomerAddress((prev) => prev || customer.address || '');
    }
  }, [customer]);

  useEffect(() => {
    let active = true;
    setLoadingVehicles(true);
    fetchVehicles(typeFilter)
      .then((res) => {
        if (!active) return;
        setVehicles(res.vehicles || []);
        if (
          res.vehicles?.length > 0 &&
          !res.vehicles.some((v) => v.id === selectedVehicleId)
        ) {
          const firstAvail = res.vehicles.find((v) => v.is_available) || res.vehicles[0];
          setSelectedVehicleId(firstAvail.id);
        }
      })
      .catch((err) => {
        if (active) setSubmitError(err.message);
      })
      .finally(() => {
        if (active) setLoadingVehicles(false);
      });
    return () => {
      active = false;
    };
  }, [typeFilter]);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || null;

  // Reset OTP verification if mobile changes
  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name || '');
      setCustomerMobile((prev) => prev || customer.mobile || '');
      setCustomerEmail((prev) => prev || customer.email || '');
      setCustomerAddress((prev) => prev || customer.address || '');
    }
  }, [customer]);

  useEffect(() => {
    if (otpVerifiedToken && customerMobile.trim() !== verifiedMobile) {
      setOtpVerifiedToken('');
      setVerifiedMobile('');
    }
  }, [customerMobile, otpVerifiedToken, verifiedMobile]);

  // Live fare estimation + overlap check
  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name || '');
      setCustomerMobile((prev) => prev || customer.mobile || '');
      setCustomerEmail((prev) => prev || customer.email || '');
      setCustomerAddress((prev) => prev || customer.address || '');
    }
  }, [customer]);

  useEffect(() => {
    if (!selectedVehicleId || !startTime || !endTime || !Number(estimatedKm)) {
      setEstimateResult(null);
      return;
    }

    const timer = setTimeout(() => {
      estimateBookingFare({
        vehicleId: selectedVehicleId,
        startTime,
        endTime,
        estimatedKm: Number(estimatedKm),
        withDriver,
      })
        .then((res) => {
          setEstimateResult(res);
          setEstimateError('');
        })
        .catch((err) => {
          setEstimateResult(null);
          setEstimateError(err.message);
        });
    }, 300);

    return () => clearTimeout(timer);
  }, [selectedVehicleId, startTime, endTime, estimatedKm, withDriver]);

  async function handleSendOtp() {
    setOtpError('');
    setOtpLoading(true);
    try {
      const res = await sendMobileOtp(customerMobile);
      setOtpSentInfo(res);
      setOtpVerifiedToken('');
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setOtpError('');
    setOtpLoading(true);
    try {
      const res = await verifyMobileOtp(customerMobile, otpInput);
      setOtpVerifiedToken(res.verificationToken);
      setVerifiedMobile(customerMobile.trim());
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    setFieldErrors({});

    if (!selectedVehicle) {
      setSubmitError('Please select a vehicle.');
      return;
    }
    if (!otpVerifiedToken) {
      setSubmitError('Please verify your mobile number using OTP before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        vehicleId: selectedVehicle.id,
        customerName,
        customerMobile,
        customerEmail,
        customerAddress,
        otpVerificationToken: otpVerifiedToken,
        pickupLocation,
        dropLocation,
        startTime,
        endTime,
        estimatedKm: Number(estimatedKm),
        passengersCount:
          selectedVehicle.type === 'car' || selectedVehicle.type === 'bus'
            ? Number(passengersCount)
            : null,
        goodsType:
          selectedVehicle.type === 'bike' || selectedVehicle.type === 'lorry'
            ? goodsType
            : null,
        goodsWeightKg:
          selectedVehicle.type === 'bike' || selectedVehicle.type === 'lorry'
            ? Number(goodsWeightKg)
            : null,
        withDriver,
        notes,
      };

      const res = await createBooking(payload, customerToken);
      onBookingConfirmed(res.booking);
    } catch (err) {
      setSubmitError(err.message);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  const isPassengerVehicle =
    selectedVehicle?.type === 'car' || selectedVehicle?.type === 'bus';

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* 1. Vehicle Selection */}
      <section className="card">
        <h3 className="section-title">1. Select Vehicle (Car, Bus, Bike or Lorry)</h3>

        <div className="filter-row">
          {VEHICLE_FILTERS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`filter-btn ${typeFilter === tab.key ? 'active' : ''}`}
              onClick={() => setTypeFilter(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loadingVehicles ? (
          <p>Loading vehicles...</p>
        ) : vehicles.length === 0 ? (
          <p>No vehicles found in this category.</p>
        ) : (
          <div className="vehicle-grid">
            {vehicles.map((v) => {
              const isSelected = v.id === selectedVehicleId;
              return (
                <div
                  key={v.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => v.is_available && setSelectedVehicleId(v.id)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && v.is_available) {
                      e.preventDefault();
                      setSelectedVehicleId(v.id);
                    }
                  }}
                  className={`vehicle-card ${isSelected ? 'selected' : ''} ${
                    !v.is_available ? 'unavailable' : ''
                  }`}
                >
                  <img
                    className="vehicle-photo"
                    src={v.photo_url || getVehicleFallbackPhoto(v.type)}
                    alt={v.model}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = getVehicleFallbackPhoto(v.type);
                    }}
                  />
                  <div className="vehicle-body">
                    <div className="vehicle-top">
                      <span className="type-badge">{getVehicleTypeLabel(v.type)}</span>
                      <span className={`avail-badge ${v.is_available ? 'yes' : 'no'}`}>
                        {v.is_available ? 'Available' : 'Unavailable'}
                      </span>
                    </div>
                    <div className="vehicle-model">{v.model}</div>
                    <div className="vehicle-meta">
                      {v.capacity_label} • Reg: {v.registration_number}
                    </div>
                    <div className="vehicle-price">
                      {formatINR(v.price_per_km)}/km • Min {formatINR(v.price_per_day)}/day
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Customer Details & Mobile OTP */}
      <section className="card">
        <h3 className="section-title">2. Customer Details & Mobile OTP Verification</h3>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="customerName">Full Name *</label>
            <input
              id="customerName"
              type="text"
              placeholder="e.g. Aarav Sharma"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
            {fieldErrors.customerName && (
              <span className="field-error">{fieldErrors.customerName}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="customerEmail">Email Address *</label>
            <input
              id="customerEmail"
              type="email"
              placeholder="e.g. aarav@example.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              required
            />
            {fieldErrors.customerEmail && (
              <span className="field-error">{fieldErrors.customerEmail}</span>
            )}
          </div>

          <div className="field full">
            <label htmlFor="customerMobile">Mobile Number (10-digit India) *</label>
            <div className="otp-row">
              <input
                id="customerMobile"
                type="tel"
                placeholder="e.g. 9876543210"
                value={customerMobile}
                onChange={(e) => setCustomerMobile(e.target.value)}
                required
              />
              <button
                type="button"
                className="btn btn-blue"
                onClick={handleSendOtp}
                disabled={otpLoading || !customerMobile.trim()}
              >
                {otpLoading ? 'Sending...' : otpSentInfo ? 'Resend OTP' : 'Send OTP'}
              </button>
            </div>
            {fieldErrors.customerMobile && (
              <span className="field-error">{fieldErrors.customerMobile}</span>
            )}

            {otpSentInfo && !otpVerifiedToken && (
              <div style={{ marginTop: 10 }}>
                {otpSentInfo.demoOtp && (
                  <div className="alert alert-info" style={{ marginBottom: 8 }}>
                    Demo Mode OTP: <strong>{otpSentInfo.demoOtp}</strong> (enter below to
                    verify; configure Twilio/SMS in production)
                  </div>
                )}
                <div className="otp-row">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-blue"
                    onClick={handleVerifyOtp}
                    disabled={otpLoading || otpInput.trim().length !== 6}
                  >
                    Verify OTP
                  </button>
                </div>
              </div>
            )}

            {otpVerifiedToken && (
              <div className="alert alert-success">
                Mobile number verified via OTP.
              </div>
            )}
            {otpError && <div className="alert alert-error">{otpError}</div>}
          </div>

          <div className="field full">
            <label htmlFor="customerAddress">Customer Address *</label>
            <textarea
              id="customerAddress"
              placeholder="House/Flat No, Street, City, PIN Code"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              required
            />
            {fieldErrors.customerAddress && (
              <span className="field-error">{fieldErrors.customerAddress}</span>
            )}
          </div>
        </div>
      </section>

      {/* 3. Trip & Extra Details */}
      <section className="card">
        <h3 className="section-title">3. Trip, Schedule (IST) & Load Details</h3>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="pickupLocation">Pickup Location *</label>
            <input
              id="pickupLocation"
              type="text"
              placeholder="e.g. Indiranagar, Bengaluru"
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              required
            />
            {fieldErrors.pickupLocation && (
              <span className="field-error">{fieldErrors.pickupLocation}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="dropLocation">Drop Location *</label>
            <input
              id="dropLocation"
              type="text"
              placeholder="e.g. Electronic City, Bengaluru"
              value={dropLocation}
              onChange={(e) => setDropLocation(e.target.value)}
              required
            />
            {fieldErrors.dropLocation && (
              <span className="field-error">{fieldErrors.dropLocation}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="startTime">Start Date & Time (IST) *</label>
            <input
              id="startTime"
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
            {fieldErrors.startTime && (
              <span className="field-error">{fieldErrors.startTime}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="endTime">End Date & Time (IST) *</label>
            <input
              id="endTime"
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
            {fieldErrors.endTime && (
              <span className="field-error">{fieldErrors.endTime}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="estimatedKm">Estimated Distance (km) *</label>
            <input
              id="estimatedKm"
              type="number"
              min="1"
              max="10000"
              value={estimatedKm}
              onChange={(e) => setEstimatedKm(e.target.value)}
              required
            />
            {fieldErrors.estimatedKm && (
              <span className="field-error">{fieldErrors.estimatedKm}</span>
            )}
          </div>

          <div className="field">
            <label>Driver Option *</label>
            <div className="toggle-group">
              <button
                type="button"
                className={`toggle-pill ${withDriver ? 'active' : ''}`}
                onClick={() => setWithDriver(true)}
              >
                With Driver
              </button>
              <button
                type="button"
                className={`toggle-pill ${!withDriver ? 'active' : ''}`}
                onClick={() => setWithDriver(false)}
              >
                Without Driver
              </button>
            </div>
          </div>

          {isPassengerVehicle ? (
            <div className="field">
              <label htmlFor="passengersCount">
                Number of Passengers (Max {selectedVehicle?.seat_capacity}) *
              </label>
              <input
                id="passengersCount"
                type="number"
                min="1"
                max={selectedVehicle?.seat_capacity || 50}
                value={passengersCount}
                onChange={(e) => setPassengersCount(e.target.value)}
                required
              />
              {fieldErrors.passengersCount && (
                <span className="field-error">{fieldErrors.passengersCount}</span>
              )}
            </div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="goodsType">Goods / Parcel Type *</label>
                <input
                  id="goodsType"
                  type="text"
                  placeholder="e.g. Electronics, Furniture, Documents"
                  value={goodsType}
                  onChange={(e) => setGoodsType(e.target.value)}
                  required
                />
                {fieldErrors.goodsType && (
                  <span className="field-error">{fieldErrors.goodsType}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="goodsWeightKg">
                  Goods Weight in kg (Max {selectedVehicle?.load_capacity_kg} kg) *
                </label>
                <input
                  id="goodsWeightKg"
                  type="number"
                  min="0.5"
                  step="0.5"
                  max={selectedVehicle?.load_capacity_kg || 10000}
                  value={goodsWeightKg}
                  onChange={(e) => setGoodsWeightKg(e.target.value)}
                  required
                />
                {fieldErrors.goodsWeightKg && (
                  <span className="field-error">{fieldErrors.goodsWeightKg}</span>
                )}
              </div>
            </>
          )}

          <div className="field full">
            <label htmlFor="notes">Notes / Special Instructions (Optional)</label>
            <textarea
              id="notes"
              placeholder="Landmark details, fragile cargo instructions, or return trip notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* 4. Estimated Fare & Confirm */}
      <section className="fare-box">
        <h3 className="section-title" style={{ borderColor: '#1d64b4' }}>
          4. Estimated Fare Summary (INR ₹)
        </h3>

        {estimateError && <div className="alert alert-error">{estimateError}</div>}

        {estimateResult && (
          <>
            {!estimateResult.available && estimateResult.conflict && (
              <div className="alert alert-error" style={{ marginBottom: 12 }}>
                {estimateResult.conflict.message}
              </div>
            )}

            <div className="fare-row">
              <span>Selected Vehicle</span>
              <strong>
                {selectedVehicle?.model} ({selectedVehicle?.registration_number})
              </strong>
            </div>
            <div className="fare-row">
              <span>
                Distance Fare ({estimateResult.estimate.distanceKm} km ×{' '}
                {formatINR(selectedVehicle?.price_per_km)})
              </span>
              <span>{formatINR(estimateResult.estimate.distanceFare)}</span>
            </div>
            <div className="fare-row">
              <span>
                Minimum Daily Fare ({estimateResult.estimate.billingDays} day(s) ×{' '}
                {formatINR(selectedVehicle?.price_per_day)})
              </span>
              <span>{formatINR(estimateResult.estimate.minDailyFare)}</span>
            </div>
            <div className="fare-row">
              <span>
                Applied Base Fare (
                {estimateResult.estimate.pricingRuleApplied === 'distance_rate'
                  ? 'Distance Rate'
                  : 'Minimum Daily Rate'}
                )
              </span>
              <strong>{formatINR(estimateResult.estimate.baseTripFare)}</strong>
            </div>
            {withDriver && (
              <div className="fare-row">
                <span>
                  Driver Allowance ({estimateResult.estimate.billingDays} day(s))
                </span>
                <span>{formatINR(estimateResult.estimate.driverFee)}</span>
              </div>
            )}
            <div className="fare-row fare-total">
              <span>Total Estimated Fare</span>
              <span>{formatINR(estimateResult.estimate.totalEstimatedFare)}</span>
            </div>
          </>
        )}

        {submitError && <div className="alert alert-error">{submitError}</div>}

        <div style={{ marginTop: 16 }}>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={
              submitting ||
              !selectedVehicle ||
              (estimateResult && !estimateResult.available)
            }
          >
            {submitting ? 'Confirming Booking...' : 'Confirm Booking & Notify Owner'}
          </button>
        </div>
      </section>
    </form>
  );
}
