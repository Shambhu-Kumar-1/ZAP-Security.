# ZAP Security Portal — OWASP ZAP Web Interface

A full-stack web application security scanner built with **Next.js 14**, **Mantine UI**, **Firebase Firestore**, and **OWASP ZAP**. It enables authenticated users to verify domain ownership, run automated two-phase vulnerability scans (Spider + Active Scan) with SSRF protection, monitor scan progress in real time, and export detailed security reports in **PDF**, **HTML**, **CSV**, and **JSON** formats.

> **Responsible Use Notice:** This tool is intended strictly for authorized security testing, educational use, and auditing web applications you own or have explicit permission to test. Domain ownership verification is enforced before any scan can be initiated.

---

## Key Features

- **Custom Authentication & Route Protection**
  - User registration and login with `bcryptjs` password hashing and `jsonwebtoken` (7-day HTTP-only session cookies).
  - Route and API protection via Next.js `middleware.js` for `/dashboard`, `/verify-domain`, and protected `/api/*` endpoints.
- **Domain Ownership Verification Gate**
  - Users must register a domain and verify ownership before scanning (`POST /api/ownership/register` & `POST /api/ownership/verify`).
  - Live HTML `<head>` inspection via `cheerio` checks for `<meta name="zap-site-verification" content="...">` and optional `<meta name="owner-email" content="...">`.
- **SSRF Protection**
  - Target URLs are validated (`lib/ssrf.js`) to block `localhost`, loopback addresses (`127.0.0.1`, `::1`, `0.0.0.0`), `.local` / `.localhost` domains, RFC1918 private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), and cloud metadata IPs (`169.254.0.0/16`).
- **OWASP ZAP Integration + Built-in Passive HTTP Scanner Fallback**
  - Connects to a running OWASP ZAP daemon (`ZAP/Dockerfile` / Docker `zaproxy/zap-stable:latest`) for two-phase **Spider** and **Active** scanning.
  - Automatically falls back to a built-in Node.js passive HTTP/HTML security scanner (`lib/zap.js`) when ZAP is offline, checking:
    - Security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Server` / `X-Powered-By`, CORS policy)
    - Cookie flags (`HttpOnly`, `Secure`, `SameSite`)
    - DOM & HTML issues (POST forms missing anti-CSRF tokens, mixed content, inline scripts, password fields over HTTP, `target="_blank"` reverse tabnapping, sensitive HTML comments)
    - HTTPS enforcement & sensitive path exposure (`/.git/HEAD`, `/.env`, `/phpinfo.php`, `/admin`, `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`)
- **Multi-Format Security Reports**
  - Export scan findings with risk categorization (`High`, `Medium`, `Low`, `Informational`) as **PDF** (`pdfkit`), **HTML**, **CSV**, or **JSON**.
- **Flexible Persistence**
  - Uses **Firebase Firestore** (`firebase-admin`) for users, domain verifications, and scan history, with an automatic in-memory fallback (`SafeFirestoreProxy` in `lib/firebase.js`) for zero-config local development.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, Mantine UI v7, Tabler Icons |
| **Backend** | Next.js API Routes, Next.js Middleware |
| **Security Engine** | OWASP ZAP API (`zaproxy/zap-stable`), Axios, Cheerio |
| **Database** | Firebase Firestore (`firebase-admin`) + In-Memory Dev Fallback |
| **Authentication** | JWT (`jsonwebtoken`), `bcryptjs`, HTTP-only Cookies |
| **Reporting** | `pdfkit` (PDF), Custom HTML / CSV / JSON generators |
| **Containerization** | Docker (`ZAP/Dockerfile`), Nixpacks (`nixpacks.toml`) |

---

## Project Structure

```text
.
├── app/
│   ├── (auth)/
│   │   ├── login/page.jsx            # User login page
│   │   └── register/page.jsx         # User registration page
│   ├── api/
│   │   ├── auth/                     # login, logout, me, register
│   │   ├── ownership/                # register & verify domain ownership
│   │   ├── reports/                  # export (pdf/csv/json/html) & pdf
│   │   └── scan/                     # start, status, history, delete
│   ├── dashboard/page.jsx            # Main scanner & scan history dashboard
│   ├── verify-domain/page.jsx        # Domain ownership verification UI
│   ├── layout.jsx                    # Root layout & Mantine dark theme
│   └── page.jsx                      # Landing page
├── lib/
│   ├── auth.js                       # Password hashing, JWT & session helpers
│   ├── firebase.js                   # Firestore Admin SDK + in-memory fallback
│   ├── ownership.js                  # HTML meta-tag domain verification
│   ├── pdf.js                        # PDF vulnerability report builder
│   ├── reports.js                    # CSV, JSON, HTML & PDF report exports
│   ├── ssrf.js                       # Target URL & private IP SSRF guard
│   └── zap.js                        # OWASP ZAP client & HTTP passive scanner
├── scripts/
│   ├── local-dev.mjs                 # Starts ZAP Docker, builds & runs app
│   ├── zap-start.mjs                 # Starts ZAP Docker / macOS ZAP daemon
│   └── zap-stop.mjs                  # Stops ZAP Docker container
├── ZAP/
│   └── Dockerfile                    # Custom OWASP ZAP daemon image
├── middleware.js                     # Route & API authentication middleware
├── next.config.mjs                   # Next.js configuration
├── .env.template                     # Environment variables template
└── package.json
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 18.0.0`
- **pnpm** `>= 8.0.0` (or `npm`)
- **Docker** *(optional — required only if running the full OWASP ZAP daemon locally; otherwise the built-in passive HTTP scanner fallback is used)*

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.template` to `.env` and fill in your values:

```bash
cp .env.template .env
```

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `ZAP_API_URL` | Base URL of the OWASP ZAP API | `http://localhost:8080` |
| `ZAP_API_KEY` | Optional API key for OWASP ZAP | `your_optional_zap_api_key` |
| `JWT_SECRET` | Secret key for signing session JWTs (32+ chars) | `change_me_in_production` |
| `SESSION_COOKIE_NAME` | Name of the HTTP-only session cookie | `zap_session` |
| `FIREBASE_PROJECT_ID` | Firebase project ID *(optional in dev)* | `your-firebase-project-id` |
| `FIREBASE_CLIENT_EMAIL` | Firebase service account email *(optional in dev)* | `firebase-adminsdk-...` |
| `FIREBASE_PRIVATE_KEY` | Firebase private key with `\n` escapes *(optional in dev)* | `"-----BEGIN PRIVATE KEY-----..."` |
| `NEXT_PUBLIC_APP_URL` | Public base URL of the Next.js app | `http://localhost:3000` |

> **Note:** If Firebase credentials are omitted, the app automatically uses an in-memory Firestore mock (`lib/firebase.js`) so you can run and test locally right away.

### 3. Run the Application

**Development mode (Next.js only, uses ZAP if running or built-in scanner fallback):**

```bash
pnpm dev
```

**Full local stack with OWASP ZAP Docker container:**

```bash
pnpm local
```

Helper scripts for managing the ZAP container independently:

```bash
pnpm zap:start   # Start OWASP ZAP container on port 8080
pnpm zap:stop    # Stop OWASP ZAP container
```

**Production build:**

```bash
pnpm build
pnpm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new user account |
| `POST` | `/api/auth/login` | Authenticate user and set session cookie |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `GET` | `/api/auth/me` | Get current authentication state |
| `POST` | `/api/ownership/register` | Register a domain and generate a verification token |
| `GET` | `/api/ownership/register` | List registered domains for the current user |
| `POST` | `/api/ownership/verify` | Verify domain ownership via live `<meta>` tag check |
| `POST` | `/api/scan/start` | Validate URL (SSRF + ownership) and start scan |
| `GET` | `/api/scan/status` | Poll scan progress and retrieve alerts |
| `GET` | `/api/scan/history` | Fetch scan history for the current user |
| `DELETE` | `/api/scan/delete` | Delete a scan record |
| `GET` | `/api/reports/export?uuid=...&format=pdf\|csv\|json\|html` | Export scan report in the selected format |
| `GET` | `/api/reports/pdf?uuid=...` | Download PDF vulnerability report |

---

## Team / Contributors

*Major Project — Group Members:*

- **Member 1** — Role / GitHub: `@username`
- **Member 2** — Role / GitHub: `@username`
- **Member 3** — Role / GitHub: `@username`

*(Update this section with your team members' names, roles, and GitHub profile links before publishing.)*

---

## License

This project is licensed under the [MIT License](LICENSE).
