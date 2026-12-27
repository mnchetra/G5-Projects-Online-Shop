# Mekong Market (`G5-Projects-Online-Shop`) — Project Documentation

**Version:** `1.0.2`  
**Date:** December 27, 2026  
**Team (Group 5):**
- **MOEURN Chetra**
- **HENG Mengly**
- **YORN Schhiet**
- **RUEN Bunheng**
- **SOK Sovarnarot**

---

## 1. System Architecture

Mekong Market is a full-stack bilingual (English & Khmer) e-commerce web application built with a **Vue 3 + TypeScript** single-page application, an **Express + TypeScript** REST API, and a **MySQL** relational database managed via **Prisma ORM v6.7**.

### 1.1 High-Level Architecture

```mermaid
flowchart LR
  U["Browser (Customer / Admin / Super Admin)"] --> FE["Frontend: Vue 3 + Vite + Pinia + Vue I18n"]
  FE -->|Axios REST + Cookie Auth| API["Backend: Express + TypeScript + Zod"]
  API -->|Prisma Client v6.7| DB[("MySQL: online_shop_db")]
  API -->|Multer Local Storage| UP["uploads/ (Product & Escrow Evidence)"]
  API -->|HTTPS JSON| KHQR["KHQR Provider (lorndavid.online)"]
```

### 1.2 Layer Breakdown

| Layer | Technology | Key Modules & Responsibilities |
| :--- | :--- | :--- |
| **Frontend (`frontend/`)** | Vue 3.5, TypeScript, Vite 6, Pinia 3, Vue Router 4, Vue I18n 11, Tailwind CSS 3, Lucide Icons, Axios | - **Views (11):** `HomeView`, `CatalogView`, `ProductView`, `CartView`, `CheckoutView`, `AuthView`, `AccountView`, `EscrowView`, `AdminEntryView`, `AdminLoginView`, `AdminView`<br>- **Components:** `SiteHeader`, `ProductCard`, `AdminCommerceWorkspace`, `AdminEscrowDesk`, `AdminOrdersTable`, `AdminSecurityCenter`, `AdminAccountsPanel`, `EscrowEvidenceGallery`, `EvidenceUploader`<br>- **Stores:** `auth` (cookie-backed session state) and `cart` (persistent shopping bag)<br>- **Localization:** `en.json` and `km.json` |
| **Backend (`backend/`)** | Node.js 20+, Express 4, TypeScript 5.8, Zod, Bcryptjs, Cookie-Parser, Helmet, Express Rate Limit, Multer | - **Routes (9):** `auth`, `catalog`, `cart`, `order`, `payment`, `escrow`, `user`, `admin`, `index`<br>- **Middleware:** `requireAuth`, `requireAdmin`, role checks (`ADMIN` / `SUPER_ADMIN`), `khqrRateLimit`, `escrowEvidenceUpload`<br>- **Services:** Catalog, Order, Payment (`CASH_ON_DELIVERY`, `ABA_KHQR`, `BAKONG_ESCROW`, `DEMO_WALLET`), Wallet Top-Up, and Database-Tracked Escrow |
| **Database (`backend/prisma/`)** | MySQL (`online_shop_db`), Prisma ORM `6.7.0`, 8 migrations | - **Core Models:** `User`, `Session`, `Address`, `Category`, `Product`, `ProductImage`, `Cart`, `CartItem`, `Order`, `OrderItem`, `Payment`<br>- **Wallet & Escrow Models:** `WalletTopUp`, `WalletTransaction`, `EscrowRecord`, `EscrowEvidence`<br>- **Enums:** `UserRole`, `OrderStatus`, `PaymentMethod`, `EscrowStatus`, `EscrowEvidenceStage`, `PaymentStatus`, `WalletTopUpStatus`, `WalletTransactionType` |
| **Smart Contract Reference** | Solidity (`backend/contracts/`) | `BakongEscrow.sol` (reference contract; runtime escrow & payouts are tracked in MySQL) |

### 1.3 Escrow & Dispute State Machine

```mermaid
stateDiagram-v2
  [*] --> INITIATED: Order Created
  INITIATED --> FUNDS_LOCKED: Payment Verified / Wallet Hold
  FUNDS_LOCKED --> DISPATCHED: Admin Marks Dispatched
  DISPATCHED --> RELEASED: Buyer Confirms Delivery
  FUNDS_LOCKED --> DISPUTED: Buyer Files Dispute + Evidence
  DISPATCHED --> DISPUTED: Buyer Files Dispute + Evidence
  DISPUTED --> RELEASED: Super Admin Arbitrates Release
  DISPUTED --> REFUNDED: Super Admin Arbitrates Refund
```

---

## 2. User Requirements

### 2.1 Functional Requirements

| ID | Actor | Requirement |
| :--- | :--- | :--- |
| **FR-01** | **Guest** | Browse home highlights, filter by 10 categories, search products, view product details/stock, and add items to the shopping bag without logging in first. |
| **FR-02** | **Guest / Customer** | Switch the interface language between **English** and **Khmer (ភាសាខ្មែរ)** at any time across storefront, checkout, account, and admin pages. |
| **FR-03** | **Customer** | Authenticate via `/login`, `/register`, or the **Step 1 In-Page Checkout Gate** at `/checkout` without losing existing cart items (`POST /api/orders` requires an authenticated session). |
| **FR-04** | **Customer** | Complete checkout using **Bakong KHQR**, **Store Wallet** (`DEMO_WALLET`), or **Cash on Delivery (`COD`)**. |
| **FR-05** | **Customer** | Top up Store Wallet balance via KHQR; store credit is added atomically only after provider verification (`KHQR_TOP_UP`) and recorded in `WalletTransaction`. |
| **FR-06** | **Customer** | Track escrow-protected orders at `/escrow/:orderNumber` with **automatic live status syncing** (3-second background polling + tab visibility refresh). |
| **FR-07** | **Customer** | Prevent premature delivery confirmation: the **"Confirm delivery"** button remains locked while `status === 'FUNDS_LOCKED'` and unlocks only after the merchant dispatches (`status === 'DISPATCHED'`). |
| **FR-08** | **Customer** | File an order dispute and upload supporting photo evidence (`EscrowEvidence`). |
| **FR-09** | **Admin** | Access the unified **Admin Dashboard** (`AdminView` / `AdminCommerceWorkspace`) displaying live KPIs, revenue breakdown, catalog/category CRUD, order statuses, wallet adjustments, and integrated escrow dispatch controls. |
| **FR-10** | **Admin** | Mark paid escrow orders as `DISPATCHED` with an inspection window and submit store responses to buyer disputes. |
| **FR-11** | **Super Admin** | Exercise exclusive authority to arbitrate disputes (final `RELEASED` or `REFUNDED` decision with optional inventory restock) and manage admin accounts. |

### 2.2 Non-Functional Requirements

| ID | Category | Requirement |
| :--- | :--- | :--- |
| **NFR-01** | **Security & Access Control** | Passwords hashed with `bcryptjs`; HTTP-only cookie sessions; Zod schema validation on API inputs; `helmet` security headers; role-based route guards (`CUSTOMER`, `ADMIN`, `SUPER_ADMIN`). |
| **NFR-02** | **Rate Limiting** | KHQR order and QR generation endpoints are rate-limited (`khqrOrderLimiter`, `khqrGenerationLimiter`, `khqrStatusLimiter`) to prevent abuse. |
| **NFR-03** | **Data Integrity** | Wallet balance updates, escrow holds, releases, and refunds execute inside Prisma database transactions (`$transaction`) to prevent race conditions or double-crediting. |
| **NFR-04** | **Usability & Responsiveness** | Responsive layout for desktop and mobile; silent background escrow polling avoids full-page loading spinners or UI flicker. |
| **NFR-05** | **Maintainability** | End-to-end TypeScript across frontend and backend with automated `vue-tsc`, `tsc`, and `vitest` checks. |

---

## 3. Test & Build Results

All builds and test suites were executed on **December 27, 2026** against version `1.0.2`.

### 3.1 Summary Table

| Check | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| **Backend Build** | `npm --prefix backend run build` | **PASSED** (exit `0`) | `tsc -p tsconfig.json` compiled with 0 errors. |
| **Frontend Build** | `npm --prefix frontend run build` | **PASSED** (exit `0`) | `vue-tsc -b && vite build` transformed `1721` modules in `24.79s`. |
| **Frontend Unit Tests** | `npm --prefix frontend test` | **PASSED** (`5 / 5`) | `2 / 2` test files passed (`vitest run`). |
| **Backend Test Suite** | `npm --prefix backend test` | **PARTIAL** (`18 / 22` passed, `4` DB-blocked) | `2 / 5` test files passed fully; `4` integration tests failed because local MySQL on `localhost:3306` was offline during the run. |

### 3.2 Detailed Test Breakdown

#### Frontend (`vitest run`)
- `src/paymentQr.test.ts`: **2 / 2 passed**
- `src/catalog.test.ts`: **3 / 3 passed**

#### Backend (`vitest run`)
- `src/services/payment.service.test.ts`: **6 / 6 passed**
- `src/app.test.ts`: **11 / 11 passed** (API validation & routing checks)
- `src/services/wallet-topup.test.ts`: **1 passed, 1 failed**
  - Passed: `rejects non-positive and sub-cent amounts`
  - Failed (`PrismaClientInitializationError`): `credits the wallet exactly once after the provider confirms payment` — `Can't reach database server at localhost:3306`
- `src/services/wallet-flow.test.ts`: **0 passed, 1 failed**
  - Failed (`PrismaClientInitializationError`): `holds wallet balance at checkout, releases on buyer confirmation, refunds a dispute, and rejects insufficient funds` — `Can't reach database server at localhost:3306`
- `src/services/escrow-lifecycle.test.ts`: **0 passed, 2 failed**
  - Failed (`PrismaClientInitializationError`): `records checkout, dispatch, delivery confirmation, and release status` and `handles dispute and arbitration flow` — `Can't reach database server at localhost:3306`

> **Note for Running Full Integration Tests:** Start MySQL in XAMPP on port `3306` (with `online_shop_db` migrated and seeded) and run `npm --prefix backend test` to execute all 22 backend tests against the live database.
