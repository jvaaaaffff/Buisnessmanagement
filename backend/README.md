# Business Management Backend

## Setup
1. `cd backend`
2. Configure `.env` with `MONGO_URI`, JWT, Cloudinary, WooCommerce, Etsy values.
3. Install dependencies: `npm install`
4. Start API: `npm start`
5. Dev mode: `npm run dev`

## Production Improvements Included
- Helmet security headers
- API rate limiting (`/api/*`)
- JWT error codes (`TOKEN_EXPIRED`, `TOKEN_INVALID`, `NO_TOKEN`)
- Auth session check endpoint (`GET /api/auth/me`)
- Offline POS billing flow (order + invoice + stock deduction in one call)

## Core APIs

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me` (protected)

### Products
- `POST /api/products` (protected)
- `POST /api/products/bulk-import` (protected, CSV/Excel)
- `POST /api/products/:id/relist` (protected)
- `GET /api/products`
- `GET /api/products/:id`

### Inventory
- `GET /api/inventory/overview` (protected)
- `GET /api/inventory/product/:productId` (protected)
- `GET /api/inventory/logs` (protected)
- `PATCH /api/inventory/set/:productId` (protected)
- `PATCH /api/inventory/adjust/:productId` (protected)

### Orders & Shipping
- `POST /api/orders` (protected)
- `GET /api/orders` (protected)
- `PATCH /api/orders/:id/status` (protected)
- `GET /api/orders/stats/shipping` (protected)

### Billing / Invoices
- `POST /api/invoices/from-order/:orderId` (protected)
- `POST /api/invoices/offline-sale` (protected)
- `GET /api/invoices` (protected)
- `PATCH /api/invoices/:id/status` (protected)
- `GET /api/invoices/:id/pdf` (protected)

### Dashboard
- `GET /api/dashboard/summary` (protected)

## Dummy Data (Testing)
- Seed data: `npm run seed:dummy`
- Reset + reseed: `npm run seed:dummy:reset`

Dummy dataset creates:
- one testing user (`test@dummy.local`)
- products with `DMY-*` SKUs
- orders with `DUMMY-*` IDs
- invoices with `DUMMY-INV-*`
- inventory movement logs
