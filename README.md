# UP FSDA Retail Pharmacy Compliance Portal (`FSDA/OC/2026-27/3208`)

A production-ready Next.js + Neon Serverless PostgreSQL application built for retail medical stores and hospital pharmacies in Uttar Pradesh to comply with **UP FSDA Circular `FSDA/OC/2026-27/3208`**.

## Key Compliance Features

### Public Transparency Portal (`/`) — Zero Login / Zero OTP
- **Open Public Access:** Instant viewing for citizens and Drug Inspectors without login or OTP gates.
- **Bilingual (English / हिंदी):** One-click language toggle with `Noto Sans Devanagari` typography.
- **Store & License Verification:** Displays firm name, proprietor, full premises address, FSDA division, and active **Form 20 / Form 21 / Form 20B / Form 21B** drug licenses with validity badges and document scan preview.
- **Registered Pharmacist(s) On-Duty:** Displays passport photograph, qualification, **UPPC Registration Number**, registration validity, and duty shift.
- **Weekly Medicine Stock Register:** Searchable by brand name, generic salt/composition, or manufacturer; filterable by availability (`In Stock`, `Low Stock`, `Out of Stock`) and schedule (`OTC`, `Schedule H`, `Schedule H1`, `Schedule C/C1`). Includes **CSV export** for Drug Inspector audits and optional **PTR / PTC** columns for hospital pharmacies.
- **Zero E-Commerce Architecture:** Strictly informational compliance portal with no shopping cart or online checkout.

### Authenticated Admin Panel (`/admin`)
- **Secure Session Auth:** Password hashing via Node `crypto.scryptSync` and signed `HttpOnly` JWT cookies (`jose`).
- **Compliance Overview:** 5-point FSDA readiness checklist, 7-day weekly stock countdown, one-click **"Mark Weekly Stock Verified Now"**, and full audit trail.
- **Medicines & Weekly Stock Manager:** Full CRUD, quick inline `+5 / -5` stock updates, and **Bulk CSV Import** (compatible with Marg/Busy/spreadsheet exports) + sample CSV template.
- **Drug Licenses & Pharmacists Manager:** Add/edit/delete licenses and pharmacists, with direct image upload stored in Neon PostgreSQL (`/api/media/[id]`).
- **Billing Counter QR Standee Studio:** Printable bilingual A4/A5 counter standee and downloadable SVG/PNG QR codes.

## Setup with Neon PostgreSQL

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Set `DATABASE_URL` to your [Neon](https://console.neon.tech) PostgreSQL connection string and set a strong `SESSION_SECRET`.
3. Push the Drizzle schema to Neon and seed initial data:
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` for the public portal and `http://localhost:3000/admin/login` for the admin panel.
