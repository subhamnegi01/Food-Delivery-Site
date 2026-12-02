# 🍽️ KhaanaHub

> A full-stack, Swiggy/Zomato-grade Indian food delivery web application built with **Node.js**, **Express 5**, **MongoDB / Mongoose**, and a modern **Vanilla JS SPA** frontend — featuring multi-city restaurant discovery, real-time order & delivery tracking, a customer-only **KhaanaAI** recommendation assistant, a 2-page **Delivery Partner Portal**, and a **Platform Admin Portal** with role-based approval workflows.

---

## ✨ Key Features

### 🛒 Customer Experience (`role: 'customer'`)
- **Multi-City Discovery:** Browse **284+ restaurants** and **3,520+ dishes** across **Top 8 Metro Cities** and **53+ State Cities** across India, with dynamic restaurant counts, cuisine carousels, Veg/Non-Veg filters, and sticky search/filter controls.
- **Rich Menus & Regional Cuisines:** Authentic local specialties plus full Chinese / Indo-Chinese & Tibetan menus (Steamed/Tandoori/Fried Momos, Thukpa, Hakka Noodles, Schezwan Fried Rice, Chilli Paneer, Manchurian) with local food photography.
- **Persistent Cart & Checkout:** Server-synced personal cart, saved delivery addresses, **COD** & **Prepaid (UPI / Card / NetBanking)** checkout, and **Gold VIP** membership.
- **Live Order Tracking (`#orders`):** Real-time progress timeline (`Order Placed` → `Confirmed` → `Preparing` → `Accepted` → `Picked Up` → `Out for Delivery` → `Delivered`) synced with MongoDB every few seconds.

### 🤖 KhaanaAI Food Assistant (Customer-Only)
- **Strict Role Isolation:** Visible exclusively to signed-in customers (`401`/`403` enforced on backend & hidden for guests, delivery partners, and admins).
- **Per-User MongoDB Persistence (`ChatHistory`):** Remembers each customer's conversation history, dietary preference, saved budget, and favorite cuisines across sessions.
- **Smart Recommendations & Live DOM Sync:** Grounded in the customer's past orders and selected city; supports natural-language budget queries (`"Best combos under ₹250"`, `"Reorder my favorites"`, `"High-protein veg meals"`), highlights matching restaurants & dishes live on the page, and includes one-click **Add to Cart** buttons inside chat cards.

### 🚚 Delivery Partner Portal (`role: 'delivery'`)
- **Email / Partner ID & Password Sign-In:** Unified sign-in modal supporting Partner ID (`KH-9843`) or email, with strict isolation from customer-only UI (`Cart`, `Gold VIP`, browsing, `KhaanaAI` hidden).
- **2-Page Dedicated Workspace:**
  - **Live Duty Dashboard (`#partner/dashboard`):** Rider greeting bar with live **`ONLINE / OFFLINE`** toggle, **Today's Performance** cards (`Total Earnings`, `Completed Trips`, `COD Cash on Hand` + `Deposit Cash`), **Active Delivery** route map card, and real-time **SSE (`/api/delivery/stream`) + polling** dispatch queue with step-by-step status controls (`Accept Order` → `Order Picked Up` → `Out for Delivery` → `Mark Delivered`, plus `Delivery Issue / Delayed`).
  - **Rider Profile, KYC & Financial Wallet (`#partner/profile`):** Rider rating & active vehicle summary, **Onboarding KYC** verification badges (`Aadhaar`, `Driving License`, `Vehicle RC`), scannable SVG **Digital ID Gate Pass QR Code**, and **Earnings & Payout Ledger** with **`Withdraw to Bank`**.

### 🛡️ Platform Admin Portal (`role: 'admin'`)
- **System Overview & Live Metrics:** Total restaurants, dishes, cities, users, pending approvals, and orders.
- **Mandatory Admin Approval Workflow:** New `delivery` and `admin` sign-ups are created with `accountStatus: 'pending'` and blocked from logging in until an existing approved Platform Admin clicks **Approve** or **Reject** inside the **`⏳ Approvals`** tab.
- **Restaurant, Order & User Management:** Add/manage restaurants, monitor live orders, create users, toggle roles, and reset/re-seed the database.

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express `^5.3.0`, Mongoose `^9.11.2`, `mongodb-memory-server` (supports external MongoDB or built-in persistent/in-memory MongoDB)
- **Security & Middleware:** `helmet`, `cors`, `express-rate-limit`, `compression`, `cookie-parser`, `morgan`, `dotenv`
- **Frontend:** Vanilla HTML5, CSS3 (custom design tokens, sticky glassmorphism header, responsive carousels), Vanilla JS SPA + Shadow DOM (`ai-assistant.js`), Server-Sent Events (`EventSource`)

---

## 📁 Project Structure

```text
├── public/
│   ├── css/style.css               # Design tokens, responsive layouts, partner & admin styles
│   ├── images/                     # Category, city, restaurant, and dish imagery
│   ├── js/
│   │   ├── app.js                  # Main SPA router, auth, cart, checkout, orders, admin & partner portals
│   │   ├── ai-assistant.js         # Customer-only KhaanaAI Shadow DOM widget & live DOM sync
│   │   └── ui-enhance.js           # UI micro-interactions & enhancements
│   └── index.html                  # SPA shell & modals
├── scripts/
│   ├── seed.js                     # Database seed CLI
│   └── test-db.js                  # Database connectivity check
├── src/
│   ├── config/                     # DB connection, seedData, expandedCityData, chineseEnrichment, dishImages
│   ├── models/                     # User, Restaurant, MenuItem, Order, ChatHistory
│   ├── routes/                     # auth, restaurants, menuItems, cities, cart, orders, delivery, admin, assistant
│   ├── services/                   # recommendationEngine.js
│   ├── utils/                      # orderEvents.js (SSE event bus)
│   └── server.js                   # Express app bootstrap & auto-seeding
├── .env.example
└── package.json
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** v18+ (recommended v20+)
- **npm** (comes with Node.js)
- Optional: External **MongoDB** URI (otherwise `mongodb-memory-server` runs automatically out of the box)

### 2. Installation
```bash
git clone <your-repo-url>
cd khaanahub
npm install
```

### 3. Environment Setup
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
By default, `MONGO_URI=memory` starts a local MongoDB instance automatically on boot and auto-seeds restaurants, menu items, and demo users if the database is empty.

### 4. Run the Application
```bash
# Start server (auto-seeds on first run)
npm run dev
```
Optional scripts:
```bash
npm run seed      # Manually seed / re-seed the database
npm run test:db   # Verify database connection
```
Open **http://localhost:5000** in your browser.

---

## 🔑 Demo Accounts

| Role | Email / Partner ID | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Customer** | `user@khaanahub.com` | `password123` | Full ordering, cart, `My Orders`, & `KhaanaAI` access |
| **Delivery Partner** | `KH-9843` or `delivery@khaanahub.com` | `delivery123` | 2-page Duty Dashboard & Profile/Wallet (`Rohan Sharma`) |
| **Platform Admin** | `admin@khaanahub.com` | `admin123` | Admin Portal, Live Orders, User & Approval Management |

> **Note:** New sign-ups with role **Delivery Partner** or **Platform Admin** require approval from an existing Platform Admin in **Admin Portal → `⏳ Approvals`** before they can sign in.

---

## 📡 Key API Endpoints

| Area | Endpoints |
| :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| **Discovery** | `GET /api/cities`, `GET /api/restaurants`, `GET /api/restaurants/:slug`, `GET /api/menu-items` |
| **Cart & Orders** | `GET/PUT /api/cart`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:orderId` |
| **Delivery Partner** | `GET /api/delivery/orders`, `GET /api/delivery/stream` (SSE), `PATCH /api/delivery/duty`, `PATCH /api/delivery/orders/:id/status`, `POST /api/delivery/deposit-cash`, `POST /api/delivery/withdraw` |
| **KhaanaAI (Customer)** | `GET /api/assistant/history`, `DELETE /api/assistant/history`, `POST /api/assistant/recommend` |
| **Admin** | `GET /api/admin/stats`, `GET/POST /api/admin/restaurants`, `GET/PATCH /api/admin/orders`, `GET/POST/DELETE /api/admin/users`, `GET /api/admin/approvals`, `PATCH /api/admin/users/:id/approval` |

---

## 📄 License
ISC
