import { useState, useEffect } from 'react';
import { Printer, CheckCircle2, X, Users, Smartphone, Send } from 'lucide-react';
import { QrCodeSvg } from './QrCodeSvg.jsx';

export function ReceiptModal({ order, onClose, onUpdateBill, onSendBill }) {
  const [discountPct, setDiscountPct] = useState(order?.discount_percent ?? 0);
  const [paymentMethod, setPaymentMethod] = useState(order?.payment_method || 'UPI');
  const [splitWays, setSplitWays] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDiscountPct(order?.discount_percent ?? 0);
    setPaymentMethod(order?.payment_method || 'UPI');
    setSplitWays(1);
  }, [order]);

  if (!order) return null;

  const cleanDiscount = Math.min(Math.max(Number(discountPct) || 0, 0), 100);
  const discountAmt =
    cleanDiscount === order.discount_percent && order.loyalty_redeemed
      ? order.discount_amount
      : Math.round((order.subtotal * cleanDiscount) / 100);
  const taxable = Math.max(0, order.subtotal - discountAmt);
  const gstAmt = Math.round(taxable * (order.gst_rate ?? 0.05));
  const netTotal = taxable + gstAmt;
  const perPerson = splitWays > 1 ? Math.ceil(netTotal / splitWays) : netTotal;
  const upiUri = `upi://pay?pa=thejovixcafe@upi&pn=TheJovixCafe&am=${netTotal}&cu=INR&tn=${encodeURIComponent(order.order_number)}`;

  async function handleSaveBill(markPaid) {
    setSaving(true);
    try {
      await onUpdateBill(order.id, {
        discountPercent: cleanDiscount,
        paymentMethod,
        markPaid,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.85rem',
          }}
        >
          <h3 style={{ margin: 0 }}>Bill &amp; Printable Receipt</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Printable area */}
        <div className="receipt-paper receipt-print-area">
          <div style={{ textAlign: 'center', marginBottom: '0.75rem' }}>
            <img
              src="/logo.jpg"
              alt="The Jovix Cafe"
              style={{ width: '40px', height: '40px', objectFit: 'contain', borderRadius: '8px', marginBottom: '0.25rem' }}
            />
            <div style={{ fontWeight: 700, fontSize: '1rem' }}>THE JOVIX CAFE</div>
            <div style={{ fontSize: '0.74rem', color: '#6e5a4f' }}>
              Artisan Coffee &amp; Kitchen · GSTIN 29ABCDE1234F1Z5
            </div>
            <div style={{ borderBottom: '1px dashed #c8bbae', margin: '0.5rem 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
              <span>{order.order_number}</span>
              <span>{order.table_name} ({order.source || 'POS'})</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: '#6e5a4f' }}>
              <span>{order.created_at}</span>
              <span>{order.status} · {paymentMethod}</span>
            </div>
          </div>

          <div style={{ borderTop: '1px dashed #c8bbae', paddingTop: '0.5rem' }}>
            {order.items?.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '0.35rem',
                  gap: '0.5rem',
                }}
              >
                <div>
                  <div>
                    {item.quantity}x {item.item_name}
                  </div>
                  {item.notes && (
                    <div style={{ fontSize: '0.7rem', color: '#6e5a4f' }}>↳ {item.notes}</div>
                  )}
                </div>
                <div style={{ whiteSpace: 'nowrap' }}>₹{item.unit_price * item.quantity}</div>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px dashed #c8bbae', marginTop: '0.5rem', paddingTop: '0.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
              <span>Subtotal</span>
              <span>₹{order.subtotal}</span>
            </div>
            {discountAmt > 0 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '0.2rem',
                  color: '#246a47',
                }}
              >
                <span>{order.promo_label || `Discount (${cleanDiscount}%)`}</span>
                <span>-₹{discountAmt}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
              <span>GST ({Math.round((order.gst_rate ?? 0.05) * 100)}%)</span>
              <span>₹{gstAmt}</span>
            </div>
            <div
              style={{
                borderTop: '1px solid #241610',
                paddingTop: '0.4rem',
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 700,
                fontSize: '0.98rem',
              }}
            >
              <span>TOTAL</span>
              <span>₹{netTotal}</span>
            </div>
            {splitWays > 1 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '0.28rem',
                  fontSize: '0.78rem',
                  color: '#8f3812',
                  fontWeight: 700,
                }}
              >
                <span>Split ({splitWays} ways)</span>
                <span>₹{perPerson} / person</span>
              </div>
            )}
          </div>

          {paymentMethod === 'UPI' && order.status !== 'Paid' && (
            <div style={{ textAlign: 'center', marginTop: '0.7rem', paddingTop: '0.6rem', borderTop: '1px dashed #c8bbae' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, marginBottom: '0.3rem' }}>
                Scan UPI QR to Pay ₹{splitWays > 1 ? perPerson : netTotal}
              </div>
              <QrCodeSvg value={upiUri} size={110} />
              <div style={{ fontSize: '0.68rem', color: '#6e5a4f', marginTop: '0.2rem' }}>
                thejovixcafe@upi
              </div>
            </div>
          )}

          <div
            style={{
              textAlign: 'center',
              marginTop: '0.75rem',
              fontSize: '0.73rem',
              color: '#6e5a4f',
            }}
          >
            Thank you for visiting! See you again soon.
          </div>
        </div>

        {/* Interactive Split Bill + Payment Method + Discount Controls */}
        <div
          style={{
            marginTop: '0.85rem',
            padding: '0.75rem',
            background: 'var(--surface-alt)',
            borderRadius: '10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Users size={14} /> Split Bill:
            </span>
            <div style={{ display: 'flex', gap: '0.3rem' }}>
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`btn btn-sm ${splitWays === n ? 'btn-primary' : ''}`}
                  onClick={() => setSplitWays(n)}
                >
                  {n === 1 ? 'Full' : `${n} Ways`}
                </button>
              ))}
            </div>
          </div>

          {order.status !== 'Paid' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Smartphone size={14} /> Payment:
                </span>
                <div style={{ display: 'flex', gap: '0.3rem' }}>
                  {['UPI', 'Cash', 'Card'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`btn btn-sm ${paymentMethod === m ? 'btn-primary' : ''}`}
                      onClick={() => setPaymentMethod(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  Discount (%):{' '}
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="input"
                    style={{ width: '70px', marginLeft: '0.35rem', padding: '0.3rem 0.45rem' }}
                    value={discountPct}
                    onChange={(e) => setDiscountPct(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={saving}
                  onClick={() => handleSaveBill(false)}
                >
                  Update Bill
                </button>
              </div>
            </>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.6rem',
            marginTop: '0.9rem',
            flexWrap: 'wrap',
          }}
        >
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={16} />
            Print Receipt
          </button>
          {order.status !== 'Paid' && onSendBill && (
            <button
              type="button"
              className="btn btn-accent"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSendBill(order.id, { discountPercent: cleanDiscount, paymentMethod });
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Send size={15} />
              {order.bill_sent ? 'Resend to Customer' : 'Send Bill to Customer'}
            </button>
          )}
          {order.status !== 'Paid' && (
            <button
              type="button"
              className="btn btn-sage"
              disabled={saving}
              onClick={() => handleSaveBill(true)}
            >
              <CheckCircle2 size={16} />
              {saving ? 'Settling...' : `Mark Paid (${paymentMethod} · ₹${netTotal})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
