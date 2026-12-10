import { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Minus,
  Trash2,
  Sparkles,
  Receipt,
  Search,
  ShoppingBag,
  AlertTriangle,
  ArrowRight,
  Mic,
  MicOff,
  QrCode,
  Gift,
  Wand2,
  SlidersHorizontal,
  BellRing,
  CalendarClock,
  Check,
  Send,
} from 'lucide-react';
import { api } from '../api.js';
import { TableQrModal } from './TableQrModal.jsx';
import { ReservationsModal } from './ReservationsModal.jsx';
import { CategoryIcon } from './CategoryIcon.jsx';

const CATEGORIES = ['All', 'Coffee', 'Tea', 'Snacks', 'Desserts'];
const QUICK_NOTES = ['Less sugar', 'No ice', 'Warm'];
const SIZE_EXTRA = { Regular: 0, Large: 30 };
const ADDON_OPTIONS = {
  Coffee: [
    { name: 'Extra Shot', price: 35 },
    { name: 'Oat Milk', price: 40 },
  ],
  Tea: [{ name: 'Oat Milk', price: 40 }],
  Snacks: [{ name: 'Extra Cheese', price: 30 }],
  Desserts: [],
};

function cartKey(item) {
  return `${item.menuItem.id}:${item.size}:${[...(item.addons || [])].sort().join(',')}`;
}

export function PosView({
  tables,
  menu,
  lowStockItems,
  serviceRequests,
  reservations,
  happyHourActive,
  onOrderPlaced,
  onUpdateStatus,
  onOpenReceipt,
  onSendBill,
  onGoToInventory,
  onResolveService,
  onRefreshAll,
}) {
  const [selectedTableId, setSelectedTableId] = useState(() => tables[0]?.id ?? 1);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [expandedKey, setExpandedKey] = useState(null);
  const [discountPct, setDiscountPct] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [orderNotes, setOrderNotes] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerInfo, setCustomerInfo] = useState(null);
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [placing, setPlacing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nlText, setNlText] = useState('');
  const [parsingNl, setParsingNl] = useState(false);
  const [listening, setListening] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showReservations, setShowReservations] = useState(false);

  useEffect(() => {
    if (tables.length > 0 && !tables.some((t) => t.id === selectedTableId)) {
      setSelectedTableId(tables[0].id);
    }
  }, [tables, selectedTableId]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || tables[0],
    [tables, selectedTableId]
  );

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menu, category, search]);

  const cartItemIds = useMemo(() => [...new Set(cart.map((c) => c.menuItem.id))], [cart]);

  useEffect(() => {
    let cancelled = false;
    api
      .getRecommendations(cartItemIds)
      .then((res) => {
        if (!cancelled) setRecommendations(res.recommendations || []);
      })
      .catch(() => {
        if (!cancelled) setRecommendations([]);
      });
    return () => {
      cancelled = true;
    };
  }, [cartItemIds.join(',')]);

  useEffect(() => {
    const clean = customerPhone.replace(/\D/g, '');
    if (clean.length < 10) {
      setCustomerInfo(null);
      setRedeemLoyalty(false);
      return;
    }
    let cancelled = false;
    api
      .lookupCustomer(clean)
      .then((res) => {
        if (!cancelled) setCustomerInfo(res);
      })
      .catch(() => {
        if (!cancelled) setCustomerInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [customerPhone]);

  function addToCart(menuItem, opts = {}) {
    if (!menuItem.available) return;
    setErrorMsg('');
    const size = opts.size || 'Regular';
    const addons = opts.addons || [];
    const notes = opts.notes || '';
    const qty = opts.quantity || 1;
    const key = `${menuItem.id}:${size}:${[...addons].sort().join(',')}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key
            ? { ...c, quantity: c.quantity + qty, notes: notes || c.notes }
            : c
        );
      }
      return [...prev, { key, menuItem, quantity: qty, size, addons, notes }];
    });
  }

  function updateQty(key, delta) {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  function updateLineItem(key, updater) {
    setCart((prev) =>
      prev.map((c) => {
        if (c.key !== key) return c;
        const next = updater(c);
        const nextKey = cartKey(next);
        if (expandedKey === key) setExpandedKey(nextKey);
        return { ...next, key: nextKey };
      })
    );
  }

  function appendQuickNote(key, tag) {
    updateLineItem(key, (c) => {
      const current = c.notes.trim();
      if (current.toLowerCase().includes(tag.toLowerCase())) return c;
      return { ...c, notes: current ? `${current}, ${tag}` : tag };
    });
  }

  function lineUnitPrice(c) {
    const isDrink = c.menuItem.category === 'Coffee' || c.menuItem.category === 'Tea';
    const sizeExtra = isDrink ? (SIZE_EXTRA[c.size] || 0) : 0;
    const addonMap = new Map(
      (ADDON_OPTIONS[c.menuItem.category] || []).map((a) => [a.name, a.price])
    );
    const addonsExtra = (c.addons || []).reduce((s, a) => s + (addonMap.get(a) || 0), 0);
    return c.menuItem.price + sizeExtra + addonsExtra;
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, c) => sum + lineUnitPrice(c) * c.quantity, 0),
    [cart]
  );

  const promoInfo = useMemo(() => {
    const hasDrink = cart.some(
      (c) => c.menuItem.category === 'Coffee' || c.menuItem.category === 'Tea'
    );
    const hasComboFood = cart.some((c) =>
      ['Bombay Masala Toast', 'Bun Maska', 'Hot Gulab Jamun', 'Filter Coffee Brownie'].includes(
        c.menuItem.name
      )
    );
    const hasHappyHourDrink = cart.some(
      (c) =>
        c.menuItem.category === 'Tea' ||
        c.menuItem.name.toLowerCase().includes('iced')
    );

    const manual = Math.min(Math.max(Number(discountPct) || 0, 0), 100);
    let best = { pct: manual, label: manual > 0 ? `Discount (${manual}%)` : '' };
    if (hasDrink && hasComboFood && 10 >= best.pct) {
      best = { pct: 10, label: 'Combo Deal (10%)' };
    }
    if (happyHourActive && hasHappyHourDrink && 15 >= best.pct) {
      best = { pct: 15, label: 'Happy Hour (15%)' };
    }
    return best;
  }, [cart, discountPct, happyHourActive]);

  const loyaltySavings = useMemo(() => {
    if (!redeemLoyalty || !customerInfo?.rewardReady || cart.length === 0) return 0;
    const drinks = cart.filter(
      (c) => c.menuItem.category === 'Coffee' || c.menuItem.category === 'Tea'
    );
    if (drinks.length > 0) {
      return Math.min(...drinks.map((d) => lineUnitPrice(d)));
    }
    return Math.min(160, subtotal);
  }, [redeemLoyalty, customerInfo, cart, subtotal]);

  const discountAmount = Math.min(
    subtotal,
    Math.round((subtotal * promoInfo.pct) / 100) + loyaltySavings
  );
  const taxable = Math.max(0, subtotal - discountAmount);
  const gstAmount = Math.round(taxable * 0.05);
  const total = taxable + gstAmount;

  async function handleNlOrder(textToParse = nlText) {
    if (!textToParse.trim()) return;
    setParsingNl(true);
    setErrorMsg('');
    try {
      const parsed = await api.parseOrderText(textToParse);
      if (parsed.tableId) {
        setSelectedTableId(parsed.tableId);
      }
      if (parsed.items?.length > 0) {
        for (const item of parsed.items) {
          addToCart(item.menuItem, {
            quantity: item.quantity,
            size: item.size,
            addons: item.addons,
            notes: item.notes,
          });
        }
        setNlText('');
      }
      if (parsed.warnings?.length > 0) {
        setErrorMsg(parsed.warnings.join(' '));
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setParsingNl(false);
    }
  }

  function startVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Voice input is not supported in this browser; please type your order.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setNlText(transcript);
      setListening(false);
      if (transcript) handleNlOrder(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  async function handlePlaceOrder() {
    if (!selectedTable || cart.length === 0) return;
    setPlacing(true);
    setErrorMsg('');
    try {
      const payload = {
        tableId: selectedTable.id,
        items: cart.map((c) => ({
          menuItemId: c.menuItem.id,
          quantity: c.quantity,
          size: c.size,
          addons: c.addons,
          notes: c.notes,
        })),
        discountPercent: discountPct,
        paymentMethod,
        customerPhone: customerPhone.replace(/\D/g, ''),
        redeemLoyalty,
        notes: orderNotes,
        source: 'POS',
      };
      const result = await api.placeOrder(payload);
      setCart([]);
      setExpandedKey(null);
      setDiscountPct(0);
      setOrderNotes('');
      setRedeemLoyalty(false);
      onOrderPlaced(result.order, result.lowStockAlerts || [], result.customer, result.deductions || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setPlacing(false);
    }
  }

  function nextStatus(status) {
    if (status === 'Pending') return 'Preparing';
    if (status === 'Preparing') return 'Served';
    return null;
  }

  return (
    <div>
      {/* Guest Call Waiter / Request Bill Alerts */}
      {serviceRequests?.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: '0.85rem',
            padding: '0.7rem 1rem',
            background: '#fef6e7',
            borderColor: '#e5c690',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          {serviceRequests.map((sr) => (
            <div
              key={sr.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem', color: '#6b3e08' }}>
                <BellRing size={16} />
                <span>
                  <strong>{sr.table_name}</strong>{' '}
                  {sr.request_type === 'Bill'
                    ? 'requested the Final Bill'
                    : sr.request_type === 'Water'
                    ? 'asked for Water / Napkins'
                    : 'called a Waiter'}
                  {sr.note ? ` (${sr.note})` : ''}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onResolveService(sr.id)}
              >
                <Check size={13} /> Done
              </button>
            </div>
          ))}
        </div>
      )}

      {lowStockItems.length > 0 && (
        <div className="alert-banner" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <AlertTriangle size={16} />
            <span>
              <strong>Low Stock:</strong>{' '}
              {lowStockItems.map((i) => `${i.name} (${i.stock} ${i.unit})`).join(' · ')}
            </span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onGoToInventory}>
            Manage Stock <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* Table Strip Header */}
      <div style={{ marginBottom: '1.1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.6rem',
            flexWrap: 'wrap',
            gap: '0.6rem',
          }}
        >
          <div>
            <div className="eyebrow">Dining Room</div>
            <h2 style={{ margin: 0, fontSize: '1.22rem' }}>Tables &amp; Seating</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => setShowReservations(true)}>
              <CalendarClock size={14} /> Reservations ({reservations?.length || 0})
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setShowQrModal(true)}>
              <QrCode size={14} /> Customer QR Codes
            </button>
          </div>
        </div>

        <div className="table-strip">
          {tables.map((table) => {
            const isSelected = table.id === selectedTable?.id;
            const activeCount = table.activeOrders?.length || 0;
            const activeTotal = (table.activeOrders || []).reduce((s, o) => s + o.total, 0);
            const latestStatus = table.activeOrders?.[0]?.status;
            const tableRes = reservations?.find((r) => r.table_id === table.id && r.status === 'Confirmed');
            const hasAlert = serviceRequests?.some((sr) => sr.table_id === table.id);

            return (
              <button
                key={table.id}
                type="button"
                className={`table-tile ${isSelected ? 'selected' : ''} ${
                  activeCount > 0 ? 'occupied' : ''
                }`}
                onClick={() => setSelectedTableId(table.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    {table.name}
                    {hasAlert && <BellRing size={12} color="#9a5b13" />}
                  </strong>
                  {table.seats > 0 && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                      {table.seats}p
                    </span>
                  )}
                </div>
                {activeCount > 0 ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.15rem' }}>
                    <span className={`status-pill status-${latestStatus}`} style={{ fontSize: '0.66rem', padding: '0.1rem 0.42rem' }}>
                      {latestStatus}
                    </span>
                    <span className="font-mono" style={{ fontSize: '0.76rem', fontWeight: 600 }}>
                      ₹{activeTotal}
                    </span>
                  </div>
                ) : tableRes ? (
                  <span style={{ fontSize: '0.7rem', color: 'var(--amber)', fontWeight: 600 }}>
                    Res · {tableRes.time_slot}
                  </span>
                ) : (
                  <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} /> Available
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Orders on Selected Table */}
      {selectedTable?.activeOrders?.length > 0 && (
        <div
          className="card"
          style={{
            padding: '0.85rem 1rem',
            marginBottom: '1.15rem',
            background: '#fcfaf6',
            borderColor: '#e2d2bc',
          }}
        >
          <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Active Orders · {selectedTable.name}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {selectedTable.activeOrders.map((ord) => {
              const next = nextStatus(ord.status);
              return (
                <div
                  key={ord.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    background: '#fff',
                    border: '1px solid var(--border)',
                    borderRadius: '9px',
                    padding: '0.6rem 0.85rem',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong className="font-mono" style={{ fontSize: '0.88rem' }}>{ord.order_number}</strong>
                      <span className={`status-pill status-${ord.status}`}>{ord.status}</span>
                      {ord.source === 'QR' && (
                        <span className="status-pill" style={{ background: '#f1eef9', color: '#4c3882' }}>
                          QR
                        </span>
                      )}
                      <span className="font-mono" style={{ fontWeight: 600 }}>
                        ₹{ord.total}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.18rem' }}>
                      {ord.items.map((i) => `${i.quantity}× ${i.item_name}`).join(', ')}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    {next && (
                      <button type="button" className="btn btn-sm" onClick={() => onUpdateStatus(ord.id, next)}>
                        Mark {next}
                      </button>
                    )}
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => onOpenReceipt(ord)}>
                      <Receipt size={13} /> Bill &amp; Receipt
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${ord.bill_sent ? 'btn-sage' : 'btn-accent'}`}
                      onClick={() => onSendBill(ord.id)}
                      title="Send digital bill & UPI QR directly to this table's Customer Page"
                    >
                      <Send size={13} /> {ord.bill_sent ? 'Bill Sent ✓ (Resend)' : 'Send Bill to Table'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main 2-Column POS */}
      <div className="pos-layout">
        <div>
          {/* Compact AI Quick Order + Filters */}
          <div
            className="card"
            style={{
              padding: '0.55rem 0.75rem',
              marginBottom: '0.95rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap',
            }}
          >
            <Wand2 size={15} color="#8c4a27" />
            <input
              type="text"
              style={{
                flex: 1,
                minWidth: '210px',
                border: 'none',
                outline: 'none',
                fontSize: '0.84rem',
                background: 'transparent',
              }}
              placeholder='Quick order: "2 kulhad chai less sugar and 1 bun maska for table 4"'
              value={nlText}
              onChange={(e) => setNlText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNlOrder();
              }}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={startVoiceInput}
              title="Voice Input"
              style={listening ? { background: 'var(--danger-soft)', color: 'var(--danger)' } : undefined}
            >
              {listening ? <MicOff size={14} /> : <Mic size={14} />}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={parsingNl || !nlText.trim()}
              onClick={() => handleNlOrder()}
            >
              {parsingNl ? 'Parsing...' : 'Add to Ticket'}
            </button>
          </div>

          {/* Category + Search */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap',
              marginBottom: '0.9rem',
            }}
          >
            <div className="category-tabs">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-pill ${category === cat ? 'active' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-muted)',
                }}
              />
              <input
                type="text"
                className="input"
                placeholder="Filter menu..."
                style={{ paddingLeft: '1.9rem', width: '195px' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="menu-grid">
            {filteredMenu.map((item) => {
              const totalInCart = cart
                .filter((c) => c.menuItem.id === item.id)
                .reduce((s, c) => s + c.quantity, 0);

              return (
                <div
                  key={item.id}
                  className={`menu-card ${!item.available ? 'out-of-stock' : ''}`}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CategoryIcon category={item.category} size={15} />
                        <span
                          style={{
                            fontSize: '0.69rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.07em',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          {item.category}
                        </span>
                      </div>
                      {!item.available ? (
                        <span
                          style={{
                            fontSize: '0.69rem',
                            fontWeight: 700,
                            color: 'var(--danger)',
                            background: 'var(--danger-soft)',
                            padding: '0.12rem 0.45rem',
                            borderRadius: '999px',
                          }}
                        >
                          Out of stock
                        </span>
                      ) : item.tag ? (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            color: 'var(--ink-muted)',
                            background: 'var(--surface-alt)',
                            padding: '0.12rem 0.48rem',
                            borderRadius: '999px',
                          }}
                        >
                          {item.tag}
                        </span>
                      ) : null}
                    </div>

                    <h3 style={{ margin: '0.1rem 0 0.25rem', fontSize: '1.03rem' }}>{item.name}</h3>
                    <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--ink-muted)', lineHeight: 1.44 }}>
                      {item.description}
                    </p>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '0.5rem',
                      borderTop: '1px solid #f2eee8',
                    }}
                  >
                    <span className="font-mono" style={{ fontWeight: 600, fontSize: '0.94rem' }}>
                      ₹{item.price}
                    </span>

                    <button
                      type="button"
                      className={`btn btn-sm ${totalInCart > 0 ? 'btn-accent' : 'btn-primary'}`}
                      disabled={!item.available}
                      onClick={() => addToCart(item)}
                    >
                      <Plus size={13} />
                      {!item.available
                        ? 'Unavailable'
                        : totalInCart > 0
                        ? `Add (${totalInCart})`
                        : 'Add'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Clean Order Ticket */}
        <aside className="card cart-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.6rem', borderBottom: '1px solid var(--border)' }}>
            <div>
              <div className="eyebrow">Guest Check</div>
              <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
                {selectedTable?.name || 'Table'} Ledger
              </h2>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                {cart.reduce((s, c) => s + c.quantity, 0)} item(s) · 10% Combo on Chai/Coffee + Snacks
              </div>
            </div>
            {cart.length > 0 && (
              <button type="button" className="btn btn-sm" onClick={() => setCart([])}>
                Clear
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div
              style={{
                padding: '1.75rem 0.75rem',
                textAlign: 'center',
                color: 'var(--ink-muted)',
                border: '1px dashed var(--border)',
                borderRadius: '10px',
                fontSize: '0.84rem',
              }}
            >
              <ShoppingBag size={22} style={{ opacity: 0.45, marginBottom: '0.4rem' }} />
              <div>Select items from the menu to build an order.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '320px', overflowY: 'auto' }}>
              {cart.map((c) => {
                const { key, menuItem, quantity, size, addons, notes } = c;
                const isDrink = menuItem.category === 'Coffee' || menuItem.category === 'Tea';
                const unitPrice = lineUnitPrice(c);
                const addonList = ADDON_OPTIONS[menuItem.category] || [];
                const isExpanded = expandedKey === key;
                const modSummary = [
                  size !== 'Regular' ? size : '',
                  ...(addons || []),
                  notes,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <div
                    key={key}
                    style={{
                      borderBottom: '1px solid #f0ece5',
                      paddingBottom: '0.6rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{menuItem.name}</div>
                        {modSummary && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--accent)' }}>
                            {modSummary}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                        <button type="button" className="btn btn-sm" style={{ padding: '0.24rem 0.4rem' }} onClick={() => updateQty(key, -1)}>
                          <Minus size={11} />
                        </button>
                        <span className="font-mono" style={{ minWidth: '16px', textAlign: 'center', fontWeight: 600, fontSize: '0.82rem' }}>
                          {quantity}
                        </span>
                        <button type="button" className="btn btn-sm" style={{ padding: '0.24rem 0.4rem' }} onClick={() => updateQty(key, 1)}>
                          <Plus size={11} />
                        </button>
                        <span className="font-mono" style={{ minWidth: '48px', textAlign: 'right', fontWeight: 600, fontSize: '0.84rem' }}>
                          ₹{unitPrice * quantity}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.3rem' }}>
                      <button
                        type="button"
                        onClick={() => setExpandedKey(isExpanded ? null : key)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 0,
                          fontSize: '0.73rem',
                          color: 'var(--ink-muted)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        <SlidersHorizontal size={11} /> {isExpanded ? 'Hide options' : 'Customize / Note'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(key, -quantity)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 0,
                          color: 'var(--ink-muted)',
                          cursor: 'pointer',
                        }}
                        aria-label="Remove item"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>

                    {isExpanded && (
                      <div style={{ marginTop: '0.45rem', padding: '0.55rem', background: 'var(--surface-alt)', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        {(isDrink || addonList.length > 0) && (
                          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                            {isDrink &&
                              ['Regular', 'Large'].map((sz) => (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => updateLineItem(key, (item) => ({ ...item, size: sz }))}
                                  className={`btn btn-sm ${size === sz ? 'btn-primary' : ''}`}
                                  style={{ padding: '0.16rem 0.45rem', fontSize: '0.7rem' }}
                                >
                                  {sz}{sz === 'Large' ? ' +₹30' : ''}
                                </button>
                              ))}
                            {addonList.map((a) => {
                              const active = addons.includes(a.name);
                              return (
                                <button
                                  key={a.name}
                                  type="button"
                                  onClick={() =>
                                    updateLineItem(key, (item) => ({
                                      ...item,
                                      addons: active
                                        ? item.addons.filter((x) => x !== a.name)
                                        : [...item.addons, a.name],
                                    }))
                                  }
                                  className={`btn btn-sm ${active ? 'btn-accent' : ''}`}
                                  style={{ padding: '0.16rem 0.45rem', fontSize: '0.7rem' }}
                                >
                                  + {a.name} ₹{a.price}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <input
                          type="text"
                          className="input"
                          placeholder="Kitchen note..."
                          style={{ fontSize: '0.76rem', padding: '0.3rem 0.5rem' }}
                          value={notes}
                          onChange={(e) => updateLineItem(key, (item) => ({ ...item, notes: e.target.value }))}
                        />
                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                          {QUICK_NOTES.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              className="btn btn-sm"
                              style={{ padding: '0.12rem 0.42rem', fontSize: '0.68rem' }}
                              onClick={() => appendQuickNote(key, tag)}
                            >
                              + {tag}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* AI Suggested Pairings */}
          {recommendations.length > 0 && (
            <div className="ai-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 600, color: 'var(--accent)', marginBottom: '0.25rem' }}>
                <Sparkles size={13} />
                <span>Barista Pairings · AI</span>
              </div>
              {recommendations.slice(0, 2).map((rec) => (
                <div key={rec.id} className="ai-rec-item">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>
                      {rec.name}{' '}
                      <span className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                        ₹{rec.price}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.71rem', color: 'var(--ink-muted)', lineHeight: 1.3 }}>
                      {rec.reason}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => addToCart(rec)}
                    style={{ flexShrink: 0 }}
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          )}

          {cart.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.84rem' }}>
              <div style={{ background: 'var(--surface-alt)', padding: '0.55rem 0.65rem', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Gift size={13} color="#8c4a27" /> Loyalty Phone
                  </span>
                  {customerInfo && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                      {customerInfo.customer.stamps}/10 stamps
                    </span>
                  )}
                </div>
                <input
                  type="tel"
                  className="input"
                  style={{ width: '100%', padding: '0.32rem 0.55rem', fontSize: '0.78rem' }}
                  placeholder="Optional phone (demo: 9123456789)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
                {customerInfo?.rewardReady && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.35rem', color: 'var(--sage)', fontWeight: 600, fontSize: '0.76rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={redeemLoyalty}
                      onChange={(e) => setRedeemLoyalty(e.target.checked)}
                    />
                    Redeem 10-stamp Free Drink
                  </label>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--ink-muted)' }}>Subtotal</span>
                <span className="font-mono">₹{subtotal}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--ink-muted)' }}>Discount %</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                  {[0, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className={`btn btn-sm ${Number(discountPct) === pct ? 'btn-primary' : ''}`}
                      style={{ padding: '0.14rem 0.4rem', fontSize: '0.7rem' }}
                      onClick={() => setDiscountPct(pct)}
                    >
                      {pct}%
                    </button>
                  ))}
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="input"
                    style={{ width: '46px', padding: '0.16rem 0.3rem', fontSize: '0.74rem' }}
                    value={discountPct}
                    onChange={(e) => setDiscountPct(e.target.value)}
                  />
                </div>
              </div>

              {discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--sage)', fontWeight: 600 }}>
                  <span>
                    {promoInfo.label || 'Discount'}
                    {loyaltySavings > 0 ? ' + Free Drink' : ''}
                  </span>
                  <span className="font-mono">-₹{discountAmount}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--ink-muted)' }}>GST (5%)</span>
                <span className="font-mono">₹{gstAmount}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.04rem', borderTop: '1px solid var(--border)', paddingTop: '0.45rem' }}>
                <span>Total</span>
                <span className="font-mono">₹{total}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--ink-muted)' }}>Payment</span>
                <div style={{ display: 'flex', gap: '0.3rem' }}>
                  {['UPI', 'Cash', 'Card'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`btn btn-sm ${paymentMethod === m ? 'btn-primary' : ''}`}
                      style={{ padding: '0.16rem 0.5rem', fontSize: '0.72rem' }}
                      onClick={() => setPaymentMethod(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                className="input"
                placeholder="Order note (optional)..."
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                style={{ fontSize: '0.78rem' }}
              />
            </div>
          )}

          {errorMsg && (
            <div style={{ background: 'var(--danger-soft)', color: 'var(--danger)', padding: '0.5rem 0.7rem', borderRadius: '8px', fontSize: '0.8rem' }}>
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            className="btn btn-accent"
            style={{ width: '100%', padding: '0.72rem', fontSize: '0.92rem' }}
            disabled={cart.length === 0 || placing}
            onClick={handlePlaceOrder}
          >
            {placing ? 'Placing Order...' : `Place Order (${selectedTable?.name || 'Table'}) · ₹${total}`}
          </button>
        </aside>
      </div>

      {showQrModal && (
        <TableQrModal
          tables={tables}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {showReservations && (
        <ReservationsModal
          tables={tables}
          reservations={reservations || []}
          onClose={() => setShowReservations(false)}
          onRefresh={onRefreshAll}
          onSeatAtTable={(tblId) => setSelectedTableId(tblId)}
        />
      )}
    </div>
  );
}
