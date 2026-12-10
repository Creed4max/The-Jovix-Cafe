import { useState, useEffect } from 'react';
import {
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  Clock,
  Sparkles,
  Receipt,
  Award,
  CreditCard,
  Star,
} from 'lucide-react';
import { api } from '../api.js';

export function SummaryView({ orders, onUpdateStatus, onOpenReceipt, refreshKey }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getDailyAnalytics()
      .then((data) => {
        if (!cancelled) setAnalytics(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const summary = analytics?.summary || {
    totalSales: 0,
    paidSales: 0,
    totalOrders: 0,
    activeOrdersCount: 0,
    avgOrderValue: 0,
    totalGst: 0,
  };

  const bestSellers = analytics?.bestSellers || [];
  const maxUnits = Math.max(...bestSellers.map((b) => b.units_sold), 1);
  const categoryBreakdown = analytics?.categoryBreakdown || [];
  const paymentBreakdown = analytics?.paymentBreakdown || [];
  const statusCounts = analytics?.statusCounts || {
    Pending: 0,
    Preparing: 0,
    Served: 0,
    Paid: 0,
  };
  const insights = analytics?.insights || [];
  const hourlySales = analytics?.hourlySales || [];
  const maxHourlyRev = Math.max(...hourlySales.map((h) => h.revenue), 1);
  const todayOrders = orders.slice(0, 25);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div className="eyebrow">Daybook</div>
          <h2 style={{ margin: 0 }}>Daily Ledger &amp; Insights</h2>
          <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Revenue, payment methods, service pace, best sellers &amp; AI operational insights
          </div>
        </div>
        {loading && (
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Refreshing...</span>
        )}
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
            <span>Today&apos;s Revenue</span>
            <span className="icon-badge" style={{ background: '#fdf4ef', color: '#9a4a24' }}>
              <IndianRupee size={16} />
            </span>
          </div>
          <div className="font-mono" style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: '0.35rem' }}>
            ₹{Math.round(summary.totalSales)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--sage)', marginTop: '0.2rem' }}>
            ₹{Math.round(summary.paidSales)} settled · ₹{Math.round(summary.totalGst)} GST
          </div>
        </div>

        <div className="kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
            <span>Covers &amp; Tickets</span>
            <span className="icon-badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
              <ShoppingBag size={16} />
            </span>
          </div>
          <div className="font-mono" style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {summary.totalOrders}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
            {statusCounts.Paid} paid · {summary.activeOrdersCount} open
          </div>
        </div>

        <div className="kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
            <span>Average Check</span>
            <span className="icon-badge" style={{ background: '#ecfdf3', color: '#156b43' }}>
              <TrendingUp size={16} />
            </span>
          </div>
          <div className="font-mono" style={{ fontSize: '1.7rem', fontWeight: 700, marginTop: '0.35rem' }}>
            ₹{summary.avgOrderValue}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
            Incl. 5% cafe GST
          </div>
        </div>

        <div className="kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
            <span>Service Pipeline</span>
            <span className="icon-badge" style={{ background: '#fffbeb', color: '#b45309' }}>
              <Clock size={16} />
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.55rem' }}>
            <span className="status-pill status-Pending">Pending: {statusCounts.Pending}</span>
            <span className="status-pill status-Preparing">Prep: {statusCounts.Preparing}</span>
            <span className="status-pill status-Served">Served: {statusCounts.Served}</span>
          </div>
        </div>
      </div>

      {/* AI Daily Insights */}
      {insights.length > 0 && (
        <section className="ai-box" style={{ padding: '1rem 1.1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: '#8f3812', marginBottom: '0.65rem' }}>
            <Sparkles size={17} /> AI Operational Insights
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.75rem' }}>
            {insights.map((ins, i) => (
              <div
                key={i}
                style={{
                  background: 'rgba(255,255,255,0.85)',
                  border: '1px solid #edd3bd',
                  borderRadius: '10px',
                  padding: '0.7rem 0.85rem',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: '0.2rem' }}>
                  {ins.title}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                  {ins.text}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Best Sellers + Category & Payment Breakdown */}
      <div className="two-col">
        <section className="card" style={{ padding: '1.1rem' }}>
          <h3 style={{ margin: '0 0 0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Award size={18} color="#c2592b" /> Best-Selling Items Today
          </h3>
          {bestSellers.length === 0 ? (
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>No orders recorded today yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {bestSellers.map((item, idx) => (
                <div key={item.menu_item_id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: '0.25rem' }}>
                    <span>
                      <strong>#{idx + 1} {item.item_name}</strong>{' '}
                      <span style={{ color: 'var(--ink-muted)', fontSize: '0.76rem' }}>({item.category})</span>
                    </span>
                    <span className="font-mono" style={{ fontWeight: 700 }}>
                      {item.units_sold} sold · ₹{Math.round(item.revenue)}
                    </span>
                  </div>
                  <div style={{ height: '8px', background: '#f2eae0', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${(item.units_sold / maxUnits) * 100}%`,
                        height: '100%',
                        background: idx === 0 ? '#c2592b' : '#d6895e',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <section className="card" style={{ padding: '1.1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <CreditCard size={18} color="#2d5a88" /> Payment Methods Today
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '0.6rem' }}>
              {paymentBreakdown.map((pm) => (
                <div
                  key={pm.method}
                  style={{
                    background: 'var(--surface-alt)',
                    borderRadius: '10px',
                    padding: '0.65rem 0.75rem',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                    {pm.method} ({pm.orders})
                  </div>
                  <div className="font-mono" style={{ fontWeight: 700, fontSize: '1.05rem', marginTop: '0.2rem' }}>
                    ₹{Math.round(pm.revenue)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card" style={{ padding: '1.1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem' }}>Sales by Category</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {categoryBreakdown.map((cat) => (
                <div
                  key={cat.category}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.55rem 0.75rem',
                    background: 'var(--surface-alt)',
                    borderRadius: '10px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{cat.category}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      {cat.units_sold} items sold
                    </div>
                  </div>
                  <div className="font-mono" style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    ₹{Math.round(cat.revenue)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Hourly Service Flow */}
      {hourlySales.length > 0 && (
        <section className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
            <div>
              <div className="eyebrow">Service Pace</div>
              <h3 style={{ margin: 0 }}>Hourly Revenue Flow</h3>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              Today&apos;s order distribution by hour
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.65rem', height: '130px', paddingTop: '0.5rem', overflowX: 'auto' }}>
            {hourlySales.map((h) => {
              const hr = h.hour % 12 || 12;
              const ampm = h.hour >= 12 ? 'PM' : 'AM';
              const heightPct = Math.max(12, Math.round((h.revenue / maxHourlyRev) * 100));
              return (
                <div
                  key={h.hour}
                  style={{
                    flex: '1 1 56px',
                    minWidth: '52px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.28rem',
                    height: '100%',
                    justifyContent: 'flex-end',
                  }}
                >
                  <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
                    ₹{Math.round(h.revenue)}
                  </span>
                  <div
                    title={`${hr}${ampm}: ${h.orders} orders · ₹${Math.round(h.revenue)}`}
                    style={{
                      width: '100%',
                      maxWidth: '42px',
                      height: `${heightPct * 0.72}%`,
                      background: 'linear-gradient(180deg, #a87b46 0%, #8c4a27 100%)',
                      borderRadius: '6px 6px 2px 2px',
                    }}
                  />
                  <span className="font-mono" style={{ fontSize: '0.7rem', fontWeight: 600 }}>
                    {hr}{ampm}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Order History & Status Control */}
      <section className="card" style={{ padding: '1.1rem' }}>
        <h3 style={{ margin: '0 0 0.8rem' }}>Recent Orders &amp; Status Tracking</h3>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Table</th>
                <th>Items</th>
                <th>Payment</th>
                <th>Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {todayOrders.map((ord) => (
                <tr key={ord.id}>
                  <td className="font-mono" style={{ fontWeight: 700 }}>
                    {ord.order_number}
                    {ord.rating && (
                      <div style={{ fontSize: '0.7rem', color: '#b76e0d', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <Star size={11} fill="#b76e0d" /> {ord.rating}/5
                      </div>
                    )}
                  </td>
                  <td>
                    {ord.table_name}
                    {ord.source === 'QR' && (
                      <span style={{ marginLeft: '0.35rem', fontSize: '0.68rem', background: '#ede9fe', color: '#5b21b6', padding: '0.1rem 0.35rem', borderRadius: '999px' }}>
                        QR
                      </span>
                    )}
                  </td>
                  <td style={{ fontSize: '0.82rem', maxWidth: '280px' }}>
                    {ord.items.map((i) => `${i.quantity}x ${i.item_name}`).join(', ')}
                    {ord.promo_label && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--sage)', fontWeight: 600 }}>
                        {ord.promo_label}
                      </div>
                    )}
                  </td>
                  <td style={{ fontSize: '0.82rem' }}>{ord.payment_method || 'Cash'}</td>
                  <td className="font-mono" style={{ fontWeight: 700 }}>
                    ₹{ord.total}
                  </td>
                  <td>
                    <select
                      className="input"
                      style={{ padding: '0.25rem 0.45rem', fontSize: '0.8rem' }}
                      value={ord.status}
                      onChange={(e) => onUpdateStatus(ord.id, e.target.value)}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Preparing">Preparing</option>
                      <option value="Served">Served</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onOpenReceipt(ord)}
                    >
                      <Receipt size={14} /> Bill / Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
