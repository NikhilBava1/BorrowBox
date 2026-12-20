# BorrowBox — College Item Borrowing & Sharing Platform

BorrowBox is a full-stack college community sharing platform (MCA Mini Project) built with **Node.js + Express**, **MySQL (`mysql2`)**, and a **Bootstrap 5.3 + Vanilla JS** frontend served from one unified server.

---

## Tech Stack

- **Backend:** Node.js (LTS), Express, MySQL (`mysql2` connection pool + parameterized SQL)
- **Auth & Security:** JWT access + rotating refresh tokens in `httpOnly` `sameSite` cookies, `bcrypt` password hashing, `helmet`, `cors`, `express-rate-limit`, input sanitization, Zod validation
- **File Uploads:** Multer with pluggable storage adapter (`/uploads` local dev storage ready for Cloudinary/S3)
- **Email & Scheduling:** Nodemailer (SMTP or Ethereal/JSON dev fallback), `node-cron` daily overdue & due-soon reminder job
- **Docs & Testing:** OpenAPI / Swagger UI (`/api/docs`), Jest + Supertest

---

## Project Structure

```text
BorrowBox/
├── public/                     # Static HTML, CSS, assets, and vanilla JS frontend
│   ├── js/
│   │   ├── api.js              # Fetch wrapper (cookies, auto refresh, error mapping)
│   │   ├── data.js             # Constants, date helpers, API session state
│   │   ├── app.js              # Shared navbar, public stats, featured items
│   │   ├── auth.js             # Login, register, forgot/reset password
│   │   ├── browse.js           # Server-side browse filters, Load More, item details
│   │   ├── items.js            # Add/edit item (FormData), My Items CRUD
│   │   ├── requests.js         # Owner incoming requests (approve, reject, pickup)
│   │   ├── borrowings.js       # My Borrowings (cancel) & History + timeline modal
│   │   ├── returns.js          # Two-step return initiation & owner confirmation
│   │   ├── reviews.js          # Borrower-only post-return rating & review flow
│   │   ├── misc.js             # Sustainability impact & profile management
│   │   ├── admin.js            # Admin dashboard (users, moderation, overdue job)
│   │   └── dashboard.js        # Dashboard shell, notifications dropdown, overview
│   ├── admin.html              # Admin console page (role === "ADMIN")
│   └── *.html                  # Public and logged-in application pages
├── server/
│   ├── db/
│   │   ├── schema.sql          # Normalized MySQL DDL schema
│   │   ├── migrate.js          # Plain SQL schema runner (`npm run db:migrate`)
│   │   └── seed.js             # Idempotent seed (demo student, admin, items, etc.)
│   ├── src/
│   │   ├── config/             # env.js, db.js (mysql2 Pool), swagger.js
│   │   ├── routes/             # Express v1 route definitions + OpenAPI annotations
│   │   ├── controllers/        # Thin HTTP controllers
│   │   ├── services/           # Business logic & SQL transactions (`FOR UPDATE`)
│   │   ├── validators/         # Zod request schemas
│   │   ├── middlewares/        # auth, validate, sanitize, rateLimiter, upload, errorHandler
│   │   ├── utils/              # apiResponse, AppError, cookies, jwt, mailer, storage, reputation
│   │   └── jobs/               # overdue.job.js (node-cron overdue & due-soon alerts)
│   ├── app.js                  # Express app configuration
│   └── server.js               # Server entry point & graceful shutdown
├── tests/
│   └── borrowbox.test.js       # Jest + Supertest integration tests
├── uploads/                    # Local uploaded item & avatar images
├── .env.example                # Documented environment configuration
├── BorrowBox.postman_collection.json
├── api.http                    # VS Code REST Client collection
└── package.json
```

---

## Local Setup

1. **Install dependencies**
   ```powershell
   npm install
   ```

2. **Configure environment**
   ```powershell
   Copy-Item .env.example .env
   ```
   Update `DATABASE_URL` and JWT secrets inside `.env`.
   - **XAMPP MySQL:** start MySQL in XAMPP Control Panel and set `DATABASE_URL=mysql://root:@localhost:3306/borrowbox`
   - **Docker MySQL:**
     ```powershell
     docker run --name borrowbox-mysql -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=borrowbox -p 3306:3306 -d mysql:8
     ```

3. **Run SQL schema migration & seed**
   ```powershell
   npm run db:migrate
   npm run db:seed
   ```

4. **Start the server**
   ```powershell
   npm run dev
   ```
   - App: `http://localhost:5050` (or `PORT` in `.env`)
   - Swagger Docs: `http://localhost:5050/api/docs`

5. **Run automated tests**
   ```powershell
   npm test
   ```

---

## Seeded Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Student (Demo) | `demo@borrowbox.edu` | `Demo@123` |
| Student (Owner) | `priya.nair@borrowbox.edu` | `Student@123` |
| Admin | `admin@borrowbox.edu` | `Admin@123` |

---

## API Overview (`/api/v1`)

- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `PATCH /auth/change-password`
- **Items:** `GET /items`, `GET /items/featured`, `GET /items/mine`, `GET /items/:id`, `POST /items`, `PATCH /items/:id`, `PATCH /items/:id/availability`, `DELETE /items/:id`
- **Borrowings:** `POST /borrowings`, `GET /borrowings/incoming`, `GET /borrowings/outgoing`, `GET /borrowings/returns`, `GET /borrowings/history`, `GET /borrowings/:id/timeline`, `PATCH /borrowings/:id/{approve,reject,cancel,pickup,initiate-return,confirm-return}`
- **Reviews:** `GET /reviews/mine`, `POST /reviews` *(borrower-only on `RETURNED` borrowings)*
- **Notifications:** `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`
- **Users:** `GET /users/:id`, `PATCH /users/me`
- **Stats:** `GET /stats/public`, `GET /stats/dashboard`, `GET /stats/impact`
- **Admin:** `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id/status`, `GET /admin/items`, `DELETE /admin/items/:id`, `POST /admin/jobs/overdue`

---

## Sustainability Impact Formula

Impact metrics on `GET /api/v1/stats/impact` sum category-specific reuse savings across all `RETURNED` borrowings:

| Category | Avoided Purchase (₹) | CO₂e Avoided (kg) | Waste Avoided (kg) |
| :--- | :---: | :---: | :---: |
| Books & Notes | ₹450 | 1.2 | 0.5 |
| Electronics | ₹2,500 | 12.0 | 1.8 |
| Sports Equipment | ₹900 | 3.5 | 1.0 |
| Academic Tools | ₹650 | 2.5 | 0.4 |
| Project Materials | ₹800 | 4.0 | 0.8 |
| Other Essentials | ₹350 | 1.5 | 0.3 |

---

## Deployment Guide (Render / Railway + Neon / Supabase)

1. **Provision PostgreSQL** on **Neon** or **Supabase** and copy the connection string (`?sslmode=require`).
2. **Create a Web Service** on **Render** or **Railway** pointing to this repository:
   - **Build Command:** `npm install`
   - **Pre-Deploy / Release Command:** `npm run db:migrate`
   - **Start Command:** `npm start`
3. **Environment Variables** in production:
   - `NODE_ENV=production`
   - `PORT=5000` (or platform-injected `PORT`)
   - `APP_URL=https://your-app.onrender.com`
   - `CORS_ORIGIN=https://your-app.onrender.com`
   - `COOKIE_SECURE=true`
   - `COOKIE_SAME_SITE=lax`
   - `DATABASE_URL=<Neon/Supabase Postgres URL>`
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (strong 32+ char random secrets)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
4. *(Optional)* Seed initial demo data once via shell: `npm run db:seed`.

