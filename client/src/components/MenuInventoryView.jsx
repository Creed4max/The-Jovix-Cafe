import { useState } from 'react';
import { AlertTriangle, Plus, PackagePlus, ToggleLeft, ToggleRight, Sparkles } from 'lucide-react';
import { api } from '../api.js';

const CATEGORIES = ['All', 'Coffee', 'Tea', 'Snacks', 'Desserts'];

export function MenuInventoryView({ menu, inventory, onRefreshAll, onNotify }) {
  const [catFilter, setCatFilter] = useState('All');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    category: 'Coffee',
    price: '',
    description: '',
    tag: '',
  });
  const [customRestock, setCustomRestock] = useState({});
  const [busyId, setBusyId] = useState(null);

  const lowStock = inventory.filter((i) => i.isLow);
  const filteredMenu = menu.filter(
    (m) => catFilter === 'All' || m.category === catFilter
  );

  async function handleToggleAvailable(item) {
    setBusyId(`menu-${item.id}`);
    try {
      await api.updateMenuItem(item.id, { available: !item.available });
      onNotify(`${item.name} marked ${!item.available ? 'Available' : 'Out of stock'}.`);
      await onRefreshAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateMenuItem(e) {
    e.preventDefault();
    try {
      await api.createMenuItem({
        ...newItem,
        price: Number(newItem.price),
      });
      setNewItem({ name: '', category: 'Coffee', price: '', description: '', tag: '' });
      setShowAddForm(false);
      onNotify('New menu item added.');
      await onRefreshAll();
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleRestock(ing, amount) {
    const qty = Number(amount);
    if (!(qty > 0)) return;
    setBusyId(`ing-${ing.id}`);
    try {
      await api.restockIngredient(ing.id, qty);
      setCustomRestock((prev) => ({ ...prev, [ing.id]: '' }));
      onNotify(`Restocked ${ing.name} (+${qty} ${ing.unit}).`);
      await onRefreshAll();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {lowStock.length > 0 && (
        <div className="alert-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <AlertTriangle size={20} />
            <div>
              <strong>{lowStock.length} Ingredient(s) Running Low!</strong> Stock auto-deducts on every order.{' '}
              <span>({lowStock.map((i) => `${i.name}: ${i.stock} ${i.unit}`).join(', ')})</span>
            </div>
          </div>
        </div>
      )}

      {/* Ingredient Stock + AI Run-Out Forecast */}
      <section className="card" style={{ padding: '1.1rem' }}>
        <div style={{ marginBottom: '0.85rem' }}>
          <div className="eyebrow">Pantry &amp; Cellar</div>
          <h2 style={{ margin: 0, fontSize: '1.22rem' }}>
            Ingredients &amp; Run-Out Forecast
          </h2>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            Auto-deducts on POS &amp; QR orders (1.5× for Large, +18g beans for Extra Shot)
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Ingredient</th>
                <th>Current Stock</th>
                <th>Min Threshold</th>
                <th>AI Burn &amp; Run-Out Forecast</th>
                <th>Level</th>
                <th>Quick Restock</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((ing) => {
                const ratio = ing.min_threshold > 0 ? Math.min(ing.stock / (ing.min_threshold * 2), 1) : 1;
                const defaultBoost = ing.unit === 'g' || ing.unit === 'ml' ? 500 : 12;

                return (
                  <tr key={ing.id}>
                    <td>
                      <strong>{ing.name}</strong>
                    </td>
                    <td className="font-mono">
                      <span
                        style={{
                          fontWeight: 700,
                          color: ing.isLow ? 'var(--danger)' : 'var(--ink)',
                        }}
                      >
                        {ing.stock} {ing.unit}
                      </span>
                    </td>
                    <td className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                      {ing.min_threshold} {ing.unit}
                    </td>
                    <td style={{ fontSize: '0.78rem' }}>
                      {ing.hoursLeft !== null ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            color:
                              ing.forecastStatus === 'critical'
                                ? 'var(--danger)'
                                : ing.forecastStatus === 'warning'
                                ? 'var(--amber)'
                                : 'var(--ink-muted)',
                            fontWeight: ing.forecastStatus !== 'ok' ? 700 : 500,
                          }}
                        >
                          <Sparkles size={13} />
                          ~{ing.hoursLeft}h left ({ing.hourlyBurn} {ing.unit}/hr)
                        </span>
                      ) : (
                        <span style={{ color: 'var(--ink-muted)' }}>No usage today</span>
                      )}
                    </td>
                    <td style={{ minWidth: '130px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ flex: 1, height: '8px', background: '#efe7dc', borderRadius: '999px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.max(ratio * 100, 6)}%`,
                              height: '100%',
                              background: ing.isLow ? 'var(--danger)' : 'var(--sage)',
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: ing.isLow ? 'var(--danger)' : 'var(--sage)',
                          }}
                        >
                          {ing.isOut ? 'OUT' : ing.isLow ? 'LOW' : 'OK'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-sage"
                          disabled={busyId === `ing-${ing.id}`}
                          onClick={() => handleRestock(ing, defaultBoost)}
                        >
                          <PackagePlus size={14} /> +{defaultBoost} {ing.unit}
                        </button>
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          className="input"
                          style={{ width: '64px', padding: '0.3rem 0.45rem', fontSize: '0.78rem' }}
                          value={customRestock[ing.id] || ''}
                          onChange={(e) =>
                            setCustomRestock((prev) => ({ ...prev, [ing.id]: e.target.value }))
                          }
                        />
                        {customRestock[ing.id] && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => handleRestock(ing, customRestock[ing.id])}
                          >
                            Add
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Menu Items & Availability Toggle Section */}
      <section className="card" style={{ padding: '1.1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.9rem',
            flexWrap: 'wrap',
            gap: '0.6rem',
          }}
        >
          <div>
            <div className="eyebrow">The Menu</div>
            <h2 style={{ margin: 0, fontSize: '1.22rem' }}>
              Curated Offerings &amp; Availability
            </h2>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              Toggle &ldquo;Out of stock&rdquo; in real time or add new house specialties
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="category-tabs">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-pill ${catFilter === cat ? 'active' : ''}`}
                  onClick={() => setCatFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddForm((s) => !s)}
            >
              <Plus size={15} /> Add Menu Item
            </button>
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateMenuItem}
            style={{
              background: 'var(--surface-alt)',
              borderRadius: '12px',
              padding: '0.9rem',
              marginBottom: '1rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '0.65rem',
              alignItems: 'end',
            }}
          >
            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: 600 }}>Item Name *</label>
              <input
                required
                className="input"
                style={{ width: '100%' }}
                placeholder="e.g. Hazelnut Frappe"
                value={newItem.name}
                onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: 600 }}>Category *</label>
              <select
                className="input"
                style={{ width: '100%' }}
                value={newItem.category}
                onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
              >
                <option value="Coffee">Coffee</option>
                <option value="Tea">Tea</option>
                <option value="Snacks">Snacks</option>
                <option value="Desserts">Desserts</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: 600 }}>Price (₹) *</label>
              <input
                required
                type="number"
                min="1"
                className="input"
                style={{ width: '100%' }}
                placeholder="180"
                value={newItem.price}
                onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: 600 }}>Description</label>
              <input
                className="input"
                style={{ width: '100%' }}
                placeholder="Short description..."
                value={newItem.description}
                onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <button type="submit" className="btn btn-primary btn-sm">
                Save Item
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Price</th>
                <th>Servings Left &amp; Recipe</th>
                <th>Status Toggle</th>
              </tr>
            </thead>
            <tbody>
              {filteredMenu.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{item.name}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      {item.description}
                    </div>
                  </td>
                  <td>{item.category}</td>
                  <td className="font-mono" style={{ fontWeight: 700 }}>
                    ₹{item.price}
                  </td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {item.servingsLeft !== null && (
                      <div
                        className="font-mono"
                        style={{
                          fontWeight: 700,
                          color:
                            item.servingsLeft <= 0
                              ? 'var(--danger)'
                              : item.servingsLeft <= 4
                              ? 'var(--amber)'
                              : 'var(--sage)',
                          marginBottom: '0.15rem',
                        }}
                      >
                        {item.servingsLeft} serving(s) left
                      </div>
                    )}
                    {item.ingredients?.length > 0
                      ? item.ingredients
                          .map((r) => `${r.ingredient_name} (${r.quantity}${r.unit})`)
                          .join(', ')
                      : 'No recipe linked'}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`btn btn-sm ${item.available ? 'btn-sage' : ''}`}
                      disabled={busyId === `menu-${item.id}`}
                      onClick={() => handleToggleAvailable(item)}
                      style={
                        !item.available
                          ? {
                              background: 'var(--danger-soft)',
                              borderColor: '#f5c2be',
                              color: 'var(--danger)',
                            }
                          : undefined
                      }
                    >
                      {item.available ? (
                        <>
                          <ToggleRight size={16} /> Available
                        </>
                      ) : (
                        <>
                          <ToggleLeft size={16} /> Out of stock
                        </>
                      )}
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
