import { useEffect, useState } from 'react';
import { fetchBookingInvoice } from '../api/client';
import { formatINR, getVehicleTypeLabel } from '../utils/format';

export default function InvoiceModal({ bookingCode, onClose }) {
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchBookingInvoice(bookingCode)
      .then((res) => {
        if (active) setInvoice(res.invoice);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingCode]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card invoice-modal-card">
        <div className="modal-head no-print">
          <h3>Tax Invoice</h3>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        {loading && <p>Generating invoice...</p>}
        {error && <div className="alert alert-error">{error}</div>}

        {invoice && (
          <div className="invoice-sheet">
            <div className="invoice-header">
              <div>
                <h2 style={{ margin: 0, color: '#0a2e52' }}>{invoice.businessName}</h2>
                <div className="vehicle-meta">
                  {invoice.businessPhone} • {invoice.businessEmail}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, color: '#ea580c', fontSize: '1.05rem' }}>
                  {invoice.invoiceNumber}
                </div>
                <div className="vehicle-meta">Issued: {invoice.issuedAtIST}</div>
                <span
                  className={`status-chip ${
                    invoice.paymentStatus === 'paid' ? 'status-sent' : 'status-pending'
                  }`}
                >
                  {invoice.paymentStatus === 'paid'
                    ? 'PAID'
                    : invoice.paymentStatus === 'cod_pending'
                      ? 'COD PENDING'
                      : 'UNPAID'}
                </span>
              </div>
            </div>

            <div className="invoice-meta-grid">
              <div>
                <strong>Billed To:</strong>
                <div>{invoice.customerName}</div>
                <div>{invoice.customerMobile} • {invoice.customerEmail}</div>
                <div className="vehicle-meta">{invoice.customerAddress}</div>
              </div>
              <div>
                <strong>Trip &amp; Tracking Reference:</strong>
                <div>Booking ID: {invoice.bookingCode}</div>
                <div>Tracking ID: {invoice.trackingId}</div>
                <div>
                  Vehicle: {getVehicleTypeLabel(invoice.vehicleType)} —{' '}
                  {invoice.vehicleModel} ({invoice.registrationNumber})
                </div>
                <div>Driver: {invoice.driverName}</div>
              </div>
            </div>

            <table className="summary-table" style={{ marginTop: 12 }}>
              <tbody>
                <tr>
                  <td>Route</td>
                  <td>
                    {invoice.pickupLocation} → {invoice.dropLocation} ({invoice.estimatedKm} km)
                  </td>
                </tr>
                <tr>
                  <td>Schedule (IST)</td>
                  <td>
                    {invoice.startTimeIST} to {invoice.endTimeIST}
                  </td>
                </tr>
                <tr>
                  <td>Taxable Logistics Charge</td>
                  <td>{formatINR(invoice.taxableAmountInr)}</td>
                </tr>
                <tr>
                  <td>GST ({invoice.gstRatePercent}%)</td>
                  <td>{formatINR(invoice.gstAmountInr)}</td>
                </tr>
                <tr>
                  <td><strong>Total Amount (INR)</strong></td>
                  <td>
                    <strong style={{ color: '#ea580c', fontSize: '1.15rem' }}>
                      {formatINR(invoice.totalAmountInr)}
                    </strong>
                  </td>
                </tr>
                {invoice.paymentMethod && (
                  <tr>
                    <td>Payment Method / Ref</td>
                    <td>
                      {invoice.paymentMethod} ({invoice.paymentId})
                      {invoice.paidAtIST ? ` • ${invoice.paidAtIST}` : ''}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="hero-actions no-print" style={{ marginTop: 18 }}>
              <button
                type="button"
                className="btn btn-blue"
                onClick={() => window.print()}
              >
                Print / Save PDF Invoice
              </button>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
