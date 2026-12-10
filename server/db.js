import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'cafe.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

const MENU_CATALOG = [
  // Coffee (7)
  ['South Indian Filter Coffee', 'Coffee', 120, 'Traditional brass-dabara chicory decoction with frothy boiled milk', 'Bestseller', 1],
  ['Iced Cold Coffee', 'Coffee', 160, 'Classic Indian cafe thick blended cold coffee with cocoa & vanilla', 'Bestseller', 1],
  ['Jaggery Espresso Latte', 'Coffee', 170, 'Double roasted espresso sweetened with organic palm jaggery', 'Signature', 1],
  ['Cinnamon Mocha', 'Coffee', 180, 'Dark chocolate espresso infused with warm Dalchini spice', 'Classic', 1],
  ['Chikmagalur Pour Over', 'Coffee', 160, 'Single-estate Arabica hand-brewed with notes of roasted hazelnut', 'Single Origin', 1],
  ['Cardamom Cold Brew', 'Coffee', 170, '18-hour slow-steeped Malabar cold brew infused with green elaichi', 'Refreshing', 1],
  ['Madras Coconut Iced Latte', 'Coffee', 190, 'Chilled espresso layered over tender coconut milk and jaggery', 'Signature', 1],
  // Tea (7)
  ['Kulhad Masala Chai', 'Tea', 80, 'Kadak Assam chai simmered with crushed ginger, cardamom & cloves', 'Bestseller', 1],
  ['Adrak Tulsi Chai', 'Tea', 90, 'Soothing fresh ginger & holy basil brewed milk tea', 'Classic', 1],
  ['Kashmiri Kahwa', 'Tea', 140, 'Fragrant green tea brewed with saffron, almonds & cardamom', 'Signature', 1],
  ['Nimbu Pudina Iced Tea', 'Tea', 130, 'Zesty lemon, crushed mint & black salt chilled brew', 'Refreshing', 1],
  ['Darjeeling First Flush', 'Tea', 130, 'Delicate floral single-estate black tea served in a clay pot', 'Single Estate', 1],
  ['Rose Pistachio Chai', 'Tea', 120, 'Creamy cardamom tea finished with organic rose petals & crushed pista', 'Signature', 1],
  ['Kesar Badam Milk', 'Tea', 150, 'Warm saffron-infused almond milk simmered with nutmeg', 'Comfort', 1],
  // Snacks (8)
  ['Bombay Masala Toast', 'Snacks', 140, 'Crisp buttered sandwich with spiced potato, green chutney & sev', 'Bestseller', 1],
  ['Bun Maska', 'Snacks', 90, 'Soft warm Irani-style sweet bun generously slathered with butter', 'Classic', 1],
  ['Paneer Tikka Roll', 'Snacks', 190, 'Charred tandoori paneer wrapped in flaky paratha with mint mayo', 'Chef Special', 1],
  ['Punjabi Samosa Duo', 'Snacks', 100, 'Two crisp golden pastry pockets stuffed with spiced potatoes & peas', 'Fresh', 1],
  ['Cheese Chilli Toast', 'Snacks', 150, 'Melted cheese, green chillies & coriander on toasted sourdough', 'Shareable', 1],
  ['Vada Pav Sliders', 'Snacks', 130, 'Two toasted ladi pavs with crisp batata vada, garlic thecha & tamarind', 'Bestseller', 1],
  ['Keema Soya Pav', 'Snacks', 180, 'Spiced Mumbai-style minced soya bhuna served with buttered pav', 'Chef Special', 1],
  ['Poha Cutlet Platter', 'Snacks', 120, 'Crisp flattened-rice & herb patties served with mint-coriander chutney', 'Light Bite', 1],
  // Desserts (6)
  ['Hot Gulab Jamun', 'Desserts', 110, 'Two warm khoya dumplings soaked in cardamom rose syrup', 'Bestseller', 1],
  ['Filter Coffee Brownie', 'Desserts', 150, 'Warm fudgy dark chocolate brownie infused with filter coffee', 'Signature', 1],
  ['Rasmalai Tres Leches', 'Desserts', 210, 'Saffron-cardamom soaked sponge cake topped with pistachios', 'Chef Special', 1],
  ['Gajar Halwa Tart', 'Desserts', 160, 'Slow-cooked carrot halwa baked inside a crisp almond crust', 'Seasonal', 1],
  ['Malai Kulfi Stick', 'Desserts', 110, 'Slow-reduced saffron & pistachio matka kulfi on a stick', 'Classic', 1],
  ['Warm Besan Ladoo Duo', 'Desserts', 100, 'Roasted gram-flour & pure ghee truffles dusted with cardamom', 'Traditional', 1],
];

const INGREDIENT_CATALOG = [
  ['Coffee Beans', 'g', 1800, 400],
  ['Whole Milk', 'ml', 2400, 2000],
  ['Sugar & Jaggery', 'g', 1400, 300],
  ['Assam Tea Leaves', 'g', 650, 150],
  ['Saffron & Kahwa Mix', 'g', 95, 100],
  ['Sandwich Bread', 'slices', 36, 12],
  ['Irani Sweet Buns', 'pcs', 20, 6],
  ['Amul Butter & Cheese', 'g', 900, 250],
  ['Tandoori Paneer', 'g', 1100, 300],
  ['Samosa Pastry Batch', 'pcs', 24, 8],
  ['Gulab Jamun Khoya', 'pcs', 20, 6],
  ['Filter Coffee Brownie Batch', 'pcs', 14, 4],
  ['Ladi Pav Buns', 'pcs', 24, 8],
  ['Malai Kulfi Batch', 'pcs', 16, 5],
  ['Poha Cutlet Batch', 'pcs', 18, 6],
  ['Oat Milk', 'ml', 1200, 300],
];

const RECIPE_CATALOG = [
  ['South Indian Filter Coffee', 'Coffee Beans', 18],
  ['South Indian Filter Coffee', 'Whole Milk', 160],
  ['South Indian Filter Coffee', 'Sugar & Jaggery', 8],
  ['Iced Cold Coffee', 'Coffee Beans', 20],
  ['Iced Cold Coffee', 'Whole Milk', 220],
  ['Iced Cold Coffee', 'Sugar & Jaggery', 15],
  ['Jaggery Espresso Latte', 'Coffee Beans', 18],
  ['Jaggery Espresso Latte', 'Whole Milk', 180],
  ['Jaggery Espresso Latte', 'Sugar & Jaggery', 12],
  ['Cinnamon Mocha', 'Coffee Beans', 18],
  ['Cinnamon Mocha', 'Whole Milk', 180],
  ['Cinnamon Mocha', 'Sugar & Jaggery', 10],
  ['Chikmagalur Pour Over', 'Coffee Beans', 16],
  ['Cardamom Cold Brew', 'Coffee Beans', 22],
  ['Madras Coconut Iced Latte', 'Coffee Beans', 18],
  ['Madras Coconut Iced Latte', 'Sugar & Jaggery', 12],
  ['Kulhad Masala Chai', 'Assam Tea Leaves', 8],
  ['Kulhad Masala Chai', 'Whole Milk', 130],
  ['Kulhad Masala Chai', 'Sugar & Jaggery', 10],
  ['Adrak Tulsi Chai', 'Assam Tea Leaves', 8],
  ['Adrak Tulsi Chai', 'Whole Milk', 120],
  ['Adrak Tulsi Chai', 'Sugar & Jaggery', 8],
  ['Kashmiri Kahwa', 'Saffron & Kahwa Mix', 6],
  ['Kashmiri Kahwa', 'Sugar & Jaggery', 8],
  ['Nimbu Pudina Iced Tea', 'Assam Tea Leaves', 6],
  ['Nimbu Pudina Iced Tea', 'Sugar & Jaggery', 14],
  ['Darjeeling First Flush', 'Assam Tea Leaves', 6],
  ['Rose Pistachio Chai', 'Assam Tea Leaves', 8],
  ['Rose Pistachio Chai', 'Whole Milk', 140],
  ['Rose Pistachio Chai', 'Sugar & Jaggery', 10],
  ['Kesar Badam Milk', 'Whole Milk', 200],
  ['Kesar Badam Milk', 'Saffron & Kahwa Mix', 4],
  ['Kesar Badam Milk', 'Sugar & Jaggery', 12],
  ['Bombay Masala Toast', 'Sandwich Bread', 2],
  ['Bombay Masala Toast', 'Amul Butter & Cheese', 20],
  ['Bun Maska', 'Irani Sweet Buns', 1],
  ['Bun Maska', 'Amul Butter & Cheese', 25],
  ['Paneer Tikka Roll', 'Tandoori Paneer', 90],
  ['Punjabi Samosa Duo', 'Samosa Pastry Batch', 2],
  ['Cheese Chilli Toast', 'Sandwich Bread', 2],
  ['Cheese Chilli Toast', 'Amul Butter & Cheese', 35],
  ['Vada Pav Sliders', 'Ladi Pav Buns', 2],
  ['Keema Soya Pav', 'Ladi Pav Buns', 2],
  ['Keema Soya Pav', 'Amul Butter & Cheese', 15],
  ['Poha Cutlet Platter', 'Poha Cutlet Batch', 2],
  ['Hot Gulab Jamun', 'Gulab Jamun Khoya', 2],
  ['Filter Coffee Brownie', 'Filter Coffee Brownie Batch', 1],
  ['Rasmalai Tres Leches', 'Whole Milk', 80],
  ['Gajar Halwa Tart', 'Sugar & Jaggery', 20],
  ['Malai Kulfi Stick', 'Malai Kulfi Batch', 1],
  ['Warm Besan Ladoo Duo', 'Sugar & Jaggery', 18],
];

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Coffee', 'Tea', 'Snacks', 'Desserts')),
      price REAL NOT NULL,
      description TEXT DEFAULT '',
      tag TEXT DEFAULT '',
      available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      unit TEXT NOT NULL,
      stock REAL NOT NULL DEFAULT 0,
      min_threshold REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS menu_recipes (
      menu_item_id INTEGER NOT NULL,
      ingredient_id INTEGER NOT NULL,
      quantity REAL NOT NULL,
      PRIMARY KEY (menu_item_id, ingredient_id),
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
      FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cafe_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      seats INTEGER NOT NULL DEFAULT 4
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL UNIQUE,
      name TEXT DEFAULT '',
      stamps INTEGER NOT NULL DEFAULT 0,
      total_orders INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_id INTEGER NOT NULL,
      request_type TEXT NOT NULL CHECK(request_type IN ('Waiter', 'Bill', 'Water')),
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Resolved')),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (table_id) REFERENCES cafe_tables(id)
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_id INTEGER,
      guest_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      guests_count INTEGER NOT NULL DEFAULT 2,
      time_slot TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Confirmed' CHECK(status IN ('Confirmed', 'Waitlist', 'Seated', 'Cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (table_id) REFERENCES cafe_tables(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      table_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Preparing', 'Served', 'Paid')),
      subtotal REAL NOT NULL DEFAULT 0,
      gst_rate REAL NOT NULL DEFAULT 0.05,
      gst_amount REAL NOT NULL DEFAULT 0,
      discount_percent REAL NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      payment_method TEXT DEFAULT 'Cash',
      promo_label TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      loyalty_redeemed INTEGER NOT NULL DEFAULT 0,
      source TEXT DEFAULT 'POS',
      rating INTEGER,
      feedback TEXT DEFAULT '',
      bill_sent INTEGER NOT NULL DEFAULT 0,
      bill_sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      paid_at TEXT,
      FOREIGN KEY (table_id) REFERENCES cafe_tables(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      menu_item_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      size TEXT DEFAULT 'Regular',
      addons TEXT DEFAULT '',
      addons_price REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
    );
  `);

  ensureColumn('orders', 'payment_method', "TEXT DEFAULT 'Cash'");
  ensureColumn('orders', 'promo_label', "TEXT DEFAULT ''");
  ensureColumn('orders', 'customer_phone', "TEXT DEFAULT ''");
  ensureColumn('orders', 'loyalty_redeemed', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('orders', 'source', "TEXT DEFAULT 'POS'");
  ensureColumn('orders', 'rating', 'INTEGER');
  ensureColumn('orders', 'feedback', "TEXT DEFAULT ''");
  ensureColumn('orders', 'bill_sent', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('orders', 'bill_sent_at', 'TEXT');
  ensureColumn('order_items', 'size', "TEXT DEFAULT 'Regular'");
  ensureColumn('order_items', 'addons', "TEXT DEFAULT ''");
  ensureColumn('order_items', 'addons_price', 'REAL NOT NULL DEFAULT 0');

  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('happy_hour_active', '0')").run();

  const menuCount = db.prepare('SELECT COUNT(*) AS cnt FROM menu_items').get().cnt;
  if (menuCount === 0) {
    seedInitialData();
  } else {
    syncCatalogAdditions();
  }

  const resCount = db.prepare('SELECT COUNT(*) AS cnt FROM reservations').get().cnt;
  if (resCount === 0) {
    const t7 = db.prepare("SELECT id FROM cafe_tables WHERE name = 'Table 7'").get();
    const insertRes = db.prepare(
      'INSERT INTO reservations (table_id, guest_name, phone, guests_count, time_slot, status) VALUES (?, ?, ?, ?, ?, ?)'
    );
    if (t7) {
      insertRes.run(t7.id, 'Ananya Sharma', '9811223344', 4, '7:30 PM', 'Confirmed');
    }
    insertRes.run(null, 'Vikram Patel', '9822334455', 2, 'Walk-in', 'Waitlist');
  }
}

function syncCatalogAdditions() {
  const findMenu = db.prepare('SELECT id FROM menu_items WHERE name = ?');
  const insertMenu = db.prepare(
    'INSERT INTO menu_items (name, category, price, description, tag, available) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const item of MENU_CATALOG) {
    if (!findMenu.get(item[0])) {
      insertMenu.run(...item);
    }
  }

  const insertIng = db.prepare(
    'INSERT OR IGNORE INTO ingredients (name, unit, stock, min_threshold) VALUES (?, ?, ?, ?)'
  );
  for (const ing of INGREDIENT_CATALOG) {
    insertIng.run(...ing);
  }

  const findIng = db.prepare('SELECT id FROM ingredients WHERE name = ?');
  const insertRecipe = db.prepare(
    'INSERT OR IGNORE INTO menu_recipes (menu_item_id, ingredient_id, quantity) VALUES (?, ?, ?)'
  );
  for (const [mName, iName, qty] of RECIPE_CATALOG) {
    const m = findMenu.get(mName);
    const i = findIng.get(iName);
    if (m && i) {
      insertRecipe.run(m.id, i.id, qty);
    }
  }
}

function seedInitialData() {
  const insertTable = db.prepare('INSERT INTO cafe_tables (name, seats) VALUES (?, ?)');
  for (let i = 1; i <= 8; i++) {
    insertTable.run(`Table ${i}`, i <= 4 ? 2 : i <= 6 ? 4 : 6);
  }
  insertTable.run('Takeaway', 0);

  const insertMenu = db.prepare(
    'INSERT INTO menu_items (name, category, price, description, tag, available) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const menuIds = {};
  for (const item of MENU_CATALOG) {
    const res = insertMenu.run(...item);
    menuIds[item[0]] = Number(res.lastInsertRowid);
  }

  const insertIng = db.prepare(
    'INSERT INTO ingredients (name, unit, stock, min_threshold) VALUES (?, ?, ?, ?)'
  );
  const ingIds = {};
  for (const ing of INGREDIENT_CATALOG) {
    const res = insertIng.run(...ing);
    ingIds[ing[0]] = Number(res.lastInsertRowid);
  }

  const insertRecipe = db.prepare(
    'INSERT INTO menu_recipes (menu_item_id, ingredient_id, quantity) VALUES (?, ?, ?)'
  );
  for (const [mName, iName, qty] of RECIPE_CATALOG) {
    if (menuIds[mName] && ingIds[iName]) {
      insertRecipe.run(menuIds[mName], ingIds[iName], qty);
    }
  }

  const insertCust = db.prepare(
    'INSERT INTO customers (phone, name, stamps, total_orders) VALUES (?, ?, ?, ?)'
  );
  insertCust.run('9876543210', 'Aarav', 9, 9);
  insertCust.run('9123456789', 'Priya', 10, 12);
  insertCust.run('9988776655', 'Rohan', 4, 4);

  const priceMap = Object.fromEntries(MENU_CATALOG.map((m) => [m[0], { price: m[2], category: m[1] }]));

  const historicalBaskets = [
    { minsAgo: 310, table: 1, discount: 10, promo: 'Combo Deal (10%)', pay: 'UPI', status: 'Paid', items: [['South Indian Filter Coffee', 2], ['Hot Gulab Jamun', 2]] },
    { minsAgo: 285, table: 3, discount: 10, promo: 'Combo Deal (10%)', pay: 'Card', status: 'Paid', items: [['Iced Cold Coffee', 2], ['Bombay Masala Toast', 2]] },
    { minsAgo: 260, table: 4, discount: 10, promo: 'Combo Deal (10%)', pay: 'UPI', status: 'Paid', items: [['Kulhad Masala Chai', 2], ['Bun Maska', 2]] },
    { minsAgo: 235, table: 2, discount: 0, promo: '', pay: 'Cash', status: 'Paid', items: [['Kulhad Masala Chai', 3], ['Vada Pav Sliders', 2]] },
    { minsAgo: 210, table: 6, discount: 10, promo: 'Combo Deal (10%)', pay: 'UPI', status: 'Paid', items: [['Iced Cold Coffee', 3], ['Bombay Masala Toast', 2], ['Cheese Chilli Toast', 1]] },
    { minsAgo: 185, table: 9, discount: 10, promo: 'Combo Deal (10%)', pay: 'UPI', status: 'Paid', items: [['South Indian Filter Coffee', 1], ['Filter Coffee Brownie', 1]] },
    { minsAgo: 160, table: 5, discount: 0, promo: '', pay: 'Card', status: 'Paid', items: [['Kashmiri Kahwa', 2], ['Gajar Halwa Tart', 2]] },
    { minsAgo: 140, table: 1, discount: 10, promo: 'Combo Deal (10%)', pay: 'Cash', status: 'Paid', items: [['Jaggery Espresso Latte', 2], ['Rasmalai Tres Leches', 1], ['Filter Coffee Brownie', 1]] },
    { minsAgo: 115, table: 4, discount: 10, promo: 'Combo Deal (10%)', pay: 'UPI', status: 'Paid', items: [['South Indian Filter Coffee', 2], ['Hot Gulab Jamun', 1], ['Bombay Masala Toast', 1]] },
    { minsAgo: 90, table: 7, discount: 0, promo: '', pay: 'UPI', status: 'Paid', items: [['Nimbu Pudina Iced Tea', 2], ['Paneer Tikka Roll', 2], ['Vada Pav Sliders', 1]] },
    { minsAgo: 70, table: 3, discount: 10, promo: 'Combo Deal (10%)', pay: 'Card', status: 'Paid', items: [['Cardamom Cold Brew', 2], ['Bombay Masala Toast', 2]] },
    { minsAgo: 52, table: 8, discount: 10, promo: 'Combo Deal (10%)', pay: 'Cash', status: 'Paid', items: [['Rose Pistachio Chai', 2], ['Bun Maska', 2], ['Malai Kulfi Stick', 2]] },
    { minsAgo: 38, table: 6, discount: 0, promo: '', pay: 'UPI', status: 'Paid', items: [['Adrak Tulsi Chai', 2], ['Punjabi Samosa Duo', 1]] },
    { minsAgo: 7, table: 5, discount: 10, promo: 'Combo Deal (10%)', pay: 'UPI', status: 'Preparing', items: [['South Indian Filter Coffee', 2, 'Less sugar'], ['Hot Gulab Jamun', 1, 'Extra warm']] },
    { minsAgo: 2, table: 2, discount: 10, promo: 'Combo Deal (10%)', pay: 'UPI', status: 'Pending', items: [['Kulhad Masala Chai', 2, 'Extra ginger'], ['Vada Pav Sliders', 1, 'Extra garlic thecha']] },
  ];

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      order_number, table_id, status, subtotal, gst_rate, gst_amount,
      discount_percent, discount_amount, total, notes, payment_method, promo_label,
      created_at, updated_at, paid_at
    ) VALUES (?, ?, ?, ?, 0.05, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime', ?), datetime('now', 'localtime', ?), CASE WHEN ? = 'Paid' THEN datetime('now', 'localtime', ?) ELSE NULL END)
  `);

  const insertOrderItem = db.prepare(`
    INSERT INTO order_items (order_id, menu_item_id, item_name, category, unit_price, quantity, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  historicalBaskets.forEach((b, idx) => {
    let subtotal = 0;
    for (const [name, qty] of b.items) {
      subtotal += priceMap[name].price * qty;
    }
    const discountAmount = Math.round((subtotal * b.discount) / 100);
    const taxable = subtotal - discountAmount;
    const gstAmount = Math.round(taxable * 0.05);
    const total = taxable + gstAmount;
    const timeShift = `-${b.minsAgo} minutes`;
    const orderNum = `ORD-${String(1001 + idx)}`;

    const res = insertOrder.run(
      orderNum,
      b.table,
      b.status,
      subtotal,
      gstAmount,
      b.discount,
      discountAmount,
      total,
      '',
      b.pay,
      b.promo,
      timeShift,
      timeShift,
      b.status,
      timeShift
    );
    const orderId = Number(res.lastInsertRowid);

    for (const [name, qty, note = ''] of b.items) {
      insertOrderItem.run(
        orderId,
        menuIds[name],
        name,
        priceMap[name].category,
        priceMap[name].price,
        qty,
        note
      );
    }
  });
}
