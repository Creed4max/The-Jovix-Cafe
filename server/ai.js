import { db } from './db.js';

/**
 * Market-basket association & pairing recommendation engine.
 * Computes item co-occurrence confidence and lift from historical orders,
 * with complementary-category fallback when a cart item has sparse history.
 */
export function getRecommendations(cartItemIds = [], limit = 3) {
  const uniqueCartIds = [...new Set(cartItemIds.map(Number).filter(Boolean))];
  const menuRows = db.prepare('SELECT * FROM menu_items WHERE available = 1').all();

  const orderItems = db
    .prepare('SELECT order_id, menu_item_id, item_name FROM order_items')
    .all();

  const baskets = new Map();
  for (const row of orderItems) {
    if (!baskets.has(row.order_id)) baskets.set(row.order_id, new Set());
    baskets.get(row.order_id).add(row.menu_item_id);
  }

  const totalOrders = Math.max(baskets.size, 1);
  const itemCounts = new Map();
  const pairCounts = new Map();

  for (const basket of baskets.values()) {
    const arr = [...basket];
    for (const a of arr) {
      itemCounts.set(a, (itemCounts.get(a) || 0) + 1);
      for (const b of arr) {
        if (a === b) continue;
        const key = `${a}:${b}`;
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
      }
    }
  }

  if (uniqueCartIds.length === 0) {
    const topItems = db
      .prepare(`
        SELECT m.*, COALESCE(SUM(oi.quantity), 0) AS total_sold
        FROM menu_items m
        LEFT JOIN order_items oi ON oi.menu_item_id = m.id
        WHERE m.available = 1
        GROUP BY m.id
        ORDER BY total_sold DESC, m.id ASC
        LIMIT ?
      `)
      .all(limit);

    return topItems.map((item) => ({
      ...item,
      score: 0.75,
      confidence: null,
      reason: `Popular pick today (${item.total_sold} ordered)`,
      source: 'trending',
    }));
  }

  const cartItems = uniqueCartIds
    .map((id) => db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id))
    .filter(Boolean);

  const cartCategories = new Set(cartItems.map((c) => c.category));
  const needsFood =
    (cartCategories.has('Coffee') || cartCategories.has('Tea')) &&
    !cartCategories.has('Snacks') &&
    !cartCategories.has('Desserts');
  const needsDrink =
    (cartCategories.has('Snacks') || cartCategories.has('Desserts')) &&
    !cartCategories.has('Coffee') &&
    !cartCategories.has('Tea');

  const scored = [];

  for (const candidate of menuRows) {
    if (uniqueCartIds.includes(candidate.id)) continue;

    let bestScore = 0;
    let bestConfidence = 0;
    let triggerName = null;

    for (const cartItem of cartItems) {
      const aCount = itemCounts.get(cartItem.id) || 0;
      const bCount = itemCounts.get(candidate.id) || 0;
      const coCount = pairCounts.get(`${cartItem.id}:${candidate.id}`) || 0;

      if (aCount > 0 && coCount > 0) {
        const confidence = coCount / aCount;
        const supportB = bCount / totalOrders;
        const lift = supportB > 0 ? confidence / supportB : 1;
        const score = confidence * 0.7 + Math.min(lift / 3, 1) * 0.3;

        if (score > bestScore) {
          bestScore = score;
          bestConfidence = confidence;
          triggerName = cartItem.name;
        }
      }
    }

    let affinityBonus = 0;
    if (needsFood && (candidate.category === 'Snacks' || candidate.category === 'Desserts')) {
      affinityBonus = 0.22;
    } else if (needsDrink && (candidate.category === 'Coffee' || candidate.category === 'Tea')) {
      affinityBonus = 0.22;
    }

    const totalScore = bestScore + affinityBonus;
    if (totalScore > 0) {
      const pct = Math.round(bestConfidence * 100);
      const reason = triggerName
        ? `Customers who ordered ${triggerName} also ordered ${candidate.name} (${pct}% match)`
        : needsFood
        ? 'Pairs well with your drink selection'
        : 'Great beverage pairing with your food';

      scored.push({
        ...candidate,
        score: Number(totalScore.toFixed(3)),
        confidence: triggerName ? pct : null,
        reason,
        source: triggerName ? 'co-occurrence' : 'pairing',
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/**
 * Predicts remaining hours until stockout for each ingredient based on today's consumption rate.
 */
export function getStockForecast() {
  const windowRow = db
    .prepare(`
      SELECT
        MIN(created_at) AS firstOrderAt,
        MAX(created_at) AS lastOrderAt
      FROM orders
      WHERE date(created_at) = date('now', 'localtime')
    `)
    .get();

  let hoursElapsed = 4;
  if (windowRow?.firstOrderAt) {
    const start = new Date(windowRow.firstOrderAt.replace(' ', 'T')).getTime();
    const diffHrs = (Date.now() - start) / 3600000;
    hoursElapsed = Math.max(diffHrs, 1);
  }

  const rows = db
    .prepare(`
      SELECT
        i.id, i.name, i.unit, i.stock, i.min_threshold,
        COALESCE(SUM(oi.quantity * mr.quantity * CASE WHEN oi.size = 'Large' THEN 1.5 ELSE 1 END), 0) AS used_today
      FROM ingredients i
      LEFT JOIN menu_recipes mr ON mr.ingredient_id = i.id
      LEFT JOIN order_items oi ON oi.menu_item_id = mr.menu_item_id
      LEFT JOIN orders o ON o.id = oi.order_id AND date(o.created_at) = date('now', 'localtime')
      GROUP BY i.id
      ORDER BY i.id ASC
    `)
    .all();

  return rows.map((r) => {
    const hourlyBurn = r.used_today / hoursElapsed;
    const hoursLeft = hourlyBurn > 0 ? Number((r.stock / hourlyBurn).toFixed(1)) : null;
    let forecastStatus = 'ok';
    if (r.stock <= 0 || r.stock <= r.min_threshold || (hoursLeft !== null && hoursLeft <= 3)) {
      forecastStatus = 'critical';
    } else if (hoursLeft !== null && hoursLeft <= 8) {
      forecastStatus = 'warning';
    }

    return {
      ...r,
      used_today: Math.round(r.used_today),
      hourlyBurn: Number(hourlyBurn.toFixed(1)),
      hoursLeft,
      forecastStatus,
    };
  });
}

const NUMBER_WORDS = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const ALIAS_MAP = {
  'filter coffee': 'South Indian Filter Coffee',
  'filter coffees': 'South Indian Filter Coffee',
  'south indian coffee': 'South Indian Filter Coffee',
  'cold coffee': 'Iced Cold Coffee',
  'cold coffees': 'Iced Cold Coffee',
  'iced coffee': 'Iced Cold Coffee',
  'jaggery latte': 'Jaggery Espresso Latte',
  'espresso latte': 'Jaggery Espresso Latte',
  latte: 'Jaggery Espresso Latte',
  mocha: 'Cinnamon Mocha',
  'cinnamon mocha': 'Cinnamon Mocha',
  'pour over': 'Chikmagalur Pour Over',
  'chikmagalur': 'Chikmagalur Pour Over',
  'cold brew': 'Cardamom Cold Brew',
  'cardamom cold brew': 'Cardamom Cold Brew',
  'coconut latte': 'Madras Coconut Iced Latte',
  'masala chai': 'Kulhad Masala Chai',
  'kulhad chai': 'Kulhad Masala Chai',
  chai: 'Kulhad Masala Chai',
  'adrak chai': 'Adrak Tulsi Chai',
  'tulsi chai': 'Adrak Tulsi Chai',
  kahwa: 'Kashmiri Kahwa',
  'kashmiri kahwa': 'Kashmiri Kahwa',
  'iced tea': 'Nimbu Pudina Iced Tea',
  'nimbu pudina': 'Nimbu Pudina Iced Tea',
  darjeeling: 'Darjeeling First Flush',
  'first flush': 'Darjeeling First Flush',
  'rose chai': 'Rose Pistachio Chai',
  'kesar badam': 'Kesar Badam Milk',
  'badam milk': 'Kesar Badam Milk',
  'masala toast': 'Bombay Masala Toast',
  'bombay toast': 'Bombay Masala Toast',
  sandwich: 'Bombay Masala Toast',
  'bun maska': 'Bun Maska',
  bun: 'Bun Maska',
  'paneer roll': 'Paneer Tikka Roll',
  'paneer tikka roll': 'Paneer Tikka Roll',
  roll: 'Paneer Tikka Roll',
  samosa: 'Punjabi Samosa Duo',
  samosas: 'Punjabi Samosa Duo',
  'cheese chilli toast': 'Cheese Chilli Toast',
  'chilli toast': 'Cheese Chilli Toast',
  'vada pav': 'Vada Pav Sliders',
  'vada pavs': 'Vada Pav Sliders',
  'keema pav': 'Keema Soya Pav',
  'soya pav': 'Keema Soya Pav',
  'poha cutlet': 'Poha Cutlet Platter',
  cutlet: 'Poha Cutlet Platter',
  'gulab jamun': 'Hot Gulab Jamun',
  'gulab jamuns': 'Hot Gulab Jamun',
  brownie: 'Filter Coffee Brownie',
  brownies: 'Filter Coffee Brownie',
  rasmalai: 'Rasmalai Tres Leches',
  'tres leches': 'Rasmalai Tres Leches',
  'gajar halwa': 'Gajar Halwa Tart',
  halwa: 'Gajar Halwa Tart',
  kulfi: 'Malai Kulfi Stick',
  'malai kulfi': 'Malai Kulfi Stick',
  ladoo: 'Warm Besan Ladoo Duo',
  'besan ladoo': 'Warm Besan Ladoo Duo',
};

/**
 * Natural-Language / Voice Order Parser.
 * Example: "Order two cold coffees less sugar and 1 brownie for table 4"
 */
export function parseNaturalLanguageOrder(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) {
    return { tableId: null, tableName: null, items: [], warnings: ['Please enter or speak an order.'] };
  }

  const lower = text.toLowerCase();
  const tables = db.prepare('SELECT * FROM cafe_tables ORDER BY id ASC').all();
  const menuItems = db.prepare('SELECT * FROM menu_items').all();
  const menuByLowerName = new Map(menuItems.map((m) => [m.name.toLowerCase(), m]));

  // 1. Detect table ("table 4", "t4", "takeaway")
  let matchedTable = null;
  if (/\btake\s*away\b|\bparcel\b|\bto\s*go\b/i.test(lower)) {
    matchedTable = tables.find((t) => t.name.toLowerCase() === 'takeaway') || null;
  } else {
    const tblMatch = lower.match(/\btable\s*#?\s*(\d+)\b|\bt(\d+)\b/);
    if (tblMatch) {
      const num = tblMatch[1] || tblMatch[2];
      matchedTable = tables.find((t) => t.name.toLowerCase() === `table ${num}`) || null;
    }
  }

  // Strip table phrase & filler verbs before splitting clauses
  const cleaned = lower
    .replace(/\b(please|order|add|give me|i want|can i get|for)\b/g, ' ')
    .replace(/\btable\s*#?\s*\d+\b/g, ' ')
    .replace(/\btake\s*away\b|\bparcel\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const clauses = cleaned.split(/\s*(?:,|&|\band\b|\bplus\b)\s*/).filter(Boolean);

  // Build searchable phrases sorted longest-first
  const candidatePhrases = [];
  for (const m of menuItems) {
    candidatePhrases.push({ phrase: m.name.toLowerCase(), item: m });
  }
  for (const [alias, targetName] of Object.entries(ALIAS_MAP)) {
    const target = menuByLowerName.get(targetName.toLowerCase());
    if (target) candidatePhrases.push({ phrase: alias, item: target });
  }
  candidatePhrases.sort((a, b) => b.phrase.length - a.phrase.length);

  const parsedItems = [];
  const warnings = [];

  for (const clause of clauses) {
    // Find quantity at start or anywhere before item
    let quantity = 1;
    const digitMatch = clause.match(/\b(\d+)\b/);
    if (digitMatch) {
      quantity = Math.min(Math.max(Number(digitMatch[1]), 1), 20);
    } else {
      for (const [word, val] of Object.entries(NUMBER_WORDS)) {
        if (new RegExp(`\\b${word}\\b`, 'i').test(clause)) {
          quantity = val;
          break;
        }
      }
    }

    const match = candidatePhrases.find((p) => clause.includes(p.phrase));
    if (!match) continue;

    if (!match.item.available) {
      warnings.push(`${match.item.name} is currently Out of stock.`);
      continue;
    }

    const isDrink = match.item.category === 'Coffee' || match.item.category === 'Tea';
    const size = isDrink && /\blarge\b|\btall\b/i.test(clause) ? 'Large' : 'Regular';

    const addons = [];
    if (isDrink && /\bextra\s*shot\b|\bdouble\s*shot\b/i.test(clause)) addons.push('Extra Shot');
    if (isDrink && /\boat\s*milk\b|\balmond\s*milk\b/i.test(clause)) addons.push('Oat Milk');
    if (match.item.category === 'Snacks' && /\bextra\s*cheese\b/i.test(clause)) {
      addons.push('Extra Cheese');
    }

    const notes = [];
    if (/\bless\s*sugar\b|\blow\s*sugar\b/i.test(clause)) notes.push('Less sugar');
    if (/\bno\s*sugar\b|\bsugar\s*free\b/i.test(clause)) notes.push('No sugar');
    if (/\bno\s*ice\b|\bwithout\s*ice\b/i.test(clause)) notes.push('No ice');
    if (/\bwarm\b|\bheated\b/i.test(clause)) notes.push('Warm');
    if (/\bextra\s*hot\b/i.test(clause)) notes.push('Extra hot');

    parsedItems.push({
      menuItem: { ...match.item, available: Boolean(match.item.available) },
      quantity,
      size,
      addons,
      notes: notes.join(', '),
    });
  }

  if (parsedItems.length === 0 && warnings.length === 0) {
    warnings.push('Could not recognize any menu items. Try e.g. "2 cold coffees less sugar and 1 brownie for table 4".');
  }

  return {
    tableId: matchedTable?.id || null,
    tableName: matchedTable?.name || null,
    items: parsedItems,
    warnings,
  };
}

/**
 * Generates concise AI operational insights for the Daily Sales Summary.
 */
export function getDailyInsights() {
  const insights = [];

  // 1. Strongest pairing rule
  const orderItems = db
    .prepare('SELECT order_id, menu_item_id, item_name FROM order_items')
    .all();

  const baskets = new Map();
  const names = new Map();
  for (const r of orderItems) {
    if (!baskets.has(r.order_id)) baskets.set(r.order_id, new Set());
    baskets.get(r.order_id).add(r.menu_item_id);
    names.set(r.menu_item_id, r.item_name);
  }

  const itemFreq = new Map();
  const pairFreq = new Map();
  for (const basket of baskets.values()) {
    const arr = [...basket];
    for (const a of arr) {
      itemFreq.set(a, (itemFreq.get(a) || 0) + 1);
      for (const b of arr) {
        if (a < b) {
          const key = `${a}:${b}`;
          pairFreq.set(key, (pairFreq.get(key) || 0) + 1);
        }
      }
    }
  }

  let topPair = null;
  for (const [key, count] of pairFreq.entries()) {
    const [a, b] = key.split(':').map(Number);
    const conf = count / Math.min(itemFreq.get(a), itemFreq.get(b));
    if (!topPair || count > topPair.count || (count === topPair.count && conf > topPair.conf)) {
      topPair = { aName: names.get(a), bName: names.get(b), count, conf: Math.round(conf * 100) };
    }
  }

  if (topPair) {
    insights.push({
      type: 'pairing',
      title: 'Top AI Combo Pattern',
      text: `${topPair.aName} + ${topPair.bName} paired ${topPair.count} times (${topPair.conf}% affinity). Automatic 10% Combo Promo is active for Chai/Coffee + Toast, Bun Maska, Gulab Jamun, or Brownie.`,
    });
  }

  // 2. Peak hour today
  const peakHour = db
    .prepare(`
      SELECT strftime('%H', created_at) AS hr, COUNT(*) AS cnt, COALESCE(SUM(total), 0) AS rev
      FROM orders
      WHERE date(created_at) = date('now', 'localtime')
      GROUP BY hr
      ORDER BY cnt DESC, rev DESC
      LIMIT 1
    `)
    .get();

  if (peakHour) {
    const hourNum = Number(peakHour.hr);
    const label = `${hourNum % 12 || 12}:00 ${hourNum >= 12 ? 'PM' : 'AM'}`;
    insights.push({
      type: 'peak',
      title: 'Peak Ordering Window',
      text: `Busiest hour today was around ${label} with ${peakHour.cnt} orders totaling ₹${Math.round(peakHour.rev)}.`,
    });
  }

  // 3. Stockout Run-Out Forecast
  const forecast = getStockForecast();
  const soonest = forecast
    .filter((f) => f.hoursLeft !== null)
    .sort((a, b) => a.hoursLeft - b.hoursLeft)[0];

  if (soonest) {
    insights.push({
      type: 'stock',
      title: 'AI Run-Out Forecast',
      text: `${soonest.name} is burning at ${soonest.hourlyBurn} ${soonest.unit}/hr — estimated ~${soonest.hoursLeft} hrs remaining (${soonest.stock} ${soonest.unit} left).`,
    });
  }

  // 4. Perishable / Slow-Mover Rescue suggestion
  const slowPerishable = db
    .prepare(`
      SELECT m.name, COALESCE(SUM(oi.quantity), 0) AS sold
      FROM menu_items m
      LEFT JOIN order_items oi ON oi.menu_item_id = m.id
      LEFT JOIN orders o ON o.id = oi.order_id AND date(o.created_at) = date('now', 'localtime')
      WHERE m.available = 1 AND m.category IN ('Snacks', 'Desserts')
      GROUP BY m.id
      ORDER BY sold ASC, m.id ASC
      LIMIT 1
    `)
    .get();

  if (slowPerishable) {
    insights.push({
      type: 'rescue',
      title: 'Fresh Batch Rescue Tip',
      text: `${slowPerishable.name} has only ${slowPerishable.sold} unit(s) sold today — great candidate for an evening Happy Hour or counter upsell.`,
    });
  }

  return insights;
}
