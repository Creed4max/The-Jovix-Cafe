# The Jovix Cafe — Smart Cafe Management System

A full-stack Cafe Management System built with **React + Vite**, **Node.js + Express**, and **SQLite (`node:sqlite`)**, tailored for a complete student project demo covering core POS operations, smart kitchen & stock automation, and AI pairing intelligence.

## Features Implemented

### Core POS & Operations
- **Menu with Categories**: `Coffee`, `Tea`, `Snacks`, and `Desserts`, each with pricing, tags, and an instant **Available / Out of stock** toggle.
- **Table-wise Ordering**: Select from Tables 1–8 or Takeaway, add items with quick customization notes (`Less sugar`, `Extra shot`, `Warm`, `No ice`), and place orders.
- **Bill Generation & Printable Receipt**: Automatic subtotal, configurable discount %, 5% GST calculation, net total, and an 80mm thermal-style printable receipt modal.
- **Order Status Tracking**: Full lifecycle tracking (`Pending` → `Preparing` → `Served` → `Paid`).
- **Daily Sales Summary**: Real-time revenue, order count, average order value, best-selling items leaderboard, and category breakdown.

### Smart Operations
- **Kitchen Display Screen (KDS)**: High-contrast live ticket board showing incoming `Pending` and `Preparing` orders with elapsed timers, special notes, and one-tap **Start Preparing** and **Ready** controls.
- **Low-Stock Alerts & Auto-Deduction**: Menu items map to ingredient recipes (`Coffee Beans`, `Whole Milk`, `Sugar`, `Matcha Powder`, etc.). Placing an order atomically deducts stock in SQLite and triggers immediate low-stock alerts when an ingredient reaches or drops below its minimum threshold.

### AI Feature
- **Smart Pairing Recommendations**: Market-basket co-occurrence engine (confidence + lift scoring with complementary category fallback) that suggests add-ons in the cart (e.g., *"Customers who ordered Cappuccino also ordered Chocolate Brownie (80% match)"*) plus AI Operational Insights in the Daily Summary.

## Running Locally

Requires **Node.js v22.5+** (tested on v24.18.0 for built-in `node:sqlite`).

```bash
# Install dependencies
npm install

# Start both Express backend (port 3001) and Vite frontend (port 5173)
npm run dev
```

Or build the frontend and run as a single production server:

```bash
npm run build
npm start
```

Open `http://localhost:5173` (dev) or `http://localhost:3001` (production build).
