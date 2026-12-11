import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, initDatabase } from './db.js';
import {
  getRecommendations,
  getDailyInsights,
  getStockForecast,
  parseNaturalLanguageOrder,
} from './ai.js';
import { SIZE_SURCHARGE, ADDON_PRICES, evaluatePromotions } from './promotions.js';
import {
  attachUser,
  clearSessionCookie,
  createSessionToken,
  requireAuth,
  setSessionCookie,
  verifyCredentials,
} from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
initDatabase();

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3001;
const sseClients = new Set();

const vibeState = {
  'Indie Acoustic': 5,
  'Monsoon Jazz': 4,
  'Sufi Lo-Fi': 6,
  '90s Classics': 3,
};

function broadcast(event, data = {}) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

app.use(cors());
app.use(express.json());
app.use(attachUser);

// ---- STAFF AUTHENTICATION ----
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = verifyCredentials(username, password);
  if (!user) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  const token = createSessionToken(user);
  setSessionCookie(req, res, token);
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not signed in.' });
  }
  res.json({ user: req.user });
});

function formatOrder(orderRow) {
  if (!orderRow) return null;
  const items = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(orderRow.id);
  return { ...orderRow, items };
}

function getHappyHourActive() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'happy_hour_active'").get();
  return row?.value === '1';
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/vibes', (_req, res) => {
  res.json({ vibes: vibeState });
});

app.post('/api/vibes/vote', (req, res) => {
  const mood = String(req.body?.mood || '');
  if (!(mood in vibeState)) {
    return res.status(400).json({ error: 'Invalid mood option.' });
  }
  vibeState[mood] += 1;
  broadcast('vibe_updated', { vibes: vibeState, latestMood: mood });
  res.json({ vibes: vibeState });
});

// ---- REAL-TIME SSE STREAM ----
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  sseClients.add(res);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

app.get('/api/network-info', requireAuth('Admin', 'Cashier', 'Chef'), (req, res) => {
  const nets = os.networkInterfaces();
  const interfaces = [];
  for (const [name, list] of Object.entries(nets)) {
    for (const item of list || []) {
      if (item.family === 'IPv4' && !item.internal) {
        interfaces.push({ name, address: item.address });
      }
    }
  }
  const preferred =
    interfaces.find((i) => /wi-?fi|wlan|ethernet/i.test(i.name)) || interfaces[0] || null;
  const proto = req.protocol || 'http';
  const reqPort = req.get('host')?.split(':')[1] || String(PORT);
  const lanOrigin = preferred ? `${proto}://${preferred.address}:${reqPort}` : null;

  res.json({
    port: Number(reqPort),
    lanOrigin,
    interfaces,
  });
});

// ---- SETTINGS (Happy Hour toggle) ----
app.get('/api/settings', (_req, res) => {
  res.json({ happyHourActive: getHappyHourActive() });
});

app.patch('/api/settings', requireAuth('Admin'), (req, res) => {
  if (typeof req.body?.happyHourActive === 'boolean') {
    db.prepare(
      "INSERT INTO settings (key, value) VALUES ('happy_hour_active', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).run(req.body.happyHourActive ? '1' : '0');
  }
  res.json({ happyHourActive: getHappyHourActive() });
});

// ---- MENU ROUTES ----
app.get('/api/menu', (_req, res) => {
  const items = db
    .prepare('SELECT * FROM menu_items ORDER BY category ASC, id ASC')
    .all();

  const recipes = db
    .prepare(`
      SELECT mr.menu_item_id, i.id AS ingredient_id, i.name AS ingredient_name,
             mr.quantity, i.unit, i.stock, i.min_threshold
      FROM menu_recipes mr
      JOIN ingredients i ON i.id = mr.ingredient_id
    `)
    .all();

  const recipeByMenu = new Map();
  for (const r of recipes) {
    if (!recipeByMenu.has(r.menu_item_id)) recipeByMenu.set(r.menu_item_id, []);
    recipeByMenu.get(r.menu_item_id).push(r);
  }

  res.json(
    items.map((item) => {
      const ings = recipeByMenu.get(item.id) || [];
      const servingsLeft =
        ings.length > 0
          ? Math.min(...ings.map((r) => Math.floor(r.stock / r.quantity)))
          : null;
      return {
        ...item,
        available: Boolean(item.available),
        servingsLeft,
        ingredients: ings,
      };
    })
  );
});

app.post('/api/menu', requireAuth('Admin', 'Chef'), (req, res) => {
  const { name, category, price, description = '', tag = '' } = req.body || {};
  const validCategories = ['Coffee', 'Tea', 'Snacks', 'Desserts'];
  if (!name || !validCategories.includes(category) || Number(price) <= 0) {
    return res.status(400).json({ error: 'Valid name, category, and positive price are required.' });
  }

  const info = db
    .prepare('INSERT INTO menu_items (name, category, price, description, tag, available) VALUES (?, ?, ?, ?, ?, 1)')
    .run(name.trim(), category, Number(price), description.trim(), tag.trim());

  const created = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(Number(info.lastInsertRowid));
  broadcast('menu_updated', { id: created.id });
  res.status(201).json({ ...created, available: Boolean(created.available), ingredients: [] });
});

app.patch('/api/menu/:id', requireAuth('Admin', 'Chef'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Menu item not found' });

  const nextAvailable =
    typeof req.body.available === 'boolean' ? (req.body.available ? 1 : 0) : existing.available;
  const nextPrice = req.body.price !== undefined ? Number(req.body.price) : existing.price;
  const nextName = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
  const nextDesc =
    req.body.description !== undefined ? String(req.body.description).trim() : existing.description;

  db.prepare('UPDATE menu_items SET name = ?, price = ?, description = ?, available = ? WHERE id = ?').run(
    nextName || existing.name,
    nextPrice > 0 ? nextPrice : existing.price,
    nextDesc,
    nextAvailable,
    id
  );

  const updated = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  broadcast('menu_updated', { id: updated.id });
  res.json({ ...updated, available: Boolean(updated.available) });
});

// ---- TABLES ROUTES ----
app.get('/api/tables', (_req, res) => {
  const tables = db.prepare('SELECT * FROM cafe_tables ORDER BY id ASC').all();
  const activeOrders = db
    .prepare(`
      SELECT o.*, t.name AS table_name
      FROM orders o
      JOIN cafe_tables t ON t.id = o.table_id
      WHERE o.status != 'Paid'
      ORDER BY o.created_at ASC
    `)
    .all()
    .map(formatOrder);

  const byTable = new Map();
  for (const ord of activeOrders) {
    if (!byTable.has(ord.table_id)) byTable.set(ord.table_id, []);
    byTable.get(ord.table_id).push(ord);
  }

  res.json(
    tables.map((t) => ({
      ...t,
      activeOrders: byTable.get(t.id) || [],
    }))
  );
});

app.get('/api/tables/:id/orders', (req, res) => {
  const tableId = Number(req.params.id);
  const rows = db
    .prepare(`
      SELECT o.*, t.name AS table_name
      FROM orders o
      JOIN cafe_tables t ON t.id = o.table_id
      WHERE o.table_id = ? AND date(o.created_at) = date('now', 'localtime')
      ORDER BY o.id DESC
      LIMIT 10
    `)
    .all(tableId);
  res.json(rows.map(formatOrder));
});

// ---- LOYALTY CUSTOMERS ----
app.get('/api/customers/:phone', (req, res) => {
  const phone = String(req.params.phone || '').replace(/\D/g, '');
  if (phone.length < 7) {
    return res.status(400).json({ error: 'Enter a valid phone number.' });
  }
  const customer = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone);
  res.json({
    found: Boolean(customer),
    customer: customer || { phone, name: '', stamps: 0, total_orders: 0 },
    rewardReady: (customer?.stamps || 0) >= 10,
  });
});

// ---- ORDERS ROUTES ----
app.get('/api/orders', requireAuth('Admin', 'Cashier', 'Chef'), (req, res) => {
  const { status, scope } = req.query;
  let query = `
    SELECT o.*, t.name AS table_name
    FROM orders o
    JOIN cafe_tables t ON t.id = o.table_id
  `;
  const conditions = [];
  const params = [];

  if (status) {
    const statuses = String(status)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (statuses.length > 0) {
      conditions.push(`o.status IN (${statuses.map(() => '?').join(',')})`);
      params.push(...statuses);
    }
  }

  if (scope === 'today') {
    conditions.push(`date(o.created_at) = date('now', 'localtime')`);
  } else if (scope === 'active') {
    conditions.push(`o.status != 'Paid'`);
  }

  if (conditions.length > 0) {
    query += ` WHERE ${conditions.join(' AND ')}`;
  }

  query += ' ORDER BY o.created_at DESC, o.id DESC';
  const rows = db.prepare(query).all(...params);
  res.json(rows.map(formatOrder));
});

app.get('/api/orders/:id', (req, res) => {
  const row = db
    .prepare(`
      SELECT o.*, t.name AS table_name
      FROM orders o
      JOIN cafe_tables t ON t.id = o.table_id
      WHERE o.id = ?
    `)
    .get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Order not found.' });
  res.json(formatOrder(row));
});

app.post('/api/orders', (req, res) => {
  const {
    tableId,
    items,
    discountPercent = 0,
    notes = '',
    paymentMethod = 'Cash',
    customerPhone = '',
    redeemLoyalty = false,
    source = 'POS',
  } = req.body || {};

  const table = db.prepare('SELECT * FROM cafe_tables WHERE id = ?').get(Number(tableId));
  if (!table) {
    return res.status(400).json({ error: 'Please select a valid table.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one item.' });
  }

  const cleanPhone = String(customerPhone || '').replace(/\D/g, '');
  const validPay = ['Cash', 'UPI', 'Card'].includes(paymentMethod) ? paymentMethod : 'Cash';
  const cleanSource = req.user ? (source === 'QR' ? 'QR' : 'POS') : 'QR';
  const safeDiscountPercent = req.user ? discountPercent : 0;

  try {
    db.exec('BEGIN');

    let subtotal = 0;
    const resolvedItems = [];
    const getMenuItem = db.prepare('SELECT * FROM menu_items WHERE id = ?');

    for (const entry of items) {
      const qty = Number(entry.quantity) || 0;
      if (qty <= 0) continue;
      const menuItem = getMenuItem.get(Number(entry.menuItemId));
      if (!menuItem) {
        throw new Error(`Menu item #${entry.menuItemId} does not exist.`);
      }
      if (!menuItem.available) {
        throw new Error(`"${menuItem.name}" is currently marked Out of stock.`);
      }

      const isDrink = menuItem.category === 'Coffee' || menuItem.category === 'Tea';
      const size = isDrink && entry.size === 'Large' ? 'Large' : 'Regular';
      const sizeExtra = isDrink ? (SIZE_SURCHARGE[size] || 0) : 0;

      const cleanAddons = Array.isArray(entry.addons)
        ? entry.addons.filter((a) => ADDON_PRICES[a] !== undefined)
        : [];
      const addonsExtra = cleanAddons.reduce((s, a) => s + ADDON_PRICES[a], 0);
      const effectiveUnitPrice = menuItem.price + sizeExtra + addonsExtra;

      subtotal += effectiveUnitPrice * qty;
      resolvedItems.push({
        menuItem,
        quantity: qty,
        size,
        addons: cleanAddons,
        addonsExtra: sizeExtra + addonsExtra,
        effectiveUnitPrice,
        notes: String(entry.notes || '').trim(),
      });
    }

    if (resolvedItems.length === 0) {
      throw new Error('Order must contain at least one item with quantity >= 1.');
    }

    const promo = evaluatePromotions(resolvedItems, getHappyHourActive(), safeDiscountPercent);
    let discountAmount = Math.round((subtotal * promo.pct) / 100);
    let promoLabel = promo.label;

    // Loyalty free drink redemption (up to 1 drink value if customer has >= 10 stamps)
    let loyaltyRedeemed = 0;
    if (cleanPhone.length >= 7) {
      db.prepare('INSERT OR IGNORE INTO customers (phone, stamps, total_orders) VALUES (?, 0, 0)').run(cleanPhone);
      const cust = db.prepare('SELECT * FROM customers WHERE phone = ?').get(cleanPhone);
      if (redeemLoyalty && cust && cust.stamps >= 10) {
        const drinkItems = resolvedItems.filter(
          (r) => r.menuItem.category === 'Coffee' || r.menuItem.category === 'Tea'
        );
        const freeCredit =
          drinkItems.length > 0
            ? Math.min(...drinkItems.map((d) => d.effectiveUnitPrice))
            : Math.min(160, subtotal);

        discountAmount = Math.min(subtotal, discountAmount + freeCredit);
        loyaltyRedeemed = 1;
        promoLabel = promoLabel ? `${promoLabel} + Loyalty Free Drink` : 'Loyalty Free Drink';
        db.prepare('UPDATE customers SET stamps = MAX(0, stamps - 10), total_orders = total_orders + 1 WHERE id = ?').run(cust.id);
      } else if (cust) {
        db.prepare('UPDATE customers SET stamps = stamps + 1, total_orders = total_orders + 1 WHERE id = ?').run(cust.id);
      }
    }

    const taxable = Math.max(0, subtotal - discountAmount);
    const gstRate = 0.05;
    const gstAmount = Math.round(taxable * gstRate);
    const total = taxable + gstAmount;

    const maxRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM orders').get();
    const orderNumber = `ORD-${1001 + Number(maxRow.maxId)}`;

    const orderRes = db
      .prepare(`
        INSERT INTO orders (
          order_number, table_id, status, subtotal, gst_rate, gst_amount,
          discount_percent, discount_amount, total, notes, payment_method,
          promo_label, customer_phone, loyalty_redeemed, source
        ) VALUES (?, ?, 'Pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        orderNumber,
        table.id,
        subtotal,
        gstRate,
        gstAmount,
        promo.pct,
        discountAmount,
        total,
        String(notes || '').trim(),
        validPay,
        promoLabel,
        cleanPhone,
        loyaltyRedeemed,
        cleanSource
      );

    const orderId = Number(orderRes.lastInsertRowid);
    const insertItem = db.prepare(`
      INSERT INTO order_items (
        order_id, menu_item_id, item_name, category, unit_price, quantity, size, addons, addons_price, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const getRecipes = db.prepare(
      'SELECT mr.ingredient_id, mr.quantity, i.name AS ingredient_name, i.unit FROM menu_recipes mr JOIN ingredients i ON i.id = mr.ingredient_id WHERE mr.menu_item_id = ?'
    );
    const deductStock = db.prepare(
      'UPDATE ingredients SET stock = MAX(0, ROUND(stock - ?, 2)) WHERE id = ?'
    );
    const getIngByName = db.prepare('SELECT id, name, unit FROM ingredients WHERE name = ?');
    const coffeeBeansIng = getIngByName.get('Coffee Beans');
    const oatMilkIng = getIngByName.get('Oat Milk');
    const cheeseIng = getIngByName.get('Amul Butter & Cheese');

    const touchedIngredients = new Map(); // id -> amount deducted

    const recordDeduct = (ingId, amount) => {
      deductStock.run(amount, ingId);
      touchedIngredients.set(ingId, (touchedIngredients.get(ingId) || 0) + amount);
    };

    for (const item of resolvedItems) {
      const displayNotes = [
        item.size !== 'Regular' ? item.size : '',
        item.addons.length > 0 ? item.addons.join(', ') : '',
        item.notes,
      ]
        .filter(Boolean)
        .join(' · ');

      insertItem.run(
        orderId,
        item.menuItem.id,
        item.menuItem.name,
        item.menuItem.category,
        item.effectiveUnitPrice,
        item.quantity,
        item.size,
        item.addons.join(', '),
        item.addonsExtra,
        displayNotes
      );

      const sizeFactor = item.size === 'Large' ? 1.5 : 1;
      const usesOatMilk = item.addons.includes('Oat Milk');
      const recipes = getRecipes.all(item.menuItem.id);
      for (const r of recipes) {
        if (usesOatMilk && r.ingredient_name === 'Whole Milk' && oatMilkIng) {
          recordDeduct(oatMilkIng.id, r.quantity * item.quantity * sizeFactor);
        } else {
          recordDeduct(r.ingredient_id, r.quantity * item.quantity * sizeFactor);
        }
      }

      if (item.addons.includes('Extra Shot') && coffeeBeansIng) {
        recordDeduct(coffeeBeansIng.id, 18 * item.quantity);
      }
      if (item.addons.includes('Extra Cheese') && cheeseIng) {
        recordDeduct(cheeseIng.id, 20 * item.quantity);
      }
    }

    // Auto-mark menu items Out of stock if any required ingredient has < 1 serving left
    const depletedMenuRows = db
      .prepare(`
        SELECT DISTINCT mr.menu_item_id
        FROM menu_recipes mr
        JOIN ingredients i ON i.id = mr.ingredient_id
        WHERE i.stock < mr.quantity
      `)
      .all();
    const markOut = db.prepare('UPDATE menu_items SET available = 0 WHERE id = ?');
    for (const row of depletedMenuRows) {
      markOut.run(row.menu_item_id);
    }

    db.exec('COMMIT');

    const createdOrder = db
      .prepare(`
        SELECT o.*, t.name AS table_name
        FROM orders o
        JOIN cafe_tables t ON t.id = o.table_id
        WHERE o.id = ?
      `)
      .get(orderId);

    const lowStockAlerts = db
      .prepare('SELECT * FROM ingredients WHERE stock <= min_threshold ORDER BY stock ASC')
      .all()
      .filter((ing) => touchedIngredients.has(ing.id) || ing.stock <= ing.min_threshold);

    const deductions = [];
    const getIngRow = db.prepare('SELECT id, name, unit, stock FROM ingredients WHERE id = ?');
    for (const [ingId, amt] of touchedIngredients.entries()) {
      const row = getIngRow.get(ingId);
      if (row) {
        deductions.push({
          id: row.id,
          name: row.name,
          deducted: Number(amt.toFixed(1)),
          remaining: row.stock,
          unit: row.unit,
        });
      }
    }

    const customer = cleanPhone.length >= 7
      ? db.prepare('SELECT * FROM customers WHERE phone = ?').get(cleanPhone)
      : null;

    broadcast('order_created', {
      orderId: createdOrder.id,
      tableId: createdOrder.table_id,
      orderNumber: createdOrder.order_number,
      source: createdOrder.source,
    });

    res.status(201).json({
      order: formatOrder(createdOrder),
      lowStockAlerts,
      deductions,
      customer,
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    res.status(400).json({ error: err.message || 'Failed to place order.' });
  }
});

app.patch('/api/orders/:id/status', requireAuth('Admin', 'Cashier', 'Chef'), (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  const valid = ['Pending', 'Preparing', 'Served', 'Paid'];
  if (!valid.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  if (status === 'Paid') {
    db.prepare(`
      UPDATE orders
      SET status = 'Paid', updated_at = datetime('now', 'localtime'), paid_at = COALESCE(paid_at, datetime('now', 'localtime'))
      WHERE id = ?
    `).run(id);
  } else {
    db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`).run(
      status,
      id
    );
  }

  const updated = db
    .prepare(`SELECT o.*, t.name AS table_name FROM orders o JOIN cafe_tables t ON t.id = o.table_id WHERE o.id = ?`)
    .get(id);
  broadcast('order_updated', { orderId: updated.id, tableId: updated.table_id, status: updated.status });
  res.json(formatOrder(updated));
});

app.patch('/api/orders/:id/bill', requireAuth('Admin', 'Cashier'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  const cleanDiscount =
    req.body.discountPercent !== undefined
      ? Math.min(Math.max(Number(req.body.discountPercent) || 0, 0), 100)
      : existing.discount_percent;
  const markPaid = Boolean(req.body.markPaid);
  const paymentMethod = ['Cash', 'UPI', 'Card'].includes(req.body.paymentMethod)
    ? req.body.paymentMethod
    : existing.payment_method || 'Cash';

  const discountAmount = Math.round((existing.subtotal * cleanDiscount) / 100);
  const taxable = existing.subtotal - discountAmount;
  const gstAmount = Math.round(taxable * existing.gst_rate);
  const total = taxable + gstAmount;

  if (markPaid) {
    db.prepare(`
      UPDATE orders
      SET discount_percent = ?, discount_amount = ?, gst_amount = ?, total = ?,
          payment_method = ?, status = 'Paid', updated_at = datetime('now', 'localtime'),
          paid_at = COALESCE(paid_at, datetime('now', 'localtime'))
      WHERE id = ?
    `).run(cleanDiscount, discountAmount, gstAmount, total, paymentMethod, id);
  } else {
    db.prepare(`
      UPDATE orders
      SET discount_percent = ?, discount_amount = ?, gst_amount = ?, total = ?,
          payment_method = ?, updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(cleanDiscount, discountAmount, gstAmount, total, paymentMethod, id);
  }

  const updated = db
    .prepare(`SELECT o.*, t.name AS table_name FROM orders o JOIN cafe_tables t ON t.id = o.table_id WHERE o.id = ?`)
    .get(id);
  broadcast('order_updated', { orderId: updated.id, tableId: updated.table_id, status: updated.status });
  res.json(formatOrder(updated));
});

app.post('/api/orders/:id/send-bill', requireAuth('Admin', 'Cashier'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  const cleanDiscount =
    req.body?.discountPercent !== undefined
      ? Math.min(Math.max(Number(req.body.discountPercent) || 0, 0), 100)
      : existing.discount_percent;
  const paymentMethod = ['Cash', 'UPI', 'Card'].includes(req.body?.paymentMethod)
    ? req.body.paymentMethod
    : existing.payment_method || 'UPI';

  const discountAmount =
    req.body?.discountPercent !== undefined
      ? Math.round((existing.subtotal * cleanDiscount) / 100)
      : existing.discount_amount;
  const taxable = Math.max(0, existing.subtotal - discountAmount);
  const gstAmount = Math.round(taxable * existing.gst_rate);
  const total = taxable + gstAmount;

  db.prepare(`
    UPDATE orders
    SET discount_percent = ?, discount_amount = ?, gst_amount = ?, total = ?,
        payment_method = ?, bill_sent = 1, bill_sent_at = datetime('now', 'localtime'),
        updated_at = datetime('now', 'localtime')
    WHERE id = ?
  `).run(cleanDiscount, discountAmount, gstAmount, total, paymentMethod, id);

  const updated = db
    .prepare(`SELECT o.*, t.name AS table_name FROM orders o JOIN cafe_tables t ON t.id = o.table_id WHERE o.id = ?`)
    .get(id);
  const formatted = formatOrder(updated);
  broadcast('bill_sent', {
    orderId: formatted.id,
    tableId: formatted.table_id,
    orderNumber: formatted.order_number,
    total: formatted.total,
  });
  broadcast('order_updated', {
    orderId: formatted.id,
    tableId: formatted.table_id,
    status: formatted.status,
  });
  res.json(formatted);
});

// ---- GUEST SERVICE REQUESTS (Call Waiter / Request Bill) ----
app.get('/api/service-requests', requireAuth('Admin', 'Cashier'), (_req, res) => {
  const rows = db
    .prepare(`
      SELECT sr.*, t.name AS table_name
      FROM service_requests sr
      JOIN cafe_tables t ON t.id = sr.table_id
      WHERE sr.status = 'Open'
      ORDER BY sr.created_at DESC, sr.id DESC
    `)
    .all();
  res.json(rows);
});

app.post('/api/service-requests', (req, res) => {
  const tableId = Number(req.body?.tableId);
  const type = ['Waiter', 'Bill', 'Water'].includes(req.body?.type) ? req.body.type : 'Waiter';
  const note = String(req.body?.note || '').trim();
  const table = db.prepare('SELECT * FROM cafe_tables WHERE id = ?').get(tableId);
  if (!table) return res.status(400).json({ error: 'Valid table is required.' });

  const info = db
    .prepare("INSERT INTO service_requests (table_id, request_type, note, status) VALUES (?, ?, ?, 'Open')")
    .run(table.id, type, note);

  const created = db
    .prepare(`
      SELECT sr.*, t.name AS table_name
      FROM service_requests sr
      JOIN cafe_tables t ON t.id = sr.table_id
      WHERE sr.id = ?
    `)
    .get(Number(info.lastInsertRowid));

  broadcast('service_request', created);
  res.status(201).json(created);
});

app.patch('/api/service-requests/:id/resolve', requireAuth('Admin', 'Cashier'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM service_requests WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Service request not found.' });

  db.prepare("UPDATE service_requests SET status = 'Resolved' WHERE id = ?").run(id);
  broadcast('service_request', { id, resolved: true });
  res.json({ ok: true, id });
});

// ---- TABLE RESERVATIONS & WAITLIST ----
app.get('/api/reservations', requireAuth('Admin', 'Cashier'), (_req, res) => {
  const rows = db
    .prepare(`
      SELECT r.*, t.name AS table_name
      FROM reservations r
      LEFT JOIN cafe_tables t ON t.id = r.table_id
      WHERE r.status IN ('Confirmed', 'Waitlist')
      ORDER BY CASE WHEN r.status = 'Confirmed' THEN 0 ELSE 1 END, r.id ASC
    `)
    .all();
  res.json(rows);
});

app.post('/api/reservations', requireAuth('Admin', 'Cashier'), (req, res) => {
  const {
    tableId = null,
    guestName,
    phone = '',
    guestsCount = 2,
    timeSlot = '',
    status = 'Confirmed',
  } = req.body || {};

  if (!guestName || !String(guestName).trim()) {
    return res.status(400).json({ error: 'Guest name is required.' });
  }
  const cleanStatus = status === 'Waitlist' ? 'Waitlist' : 'Confirmed';
  const cleanTableId = cleanStatus === 'Confirmed' && tableId ? Number(tableId) : null;
  if (cleanStatus === 'Confirmed' && !cleanTableId) {
    return res.status(400).json({ error: 'Select a table for a confirmed reservation.' });
  }

  const info = db
    .prepare(`
      INSERT INTO reservations (table_id, guest_name, phone, guests_count, time_slot, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      cleanTableId,
      String(guestName).trim(),
      String(phone || '').trim(),
      Math.max(1, Number(guestsCount) || 2),
      String(timeSlot || (cleanStatus === 'Waitlist' ? 'Walk-in' : '7:00 PM')).trim(),
      cleanStatus
    );

  const created = db
    .prepare(`
      SELECT r.*, t.name AS table_name
      FROM reservations r
      LEFT JOIN cafe_tables t ON t.id = r.table_id
      WHERE r.id = ?
    `)
    .get(Number(info.lastInsertRowid));

  broadcast('reservation_updated', created);
  res.status(201).json(created);
});

app.patch('/api/reservations/:id', requireAuth('Admin', 'Cashier'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Reservation not found.' });

  const nextStatus = ['Confirmed', 'Waitlist', 'Seated', 'Cancelled'].includes(req.body?.status)
    ? req.body.status
    : existing.status;
  const nextTableId =
    req.body?.tableId !== undefined ? (req.body.tableId ? Number(req.body.tableId) : null) : existing.table_id;

  db.prepare('UPDATE reservations SET status = ?, table_id = ? WHERE id = ?').run(
    nextStatus,
    nextTableId,
    id
  );

  const updated = db
    .prepare(`
      SELECT r.*, t.name AS table_name
      FROM reservations r
      LEFT JOIN cafe_tables t ON t.id = r.table_id
      WHERE r.id = ?
    `)
    .get(id);

  broadcast('reservation_updated', updated);
  res.json(updated);
});

app.post('/api/orders/:id/feedback', (req, res) => {
  const id = Number(req.params.id);
  const rating = Number(req.body?.rating);
  const feedback = String(req.body?.feedback || '').trim();
  if (!(rating >= 1 && rating <= 5)) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  db.prepare('UPDATE orders SET rating = ?, feedback = ? WHERE id = ?').run(rating, feedback, id);
  const updated = db
    .prepare(`SELECT o.*, t.name AS table_name FROM orders o JOIN cafe_tables t ON t.id = o.table_id WHERE o.id = ?`)
    .get(id);
  res.json(formatOrder(updated));
});

// ---- INVENTORY ROUTES ----
app.get('/api/inventory', requireAuth('Admin', 'Chef'), (_req, res) => {
  const forecast = getStockForecast();
  forecast.sort((a, b) => {
    const aLow = a.stock <= a.min_threshold ? 1 : 0;
    const bLow = b.stock <= b.min_threshold ? 1 : 0;
    if (aLow !== bLow) return bLow - aLow;
    return a.name.localeCompare(b.name);
  });
  res.json(
    forecast.map((r) => ({
      ...r,
      isLow: r.stock <= r.min_threshold,
      isOut: r.stock <= 0,
    }))
  );
});

function syncMenuAvailabilityFromStock() {
  // Re-enable items whose recipe ingredients are all sufficient; mark out if any are depleted
  const allMenu = db.prepare('SELECT id, available FROM menu_items').all();
  const checkDepleted = db.prepare(`
    SELECT COUNT(*) AS cnt
    FROM menu_recipes mr
    JOIN ingredients i ON i.id = mr.ingredient_id
    WHERE mr.menu_item_id = ? AND i.stock < mr.quantity
  `);
  const hasRecipe = db.prepare('SELECT COUNT(*) AS cnt FROM menu_recipes WHERE menu_item_id = ?');
  const setAvail = db.prepare('UPDATE menu_items SET available = ? WHERE id = ?');

  for (const m of allMenu) {
    if (hasRecipe.get(m.id).cnt === 0) continue;
    const depleted = checkDepleted.get(m.id).cnt > 0;
    if (depleted && m.available === 1) {
      setAvail.run(0, m.id);
    } else if (!depleted && m.available === 0) {
      setAvail.run(1, m.id);
    }
  }
}

app.post('/api/inventory/:id/restock', requireAuth('Admin', 'Chef'), (req, res) => {
  const id = Number(req.params.id);
  const amount = Number(req.body?.amount);
  if (!(amount > 0)) {
    return res.status(400).json({ error: 'Restock amount must be positive.' });
  }
  const existing = db.prepare('SELECT * FROM ingredients WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Ingredient not found.' });

  db.prepare('UPDATE ingredients SET stock = ROUND(stock + ?, 2) WHERE id = ?').run(amount, id);
  syncMenuAvailabilityFromStock();
  const updated = db.prepare('SELECT * FROM ingredients WHERE id = ?').get(id);
  broadcast('inventory_updated', { id: updated.id });
  res.json({
    ...updated,
    isLow: updated.stock <= updated.min_threshold,
    isOut: updated.stock <= 0,
  });
});

app.patch('/api/inventory/:id', requireAuth('Admin', 'Chef'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM ingredients WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Ingredient not found.' });

  const nextStock = req.body.stock !== undefined ? Math.max(0, Number(req.body.stock)) : existing.stock;
  const nextMin =
    req.body.min_threshold !== undefined
      ? Math.max(0, Number(req.body.min_threshold))
      : existing.min_threshold;

  db.prepare('UPDATE ingredients SET stock = ?, min_threshold = ? WHERE id = ?').run(
    nextStock,
    nextMin,
    id
  );
  syncMenuAvailabilityFromStock();
  const updated = db.prepare('SELECT * FROM ingredients WHERE id = ?').get(id);
  broadcast('inventory_updated', { id: updated.id });
  res.json({
    ...updated,
    isLow: updated.stock <= updated.min_threshold,
    isOut: updated.stock <= 0,
  });
});

// ---- AI RECOMMENDATIONS & NLP ORDER PARSER ----
app.get('/api/recommendations', (req, res) => {
  const raw = String(req.query.items || '');
  const itemIds = raw
    .split(',')
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  const recommendations = getRecommendations(itemIds, 3);
  res.json({ recommendations });
});

app.post('/api/ai/parse-order', requireAuth('Admin', 'Cashier'), (req, res) => {
  const text = String(req.body?.text || '');
  const parsed = parseNaturalLanguageOrder(text);
  res.json(parsed);
});

// ---- DAILY SALES SUMMARY & ANALYTICS ----
app.get('/api/analytics/daily', requireAuth('Admin', 'Cashier'), (_req, res) => {
  const totals = db
    .prepare(`
      SELECT
        COUNT(*) AS totalOrders,
        COALESCE(SUM(total), 0) AS totalSales,
        COALESCE(SUM(CASE WHEN status = 'Paid' THEN total ELSE 0 END), 0) AS paidSales,
        COALESCE(SUM(CASE WHEN status != 'Paid' THEN 1 ELSE 0 END), 0) AS activeOrdersCount,
        COALESCE(SUM(gst_amount), 0) AS totalGst,
        COALESCE(SUM(discount_amount), 0) AS totalDiscount
      FROM orders
      WHERE date(created_at) = date('now', 'localtime')
    `)
    .get();

  const bestSellers = db
    .prepare(`
      SELECT oi.menu_item_id, oi.item_name, oi.category,
             SUM(oi.quantity) AS units_sold,
             SUM(oi.quantity * oi.unit_price) AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE date(o.created_at) = date('now', 'localtime')
      GROUP BY oi.menu_item_id, oi.item_name, oi.category
      ORDER BY units_sold DESC, revenue DESC
      LIMIT 6
    `)
    .all();

  const categoryBreakdown = db
    .prepare(`
      SELECT oi.category,
             SUM(oi.quantity) AS units_sold,
             SUM(oi.quantity * oi.unit_price) AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE date(o.created_at) = date('now', 'localtime')
      GROUP BY oi.category
      ORDER BY revenue DESC
    `)
    .all();

  const paymentBreakdown = db
    .prepare(`
      SELECT COALESCE(payment_method, 'Cash') AS method,
             COUNT(*) AS orders,
             COALESCE(SUM(total), 0) AS revenue
      FROM orders
      WHERE date(created_at) = date('now', 'localtime')
      GROUP BY method
      ORDER BY revenue DESC
    `)
    .all();

  const statusCountsRows = db
    .prepare(`
      SELECT status, COUNT(*) AS count
      FROM orders
      WHERE date(created_at) = date('now', 'localtime')
      GROUP BY status
    `)
    .all();
  const statusCounts = { Pending: 0, Preparing: 0, Served: 0, Paid: 0 };
  for (const r of statusCountsRows) {
    statusCounts[r.status] = r.count;
  }

  const hourlyRows = db
    .prepare(`
      SELECT CAST(strftime('%H', created_at) AS INTEGER) AS hour,
             COUNT(*) AS orders,
             COALESCE(SUM(total), 0) AS revenue
      FROM orders
      WHERE date(created_at) = date('now', 'localtime')
      GROUP BY hour
      ORDER BY hour ASC
    `)
    .all();

  const avgOrderValue =
    totals.totalOrders > 0 ? Math.round(totals.totalSales / totals.totalOrders) : 0;

  res.json({
    summary: {
      ...totals,
      avgOrderValue,
    },
    bestSellers,
    categoryBreakdown,
    paymentBreakdown,
    statusCounts,
    hourlySales: hourlyRows,
    insights: getDailyInsights(),
  });
});

// Serve built client in production if dist exists
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Cafe Management Server listening on http://0.0.0.0:${PORT}`);
});
