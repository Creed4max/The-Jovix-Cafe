import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Coffee,
  Plus,
  Minus,
  Sparkles,
  CheckCircle2,
  Clock,
  Flame,
  Star,
  ArrowLeft,
  ArrowRight,
  Gift,
  MapPin,
  BellRing,
  Receipt,
  Users,
  ShoppingBag,
} from 'lucide-react';
import { api } from '../api.js';
import { QrCodeSvg } from './QrCodeSvg.jsx';
import { WhileWeBrew } from './WhileWeBrew.jsx';
import { CategoryIcon } from './CategoryIcon.jsx';
import { getDishPhoto } from '../dishMedia.js';

const CATEGORIES = ['All', 'Coffee', 'Tea', 'Snacks', 'Desserts'];
const STEPS = ['Pending', 'Preparing', 'Served', 'Paid'];

const STATUS_META = {
  Pending: {
    label: 'Order Sent to Kitchen',
    detail: 'Waiting for chef to start preparing your food',
    pct: 25,
  },
  Preparing: {
    label: 'Chef is Preparing Your Food',
    detail: 'Freshly brewing & cooking at The Jovix Cafe kitchen',
    pct: 62,
  },
  Served: {
    label: 'Ready & Served to Your Table',
    detail: 'Enjoy your meal! Pay anytime at counter or UPI',
    pct: 92,
  },
  Paid: {
    label: 'Completed & Paid',
    detail: 'Thank you for dining at The Jovix Cafe',
    pct: 100,
  },
};

function readHashStep() {
  if (typeof window === 'undefined') return 'landing';
  const h = window.location.hash.replace('#', '');
  if (h === 'menu') return 'menu';
  if (h === 'tracking') return 'tracking';
  return 'landing';
}

export function CustomerOrderView({ tableId, tables, menu }) {
  const [viewStep, setViewStep] = useState(readHashStep);
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState([]);
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [placing, setPlacing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [tableOrders, setTableOrders] = useState([]);
  const [trackedOrderId, setTrackedOrderId] = useState(() => {
    if (typeof window === 'undefined') return null;
    const saved = window.localStorage.getItem(`jovix_last_order_t${tableId}`);
    return saved ? Number(saved) : null;
  });
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [serviceNotice, setServiceNotice] = useState('');
  const [splitWays, setSplitWays] = useState(1);
  const [isBagInView, setIsBagInView] = useState(false);
  const bagRef = useRef(null);

  const table = tables.find((t) => t.id === Number(tableId)) || tables[0];

  const refreshTableOrders = useCallback(async () => {
    try {
      const list = await api.getTableOrders(Number(tableId));
      setTableOrders(list);
    } catch {
      // ignore transient poll error
    }
  }, [tableId]);

  useEffect(() => {
    refreshTableOrders();
    const es = new EventSource('/api/events');
    const onOrderEvent = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (!data.tableId || Number(data.tableId) === Number(tableId)) {
          refreshTableOrders();
        }
      } catch {
        refreshTableOrders();
      }
    };
    es.addEventListener('order_created', onOrderEvent);
    es.addEventListener('order_updated', onOrderEvent);
    es.addEventListener('bill_sent', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (!data.tableId || Number(data.tableId) === Number(tableId)) {
          if (data.orderId) {
            setTrackedOrderId(data.orderId);
            window.localStorage.setItem(`jovix_last_order_t${tableId}`, String(data.orderId));
          }
          setServiceNotice(`Your bill (${data.orderNumber || ''} · ₹${data.total || ''}) has arrived from the counter!`);
          refreshTableOrders();
        }
      } catch {
        refreshTableOrders();
      }
    });

    const fallbackId = setInterval(refreshTableOrders, 15000);
    return () => {
      es.close();
      clearInterval(fallbackId);
    };
  }, [tableId, refreshTableOrders]);

  const activeTableOrders = useMemo(
    () => tableOrders.filter((o) => o.status !== 'Paid'),
    [tableOrders]
  );

  const trackedOrder = useMemo(() => {
    if (trackedOrderId) {
      const found = tableOrders.find((o) => o.id === trackedOrderId);
      if (found) return found;
    }
    return activeTableOrders[0] || tableOrders[0] || null;
  }, [tableOrders, activeTableOrders, trackedOrderId]);

  // Keep browser Back/Forward strictly inside the Customer Page (#welcome <-> #menu <-> #tracking)
  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#welcome`);
    }
    const onHashChange = () => {
      const next = readHashStep();
      if (next === 'tracking' && !trackedOrder) {
        setViewStep('menu');
      } else {
        setViewStep(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [trackedOrder]);

  const navigateStep = useCallback((step) => {
    const hash = step === 'landing' ? '#welcome' : `#${step}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setViewStep(step);
  }, []);

  const signaturePicks = useMemo(() => {
    const preferred = ['South Indian Filter Coffee', 'Kulhad Masala Chai', 'Hot Gulab Jamun'];
    const picks = preferred
      .map((name) => menu.find((m) => m.name === name))
      .filter(Boolean);
    return picks.length > 0 ? picks : menu.slice(0, 3);
  }, [menu]);

  const filteredMenu = useMemo(
    () => menu.filter((m) => category === 'All' || m.category === category),
    [menu, category]
  );

  const cartIds = useMemo(() => [...new Set(cart.map((c) => c.menuItem.id))], [cart]);

  useEffect(() => {
    let cancelled = false;
    api
      .getRecommendations(cartIds)
      .then((res) => {
        if (!cancelled) setRecommendations(res.recommendations || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cartIds.join(',')]);

  function openMenu(initialCat = 'All') {
    setCategory(initialCat);
    navigateStep('menu');
  }

  function addItem(menuItem) {
    if (!menuItem.available) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItem.id === menuItem.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItem.id === menuItem.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { menuItem, quantity: 1, size: 'Regular' }];
    });
  }

  function updateQty(menuItemId, delta) {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItem.id === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  function toggleSize(menuItemId) {
    setCart((prev) =>
      prev.map((c) =>
        c.menuItem.id === menuItemId
          ? { ...c, size: c.size === 'Large' ? 'Regular' : 'Large' }
          : c
      )
    );
  }

  useEffect(() => {
    const el = bagRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsBagInView(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIsBagInView(entry.isIntersecting),
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [cart.length, viewStep]);

  function scrollToBag() {
    if (!bagRef.current) return;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    bagRef.current.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  const totalCartItems = useMemo(
    () => cart.reduce((s, c) => s + c.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () =>
      cart.reduce((sum, c) => {
        const isDrink = c.menuItem.category === 'Coffee' || c.menuItem.category === 'Tea';
        const extra = isDrink && c.size === 'Large' ? 30 : 0;
        return sum + (c.menuItem.price + extra) * c.quantity;
      }, 0),
    [cart]
  );

  async function handleSubmitOrder() {
    if (!table || cart.length === 0) return;
    setPlacing(true);
    setErrorMsg('');
    try {
      const res = await api.placeOrder({
        tableId: table.id,
        items: cart.map((c) => ({
          menuItemId: c.menuItem.id,
          quantity: c.quantity,
          size: c.size,
        })),
        customerPhone: phone.replace(/\D/g, ''),
        paymentMethod: 'UPI',
        notes,
        source: 'QR',
      });
      setTrackedOrderId(res.order.id);
      window.localStorage.setItem(`jovix_last_order_t${tableId}`, String(res.order.id));
      setFeedbackSaved(false);
      setCart([]);
      await refreshTableOrders();
      navigateStep('tracking');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setPlacing(false);
    }
  }

  async function handleFeedback(e) {
    e.preventDefault();
    if (!trackedOrder) return;
    await api.submitOrderFeedback(trackedOrder.id, { rating, feedback: feedbackText });
    setFeedbackSaved(true);
    await refreshTableOrders();
  }

  async function handleServiceRequest(type) {
    if (!table) return;
    await api.createServiceRequest({ tableId: table.id, type });
    setServiceNotice(
      type === 'Bill'
        ? `Final bill requested for ${table.name} — staff notified.`
        : `Waiter called for ${table.name} — on the way!`
    );
    setTimeout(() => setServiceNotice(''), 5000);
  }

  const liveBannerOrder = activeTableOrders[0];
  const stepIndex = trackedOrder ? STEPS.indexOf(trackedOrder.status) : -1;
  const statusInfo = trackedOrder ? STATUS_META[trackedOrder.status] || STATUS_META.Pending : null;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Dedicated Customer Header */}
      <header className="topbar" style={{ justifyContent: 'space-between' }}>
        <div
          className="brand"
          style={{ cursor: 'pointer' }}
          onClick={() => navigateStep('landing')}
        >
          <div className="brand-icon" style={{ background: '#fff', padding: '2px', border: '1px solid var(--border)' }}>
            <img
              src="/logo.jpg"
              alt="The Jovix Cafe Logo"
              style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '8px' }}
            />
          </div>
          <div>
            <h1 className="brand-title">The Jovix Cafe</h1>
            <div className="brand-sub">
              {table?.name || `Table ${tableId}`} · Table Ordering
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleServiceRequest('Water')}
            title="Call Waiter / Water"
          >
            <BellRing size={13} /> Call Waiter
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleServiceRequest('Bill')}
            title="Request Final Bill"
          >
            <Receipt size={13} /> Bill
          </button>
          {viewStep !== 'landing' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => navigateStep('landing')}
            >
              <ArrowLeft size={13} /> Welcome
            </button>
          )}
          {viewStep !== 'menu' && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => openMenu('All')}
            >
              Menu <ArrowRight size={13} />
            </button>
          )}
          {trackedOrder && viewStep !== 'tracking' && (
            <button
              type="button"
              className="btn btn-sm btn-accent"
              onClick={() => navigateStep('tracking')}
            >
              Food Progress ({trackedOrder.status})
            </button>
          )}
        </div>
      </header>

      {serviceNotice && (
        <div
          style={{
            background: 'var(--sage-soft)',
            color: 'var(--sage)',
            borderBottom: '1px solid #c2dfd0',
            padding: '0.55rem 1.25rem',
            textAlign: 'center',
            fontSize: '0.84rem',
            fontWeight: 600,
          }}
        >
          {serviceNotice}
        </div>
      )}

      {/* Live Bill Ready Banner when staff sends bill to this table */}
      {liveBannerOrder?.bill_sent === 1 && viewStep !== 'tracking' && (
        <div
          style={{
            background: '#1c1917',
            color: '#f7f5f0',
            borderBottom: '1px solid rgba(255,255,255,0.12)',
            padding: '0.75rem 1.25rem',
          }}
        >
          <div
            style={{
              maxWidth: '880px',
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.8rem',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.88rem' }}>
              <Receipt size={16} color="#e6c3a5" />
              <span>
                <strong>Your Bill is Ready</strong> · {liveBannerOrder.order_number} ·{' '}
                <strong className="font-mono">₹{liveBannerOrder.total}</strong>
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-accent"
              onClick={() => {
                setTrackedOrderId(liveBannerOrder.id);
                navigateStep('tracking');
              }}
            >
              View &amp; Pay Bill <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Always-visible Live Food Progress Bar on Welcome & Menu when table has an active order */}
      {liveBannerOrder && viewStep !== 'tracking' && (
        <div
          style={{
            background: '#fdfaf4',
            borderBottom: '1px solid var(--border)',
            padding: '0.75rem 1.25rem',
          }}
        >
          <div
            style={{
              maxWidth: '880px',
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: '220px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                <strong className="font-mono" style={{ fontSize: '0.84rem' }}>
                  {liveBannerOrder.order_number}
                </strong>
                <span className={`status-pill status-${liveBannerOrder.status}`}>
                  {STATUS_META[liveBannerOrder.status]?.label}
                </span>
              </div>
              <div style={{ height: '6px', background: '#e8e1d5', borderRadius: '999px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${STATUS_META[liveBannerOrder.status]?.pct || 25}%`,
                    height: '100%',
                    background: liveBannerOrder.status === 'Served' ? 'var(--sage)' : 'var(--accent)',
                    transition: 'width 0.4s ease',
                  }}
                />
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setTrackedOrderId(liveBannerOrder.id);
                navigateStep('tracking');
              }}
            >
              View Food Progress <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 1: Customer QR Landing Page */}
      {viewStep === 'landing' && (
        <div>
          <section style={{ maxWidth: '960px', margin: '0 auto', padding: '1.75rem 1.25rem 0' }}>
            <div
              style={{
                background: 'radial-gradient(circle at 88% 18%, rgba(154, 74, 36, 0.12), transparent 48%), linear-gradient(135deg, #ffffff 0%, #f8f1e7 100%)',
                border: '1px solid var(--border)',
                borderRadius: '22px',
                padding: '2rem',
                boxShadow: 'var(--shadow-md)',
              }}
              className="hero-split"
            >
              <div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    background: '#fff',
                    border: '1px solid var(--border)',
                    color: 'var(--ink)',
                    borderRadius: '999px',
                    padding: '0.3rem 0.9rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    marginBottom: '1rem',
                    boxShadow: 'var(--shadow-xs)',
                  }}
                >
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981' }} />
                  Seated at {table?.name || `Table ${tableId}`} · Kitchen Open
                </div>

                <h2
                  style={{
                    margin: 0,
                    fontSize: 'clamp(1.85rem, 4vw, 2.7rem)',
                    lineHeight: 1.1,
                    color: 'var(--ink)',
                  }}
                >
                  Single-Estate Filter Coffee, Kadak Chai &amp; Indian Kitchen
                </h2>

                <p
                  style={{
                    margin: '0.95rem 0 1.5rem',
                    fontSize: '0.95rem',
                    color: 'var(--ink-muted)',
                    lineHeight: 1.65,
                  }}
                >
                  Freshly brewed to order at your table. Pair any Coffee or Chai with Bombay Masala
                  Toast, Bun Maska, or Hot Gulab Jamun for an automatic 10% combo privilege.
                </p>

                <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', justifyContent: 'inherit' }}>
                  <button
                    type="button"
                    className="btn btn-accent"
                    style={{ padding: '0.8rem 1.55rem', fontSize: '0.93rem' }}
                    onClick={() => openMenu('All')}
                  >
                    Explore Menu &amp; Order <ArrowRight size={16} />
                  </button>
                  {trackedOrder && (
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '0.8rem 1.2rem' }}
                      onClick={() => navigateStep('tracking')}
                    >
                      Track My Food ({trackedOrder.status})
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  position: 'relative',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  boxShadow: 'var(--shadow-md)',
                  border: '1px solid var(--border)',
                  aspectRatio: '4 / 3',
                }}
              >
                <img
                  src="/images/hero-cafe.jpg"
                  alt="The Jovix Cafe Counter"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: '0.7rem',
                    left: '0.7rem',
                    right: '0.7rem',
                    background: 'rgba(255,255,255,0.92)',
                    backdropFilter: 'blur(8px)',
                    borderRadius: '10px',
                    padding: '0.55rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    fontSize: '0.76rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <img src="/logo.jpg" alt="Jovix" style={{ width: '24px', height: '24px', borderRadius: '6px', objectFit: 'contain' }} />
                    <strong style={{ color: 'var(--ink)' }}>The Jovix Cafe</strong>
                  </div>
                  <span style={{ color: 'var(--accent)', fontWeight: 700 }}>28 Fresh Dishes</span>
                </div>
              </div>
            </div>
          </section>

          {/* Privileges & Highlights Strip */}
          <section style={{ maxWidth: '960px', margin: '1.25rem auto 0', padding: '0 1.25rem' }}>
            <div className="promo-grid">
              <div className="card" style={{ padding: '0.9rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span className="icon-badge" style={{ background: '#fdf4ef', color: '#9a4a24' }}>
                  <Sparkles size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>10% Combo Privilege</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Chai/Coffee + Toast, Bun Maska or Jamun</div>
                </div>
              </div>
              <div className="card" style={{ padding: '0.9rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span className="icon-badge" style={{ background: '#ecfdf3', color: '#156b43' }}>
                  <Gift size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Free 10th Beverage</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Enter your mobile number at checkout</div>
                </div>
              </div>
              <div className="card" style={{ padding: '0.9rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span className="icon-badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
                  <Coffee size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Live Kitchen Tracking</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Watch your brew &amp; play table games</div>
                </div>
              </div>
            </div>
          </section>

          <section style={{ maxWidth: '960px', margin: '0 auto', padding: '2rem 1.25rem 3rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.4rem' }}>
              <div className="eyebrow">The Jovix Cafe Signatures</div>
              <h3 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem' }}>
                Crafted Fresh Today
              </h3>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '1rem',
                marginBottom: '1.75rem',
              }}
            >
              {signaturePicks.map((item) => (
                <div key={item.id} className="menu-card">
                  <div>
                    <div className="dish-photo-wrap">
                      <img src={getDishPhoto(item)} alt={item.name} className="dish-photo" />
                      {item.tag && <span className="dish-photo-tag">{item.tag}</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                      <CategoryIcon category={item.category} size={14} />
                      <span style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)', fontWeight: 700 }}>
                        {item.category}
                      </span>
                    </div>
                    <h4 className="font-display" style={{ margin: '0.15rem 0 0.25rem', fontSize: '1.08rem' }}>
                      {item.name}
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                      {item.description}
                    </p>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.55rem', borderTop: '1px solid #f2f0eb' }}>
                    <span className="font-mono" style={{ fontWeight: 600 }}>
                      ₹{item.price}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={!item.available}
                      onClick={() => {
                        addItem(item);
                        openMenu('All');
                      }}
                    >
                      {item.available ? 'Add & Order' : 'Unavailable'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div
              className="card"
              style={{
                padding: '1rem 1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                background: 'var(--surface-alt)',
              }}
            >
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', display: 'flex', gap: '1.1rem', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Clock size={14} /> 8:00 AM – 11:00 PM
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <MapPin size={14} /> Indiranagar, Bengaluru
                </span>
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => openMenu('All')}>
                View Full Menu ({menu.length}) <ArrowRight size={14} />
              </button>
            </div>

            <WhileWeBrew />
          </section>
        </div>
      )}

      {/* STEP 2 & 3: Menu Ordering & Live Food Progress Tracker */}
      {viewStep !== 'landing' && (
        <main style={{ maxWidth: '880px', margin: '0 auto', padding: '1.5rem 1.25rem 3rem' }}>
          {viewStep === 'tracking' && trackedOrder ? (
            <>
            <div className="card" style={{ padding: '1.5rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '1.2rem' }}>
                <span
                  className={`status-pill status-${trackedOrder.status}`}
                  style={{ fontSize: '0.82rem', padding: '0.3rem 0.9rem' }}
                >
                  {statusInfo?.label}
                </span>
                <h2 style={{ margin: '0.7rem 0 0.25rem' }}>
                  Order {trackedOrder.order_number} · {trackedOrder.table_name}
                </h2>
                <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                  {statusInfo?.detail}
                </div>
              </div>

              {/* Live Progress Bar */}
              <div style={{ marginBottom: '1.15rem' }}>
                <div style={{ height: '10px', background: '#ece6dc', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${statusInfo?.pct || 25}%`,
                      height: '100%',
                      background: trackedOrder.status === 'Served' || trackedOrder.status === 'Paid' ? 'var(--sage)' : 'var(--accent)',
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: '0.35rem' }}>
                  <span>Live Food Progress</span>
                  <span className="font-mono">{statusInfo?.pct}%</span>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '0.55rem',
                  marginBottom: '1.4rem',
                }}
              >
                {STEPS.map((st, idx) => {
                  const done = idx <= stepIndex;
                  const isCurrent = idx === stepIndex;
                  return (
                    <div
                      key={st}
                      style={{
                        textAlign: 'center',
                        padding: '0.65rem 0.35rem',
                        borderRadius: '10px',
                        background: done ? 'var(--sage-soft)' : 'var(--surface-alt)',
                        color: done ? 'var(--sage)' : 'var(--ink-muted)',
                        border: isCurrent ? '1.5px solid var(--sage)' : done ? '1px solid #c2dfd0' : '1px solid var(--border)',
                        fontWeight: 600,
                        fontSize: '0.78rem',
                      }}
                    >
                      {st === 'Pending' && <Clock size={15} style={{ display: 'block', margin: '0 auto 0.2rem' }} />}
                      {st === 'Preparing' && <Flame size={15} style={{ display: 'block', margin: '0 auto 0.2rem' }} />}
                      {(st === 'Served' || st === 'Paid') && (
                        <CheckCircle2 size={15} style={{ display: 'block', margin: '0 auto 0.2rem' }} />
                      )}
                      {st}
                    </div>
                  );
                })}
              </div>

              <div style={{ background: 'var(--surface-alt)', borderRadius: '10px', padding: '1rem', marginBottom: '1.25rem' }}>
                {trackedOrder.items.map((i) => (
                  <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: '0.35rem' }}>
                    <span>{i.quantity}× {i.item_name} {i.notes ? `(${i.notes})` : ''}</span>
                    <span className="font-mono">₹{i.unit_price * i.quantity}</span>
                  </div>
                ))}
                <div style={{ borderTop: '1px solid var(--border)', marginTop: '0.5rem', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                  <span>Subtotal</span>
                  <span className="font-mono">₹{trackedOrder.subtotal}</span>
                </div>
                {trackedOrder.discount_amount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: 'var(--sage)', marginTop: '0.2rem' }}>
                    <span>{trackedOrder.promo_label || `Discount (${trackedOrder.discount_percent}%)`}</span>
                    <span className="font-mono">-₹{trackedOrder.discount_amount}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                  <span>GST (5%)</span>
                  <span className="font-mono">₹{trackedOrder.gst_amount}</span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', marginTop: '0.5rem', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1rem' }}>
                  <span>Total Payable</span>
                  <span className="font-mono">₹{trackedOrder.total}</span>
                </div>
              </div>

              {/* Sent Digital Bill & UPI Payment Section */}
              {trackedOrder.bill_sent === 1 && (
                <div
                  style={{
                    border: '1.5px solid var(--accent)',
                    background: '#fdfaf5',
                    borderRadius: '12px',
                    padding: '1.1rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: 'var(--accent)' }}>
                      <Receipt size={17} />
                      <span>
                        {trackedOrder.status === 'Paid'
                          ? 'Paid Digital Receipt'
                          : 'Bill Received from Counter'}
                      </span>
                    </div>
                    <span className="font-mono" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                      ₹{splitWays > 1 ? Math.ceil(trackedOrder.total / splitWays) : trackedOrder.total}
                      {splitWays > 1 ? ` / person` : ''}
                    </span>
                  </div>

                  {trackedOrder.status !== 'Paid' && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: 'var(--ink-muted)' }}>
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

                      {(() => {
                        const payAmt = splitWays > 1 ? Math.ceil(trackedOrder.total / splitWays) : trackedOrder.total;
                        const upiHref = `upi://pay?pa=thejovixcafe@upi&pn=TheJovixCafe&am=${payAmt}&cu=INR&tn=${encodeURIComponent(trackedOrder.order_number)}`;
                        return (
                          <div style={{ textAlign: 'center', paddingTop: '0.5rem', borderTop: '1px dashed var(--border)' }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.45rem' }}>
                              Scan or tap below to pay ₹{payAmt} via UPI
                            </div>
                            <QrCodeSvg value={upiHref} size={130} />
                            <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: '0.3rem' }}>
                              thejovixcafe@upi
                            </div>
                            <div style={{ marginTop: '0.65rem' }}>
                              <a
                                href={upiHref}
                                className="btn btn-sm btn-accent"
                                style={{ textDecoration: 'none' }}
                              >
                                Open UPI App (₹{payAmt})
                              </a>
                            </div>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}

              {tableOrders.length > 1 && (
                <div style={{ marginBottom: '1.1rem' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: '0.4rem' }}>
                    Other orders for {table?.name}:
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {tableOrders.map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        className={`btn btn-sm ${ord.id === trackedOrder.id ? 'btn-primary' : ''}`}
                        onClick={() => setTrackedOrderId(ord.id)}
                      >
                        {ord.order_number} · {ord.status}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {feedbackSaved || trackedOrder.rating ? (
                <div style={{ textAlign: 'center', color: 'var(--sage)', fontWeight: 600, padding: '0.6rem' }}>
                  Thank you for rating The Jovix Cafe {trackedOrder.rating || rating}/5.
                </div>
              ) : (
                <form onSubmit={handleFeedback} style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: '0.5rem' }}>
                    Rate Your Experience
                  </div>
                  <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.6rem' }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setRating(n)}
                        style={n <= rating ? { background: 'var(--amber-soft)', borderColor: '#e0c292' } : undefined}
                      >
                        <Star size={15} fill={n <= rating ? '#9a5b13' : 'none'} color="#9a5b13" />
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      className="input"
                      style={{ flex: 1 }}
                      placeholder="Optional feedback..."
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary btn-sm">
                      Submit
                    </button>
                  </div>
                </form>
              )}

              <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => navigateStep('menu')}
                >
                  Order Additional Items
                </button>
              </div>
            </div>

            <WhileWeBrew />
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h2 style={{ margin: 0 }}>The Jovix Cafe Menu · {table?.name}</h2>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    Chai/Coffee + Bombay Masala Toast, Bun Maska or Gulab Jamun = 10% Combo Off
                  </div>
                </div>
                <div className="category-tabs">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`cat-pill ${category === c ? 'active' : ''}`}
                      onClick={() => setCategory(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="menu-grid">
                {filteredMenu.map((item) => {
                  const inCart = cart.find((c) => c.menuItem.id === item.id);
                  return (
                    <div key={item.id} className={`menu-card ${!item.available ? 'out-of-stock' : ''}`}>
                      <div>
                        <div className="dish-photo-wrap">
                          <img
                            src={getDishPhoto(item)}
                            alt={item.name}
                            className="dish-photo"
                            loading="lazy"
                          />
                          {item.tag && <span className="dish-photo-tag">{item.tag}</span>}
                          {!item.available && <div className="dish-photo-out">Out of Stock</div>}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <CategoryIcon category={item.category} size={14} />
                            <span style={{ fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontSize: '0.68rem' }}>
                              {item.category}
                            </span>
                          </div>
                        </div>
                        <h3 style={{ margin: '0.1rem 0 0.22rem', fontSize: '1.02rem' }}>{item.name}</h3>
                        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                          {item.description}
                        </p>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.5rem', borderTop: '1px solid #f0ece5' }}>
                        <span className="font-mono" style={{ fontWeight: 600 }}>₹{item.price}</span>
                        {inCart ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <button type="button" className="btn btn-sm" onClick={() => updateQty(item.id, -1)}>
                              <Minus size={13} />
                            </button>
                            <span className="font-mono" style={{ fontWeight: 600 }}>{inCart.quantity}</span>
                            <button type="button" className="btn btn-sm btn-primary" onClick={() => addItem(item)}>
                              <Plus size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={!item.available}
                            onClick={() => addItem(item)}
                          >
                            <Plus size={14} /> Add
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {cart.length > 0 && (
                <div
                  className={`floating-bag-bar ${isBagInView ? 'hidden-in-view' : ''}`}
                  role="region"
                  aria-label="Cart summary"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                    <ShoppingBag size={16} color="#e6c3a5" style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {totalCartItems} {totalCartItems === 1 ? 'item' : 'items'} ·{' '}
                      <span className="font-mono">₹{subtotal}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-accent"
                    onClick={scrollToBag}
                    style={{ flexShrink: 0 }}
                  >
                    View Cart <ArrowRight size={13} />
                  </button>
                </div>
              )}

              {cart.length > 0 && (
                <div id="customer-bag" ref={bagRef} className="card" style={{ padding: '1.2rem', marginBottom: '3.5rem' }}>
                  <h3 style={{ margin: '0 0 0.75rem' }}>Your Order ({table?.name})</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '0.9rem' }}>
                    {cart.map((c) => {
                      const isDrink = c.menuItem.category === 'Coffee' || c.menuItem.category === 'Tea';
                      const unit = c.menuItem.price + (isDrink && c.size === 'Large' ? 30 : 0);
                      return (
                        <div key={c.menuItem.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <div>
                            <strong>{c.quantity}× {c.menuItem.name}</strong>
                            {isDrink && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ marginLeft: '0.5rem', padding: '0.12rem 0.48rem', fontSize: '0.7rem' }}
                                onClick={() => toggleSize(c.menuItem.id)}
                              >
                                {c.size === 'Large' ? 'Large (+₹30)' : 'Upgrade Large'}
                              </button>
                            )}
                          </div>
                          <span className="font-mono">₹{unit * c.quantity}</span>
                        </div>
                      );
                    })}
                  </div>

                  {recommendations.length > 0 && (
                    <div className="ai-box" style={{ marginBottom: '0.9rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent)', marginBottom: '0.25rem' }}>
                        <Sparkles size={14} /> Recommended Pairings
                      </div>
                      {recommendations.slice(0, 2).map((rec) => (
                        <div key={rec.id} className="ai-rec-item">
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.83rem' }}>{rec.name} · ₹{rec.price}</div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{rec.reason}</div>
                          </div>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => addItem(rec)}>
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.7rem', marginBottom: '0.85rem' }}>
                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.25rem' }}>
                        <Gift size={13} color="#8c4a27" /> Mobile for Loyalty Stamps (optional)
                      </label>
                      <input
                        type="tel"
                        className="input"
                        style={{ width: '100%' }}
                        placeholder="10-digit mobile number"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>
                        Kitchen Note (optional)
                      </label>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%' }}
                        placeholder="e.g. Less sugar, extra hot"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <div style={{ color: 'var(--danger)', fontSize: '0.82rem', marginBottom: '0.55rem' }}>
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn btn-accent"
                    style={{ width: '100%', padding: '0.75rem' }}
                    disabled={placing}
                    onClick={handleSubmitOrder}
                  >
                    {placing ? 'Sending to Kitchen...' : `Send Order to Kitchen · Est. ₹${Math.round(subtotal * 1.05)}`}
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      )}
    </div>
  );
}
