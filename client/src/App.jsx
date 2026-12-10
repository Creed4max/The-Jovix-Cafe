import { useState, useEffect, useCallback } from 'react';
import { api } from './api.js';
import { Navbar } from './components/Navbar.jsx';
import { PosView } from './components/PosView.jsx';
import { KitchenView } from './components/KitchenView.jsx';
import { MenuInventoryView } from './components/MenuInventoryView.jsx';
import { SummaryView } from './components/SummaryView.jsx';
import { ReceiptModal } from './components/ReceiptModal.jsx';
import { CustomerOrderView } from './components/CustomerOrderView.jsx';

const ROLE_DEFAULT_TAB = {
  Admin: 'pos',
  Cashier: 'pos',
  Chef: 'kitchen',
};

const ROLE_ALLOWED = {
  Admin: ['pos', 'kitchen', 'inventory', 'summary'],
  Cashier: ['pos', 'summary'],
  Chef: ['kitchen', 'inventory'],
};

function detectCustomerRoute() {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase();
  const param = new URLSearchParams(window.location.search).get('table');
  if (path.startsWith('/customer')) {
    return param ? Number(param) : 1;
  }
  if (param) {
    return Number(param);
  }
  return null;
}

export default function App() {
  const [customerTableId] = useState(detectCustomerRoute);
  const [role, setRole] = useState('Admin');
  const [activeTab, setActiveTab] = useState('pos');

  const [menu, setMenu] = useState([]);
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [serviceRequests, setServiceRequests] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [happyHourActive, setHappyHourActive] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const showToast = useCallback((message, subtext = '') => {
    setToast({ message, subtext });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  const loadAll = useCallback(async () => {
    try {
      const [menuRes, tablesRes, ordersRes, invRes, settingsRes, srRes, resvRes] =
        await Promise.all([
          api.getMenu(),
          api.getTables(),
          api.getOrders({ scope: 'today' }),
          api.getInventory(),
          api.getSettings(),
          api.getServiceRequests(),
          api.getReservations(),
        ]);
      setMenu(menuRes);
      setTables(tablesRes);
      setOrders(ordersRes);
      setInventory(invRes);
      setHappyHourActive(Boolean(settingsRes.happyHourActive));
      setServiceRequests(srRes);
      setReservations(resvRes);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      console.error('Failed to load cafe data:', err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Instant Live Sync via Server-Sent Events (SSE) + 30s fallback
  useEffect(() => {
    if (customerTableId) return;
    const es = new EventSource('/api/events');
    const refresh = () => loadAll();

    es.addEventListener('order_created', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.source === 'QR') {
          showToast(`New QR Order ${data.orderNumber}`, 'Sent directly to Kitchen Display');
        }
      } catch {
        // ignore parse error
      }
      refresh();
    });
    es.addEventListener('order_updated', refresh);
    es.addEventListener('menu_updated', refresh);
    es.addEventListener('inventory_updated', refresh);
    es.addEventListener('reservation_updated', refresh);
    es.addEventListener('service_request', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.table_name && !data.resolved) {
          showToast(`${data.table_name}: Guest ${data.request_type} request`, data.note || 'Tap Done when attended');
        }
      } catch {
        // ignore
      }
      refresh();
    });

    const fallbackId = setInterval(refresh, 30000);
    return () => {
      es.close();
      clearInterval(fallbackId);
    };
  }, [customerTableId, loadAll, showToast]);

  function handleRoleChange(nextRole) {
    setRole(nextRole);
    const allowed = ROLE_ALLOWED[nextRole] || ['pos'];
    if (!allowed.includes(activeTab)) {
      setActiveTab(ROLE_DEFAULT_TAB[nextRole] || 'pos');
    }
    showToast(`Switched view to ${nextRole} role`);
  }

  async function handleToggleHappyHour() {
    const next = !happyHourActive;
    await api.updateSettings({ happyHourActive: next });
    setHappyHourActive(next);
    showToast(
      next
        ? 'Happy Hour Activated (15% off Tea & Iced drinks)'
        : 'Happy Hour turned off'
    );
  }

  async function handleOrderPlaced(order, lowStockAlerts, customer, deductions) {
    await loadAll();
    const alertNames = (lowStockAlerts || []).map((a) => `${a.name} (${a.stock}${a.unit})`);
    const loyaltyNote = customer ? ` · Loyalty: ${customer.stamps}/10 stamps` : '';
    const stockNote =
      deductions?.length > 0
        ? `Stock reduced: ${deductions
            .slice(0, 3)
            .map((d) => `${d.name} -${d.deducted}${d.unit}`)
            .join(', ')}`
        : 'Sent to Kitchen Display';
    showToast(
      `Order ${order.order_number} placed for ${order.table_name} · ₹${order.total}${loyaltyNote}`,
      alertNames.length > 0 ? `Low-stock alert: ${alertNames.join(', ')}` : stockNote
    );
  }

  async function handleUpdateStatus(orderId, status) {
    const updated = await api.updateOrderStatus(orderId, status);
    if (receiptOrder && receiptOrder.id === orderId) {
      setReceiptOrder(updated);
    }
    showToast(`Order ${updated.order_number} marked ${status}`);
    await loadAll();
  }

  async function handleUpdateBill(orderId, payload) {
    const updated = await api.updateOrderBill(orderId, payload);
    setReceiptOrder(updated);
    showToast(
      payload.markPaid
        ? `Order ${updated.order_number} settled via ${updated.payment_method} (₹${updated.total})`
        : `Bill updated for ${updated.order_number}`
    );
    await loadAll();
  }

  async function handleResolveService(id) {
    await api.resolveServiceRequest(id);
    await loadAll();
  }

  async function handleSendBill(orderId, payload = {}) {
    const updated = await api.sendBillToCustomer(orderId, payload);
    if (receiptOrder && receiptOrder.id === orderId) {
      setReceiptOrder(updated);
    }
    showToast(
      `Bill sent to ${updated.table_name} customer page`,
      `${updated.order_number} · Total ₹${updated.total}`
    );
    await loadAll();
  }

  // Standalone Customer Page (/customer?table=4) — isolated from Staff Dashboard
  if (customerTableId) {
    return (
      <CustomerOrderView
        tableId={customerTableId}
        tables={tables}
        menu={menu}
      />
    );
  }

  const kitchenCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Preparing'
  ).length;
  const lowStockItems = inventory.filter((i) => i.isLow);

  const hour = new Date().getHours();
  const servicePeriod =
    hour < 12 ? 'Morning Service' : hour < 17 ? 'Afternoon Service' : 'Evening Service';
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="app-shell">
      <Navbar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        kitchenCount={kitchenCount}
        lowStockCount={lowStockItems.length}
        role={role}
        onChangeRole={handleRoleChange}
        happyHourActive={happyHourActive}
        onToggleHappyHour={handleToggleHappyHour}
      />

      <div className="atelier-bar">
        <div className="atelier-bar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ color: 'var(--sage)', fontWeight: 600 }}>● Live Sync</span>
            <span>·</span>
            <strong style={{ color: 'var(--ink)', fontWeight: 600 }}>{servicePeriod}</strong>
            <span>·</span>
            <span>{todayLabel}</span>
          </div>
          <div style={{ fontStyle: 'italic' }}>
            Crafted with warmth, served with precision.
          </div>
        </div>
      </div>

      <main className="main-content">
        {activeTab === 'pos' && (
          <PosView
            tables={tables}
            menu={menu}
            lowStockItems={lowStockItems}
            serviceRequests={serviceRequests}
            reservations={reservations}
            happyHourActive={happyHourActive}
            onOrderPlaced={handleOrderPlaced}
            onUpdateStatus={handleUpdateStatus}
            onOpenReceipt={setReceiptOrder}
            onSendBill={handleSendBill}
            onGoToInventory={() => setActiveTab('inventory')}
            onResolveService={handleResolveService}
            onRefreshAll={loadAll}
          />
        )}

        {activeTab === 'kitchen' && (
          <KitchenView
            orders={orders}
            onUpdateStatus={handleUpdateStatus}
            onRefresh={loadAll}
          />
        )}

        {activeTab === 'inventory' && (
          <MenuInventoryView
            menu={menu}
            inventory={inventory}
            onRefreshAll={loadAll}
            onNotify={(msg) => showToast(msg)}
          />
        )}

        {activeTab === 'summary' && (
          <SummaryView
            orders={orders}
            onUpdateStatus={handleUpdateStatus}
            onOpenReceipt={setReceiptOrder}
            refreshKey={refreshKey}
          />
        )}
      </main>

      {receiptOrder && (
        <ReceiptModal
          order={receiptOrder}
          onClose={() => setReceiptOrder(null)}
          onUpdateBill={handleUpdateBill}
          onSendBill={handleSendBill}
        />
      )}

      {toast && (
        <div className="toast-banner" role="status">
          <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{toast.message}</div>
          {toast.subtext && (
            <div style={{ fontSize: '0.76rem', color: '#e6c3a5' }}>{toast.subtext}</div>
          )}
        </div>
      )}
    </div>
  );
}
