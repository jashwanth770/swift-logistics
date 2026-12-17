import { useState } from 'react';
import { createPaymentOrder, verifyPayment } from '../api/client';
import { formatINR } from '../utils/format';

const METHODS = [
  { key: 'UPI', label: 'UPI (GPay / PhonePe / Paytm)' },
  { key: 'Card', label: 'Credit / Debit Card' },
  { key: 'NetBanking', label: 'NetBanking (HDFC / SBI / ICICI)' },
  { key: 'COD', label: 'Cash on Delivery (Pay Driver)' },
];

export default function PaymentModal({ bookingCode, amountInr, onClose, onSuccess }) {
  const [method, setMethod] = useState('UPI');
  const [upiId, setUpiId] = useState('customer@upi');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  async function handlePay(e) {
    e.preventDefault();
    setError('');
    setProcessing(true);
    try {
      const order = await createPaymentOrder(bookingCode);
      const verified = await verifyPayment({
        bookingCode,
        orderId: order.orderId,
        method,
      });
      onSuccess(verified.payment);
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-head">
          <h3>Complete Payment — {bookingCode}</h3>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="fare-box" style={{ marginBottom: 14 }}>
          <div className="fare-row" style={{ fontSize: '1.08rem', fontWeight: 800 }}>
            <span>Payable Amount</span>
            <span style={{ color: '#ea580c' }}>{formatINR(amountInr)}</span>
          </div>
        </div>

        <form onSubmit={handlePay}>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Select Payment Method</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {METHODS.map((m) => (
                <label
                  key={m.key}
                  className={`payment-option ${method === m.key ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="payMethod"
                    value={m.key}
                    checked={method === m.key}
                    onChange={() => setMethod(m.key)}
                    style={{ width: 18, minHeight: 18 }}
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>
          </div>

          {method === 'UPI' && (
            <div className="field" style={{ marginBottom: 12 }}>
              <label htmlFor="upiInput">UPI ID</label>
              <input
                id="upiInput"
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@okaxis"
                required
              />
            </div>
          )}

          {error && <div className="alert alert-error">{error}</div>}

          <div className="hero-actions" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary" disabled={processing}>
              {processing
                ? 'Processing Payment...'
                : method === 'COD'
                  ? 'Confirm Cash on Delivery'
                  : `Pay ${formatINR(amountInr)} Now`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
