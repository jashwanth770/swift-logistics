import { useEffect, useState } from 'react';
import { fetchNotificationStatus } from '../api/client';
import { formatINR, getVehicleTypeLabel } from '../utils/format';
import InvoiceModal from './InvoiceModal';
import PaymentModal from './PaymentModal';

export default function BookingConfirmation({
  booking: initialBooking,
  onBookAnother,
  onTrackLive,
}) {
  const [booking, setBooking] = useState(initialBooking);
  const [notifStatus, setNotifStatus] = useState(null);
  const [showPayment, setShowPayment] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);

  useEffect(() => {
    setBooking(initialBooking);
  }, [initialBooking]);

  useEffect(() => {
    let active = true;
    let attempts = 0;

    const poll = () => {
      fetchNotificationStatus(booking.bookingCode)
        .then((res) => {
          if (!active) return;
          setNotifStatus(res.notificationStatus);
          const stillPending =
            res.notificationStatus?.email_notification_status === 'pending' ||
            res.notificationStatus?.whatsapp_notification_status === 'pending';
          if (stillPending && attempts < 6) {
            attempts += 1;
            setTimeout(poll, 1500);
          }
        })
        .catch(() => {});
    };

    const timer = setTimeout(poll, 800);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [booking.bookingCode]);

  const renderChip = (status) => {
    const normalized = status || 'pending';
    return <span className={`status-chip status-${normalized}`}>{normalized}</span>;
  };

  return (
    <div className="card">
      <div className="alert alert-success" style={{ marginTop: 0, marginBottom: 18 }}>
        <strong>Booking Confirmed!</strong> Booking ID:{' '}
        <strong>{booking.bookingCode}</strong> • Auto Tracking ID:{' '}
        <strong>{booking.trackingId}</strong>
      </div>

      <h3 className="section-title">Booking &amp; Tracking Summary</h3>
      <table className="summary-table">
        <tbody>
          <tr>
            <td>Booking ID</td>
            <td><strong>{booking.bookingCode}</strong></td>
          </tr>
          <tr>
            <td>Auto Tracking ID</td>
            <td><strong style={{ color: '#0f4c81' }}>{booking.trackingId}</strong></td>
          </tr>
          <tr>
            <td>Invoice Number</td>
            <td>{booking.invoiceNumber}</td>
          </tr>
          <tr>
            <td>Booked At</td>
            <td>{booking.bookedAtIST}</td>
          </tr>
          <tr>
            <td>Customer Name</td>
            <td>{booking.customerName}</td>
          </tr>
          <tr>
            <td>Mobile &amp; Email</td>
            <td>
              {booking.customerMobile} • {booking.customerEmail}
            </td>
          </tr>
          <tr>
            <td>Vehicle</td>
            <td>
              {getVehicleTypeLabel(booking.vehicleType)} — {booking.vehicleModel} (
              {booking.registrationNumber})
            </td>
          </tr>
          <tr>
            <td>Pickup → Drop</td>
            <td>
              {booking.pickupLocation} → {booking.dropLocation}
            </td>
          </tr>
          <tr>
            <td>Trip Window (IST)</td>
            <td>
              {booking.startTimeIST} to {booking.endTimeIST}
            </td>
          </tr>
          <tr>
            <td>Estimated Fare &amp; Payment</td>
            <td>
              <strong style={{ color: '#ea580c', fontSize: '1.1rem' }}>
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
                    ? 'COD Selected'
                    : 'Unpaid'}
              </span>
            </td>
          </tr>
        </tbody>
      </table>

      <div className="hero-actions" style={{ marginTop: 18 }}>
        {booking.paymentStatus !== 'paid' && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: 'auto' }}
            onClick={() => setShowPayment(true)}
          >
            Pay {formatINR(booking.estimatedFareInr)} Now (UPI / Card / COD)
          </button>
        )}
        <button
          type="button"
          className="btn btn-blue"
          onClick={() => onTrackLive && onTrackLive(booking.trackingId, booking.customerMobile)}
        >
          Track Live GPS
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setShowInvoice(true)}
        >
          View / Print Invoice
        </button>
      </div>

      <div style={{ marginTop: 22 }}>
        <h3 className="section-title">Admin &amp; Customer Notification Status</h3>
        <table className="summary-table">
          <tbody>
            <tr>
              <td>Admin Email</td>
              <td>{renderChip(notifStatus?.email_notification_status)}</td>
            </tr>
            <tr>
              <td>Admin WhatsApp</td>
              <td>{renderChip(notifStatus?.whatsapp_notification_status)}</td>
            </tr>
            <tr>
              <td>Customer Email</td>
              <td>{renderChip(notifStatus?.customer_email_status)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 20 }}>
        <button type="button" className="btn btn-outline" onClick={onBookAnother}>
          Book Another Vehicle
        </button>
      </div>

      {showPayment && (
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

      {showInvoice && (
        <InvoiceModal
          bookingCode={booking.bookingCode}
          onClose={() => setShowInvoice(false)}
        />
      )}
    </div>
  );
}
