<div align="center">

<img src="docs/images/banner.webp" alt="ChargeHub: find a charger, book a slot, drive electric" width="100%">

### Find an EV charger by real road distance, book a time slot, and pay at the station.<br>Station owners verify every session with a one-time code. Admins run the whole network.

**[Open the live app →](https://charge-hub-ev-platform.vercel.app)**

[The product](#a-tour-of-the-product) · [Engineering](#engineering-highlights) · [Architecture](#architecture) · [Run it locally](#run-it-locally)

</div>

<br>

<table>
<tr>
<td align="center" width="25%"><h2>3</h2><b>roles</b><br><sub>Driver, station owner and admin, each with its own dashboard</sub></td>
<td align="center" width="25%"><h2>50</h2><b>REST endpoints</b><br><sub>Validated, role-checked and rate-limited</sub></td>
<td align="center" width="25%"><h2>3</h2><b>AI tools</b><br><sub>The assistant searches stations, reads bookings and estimates costs on live data</sub></td>
<td align="center" width="25%"><h2>₹0</h2><b>hosting bill</b><br><sub>Runs entirely on the free plans of Vercel, Render and MongoDB Atlas</sub></td>
</tr>
</table>

## Why ChargeHub

Most charger maps show straight-line distance, so a station "2 km away" can be a 20-minute drive around a river or a railway line, and there's no way to know whether it will be free when you get there. ChargeHub answers the three questions an EV driver actually has:

- **How far is it by road?** Every station shows its driving distance and time from where you are.
- **Can I get a slot?** You see the free start times and book one, up to 30 days ahead.
- **Will the session be recorded fairly?** The owner confirms you arrived with a code sent to your email, which completes the booking and records the payment.

## A tour of the product

<img src="docs/images/finder.webp" alt="Station finder with road distances and a map" width="100%">

**Find.** Search any town, village, landmark or plus code in India, use GPS, or drop a pin. Stations are ranked by road distance and drive time, and can be filtered by vehicle type and sorted by distance, price or availability.

<table>
<tr>
<td width="50%"><img src="docs/images/booking.webp" alt="Booking a charging slot"></td>
<td width="50%"><img src="docs/images/assistant.webp" alt="Ask Me AI assistant answering with live stations"></td>
</tr>
<tr>
<td><b>Book.</b> The slot picker only offers start times that are free and inside the station's opening hours for the chosen duration. Taken times are crossed out.</td>
<td><b>Ask.</b> "Ask Me" understands text, voice and photos, and answers with live data. Here Gemini called the station search tool and returned bookable cards.</td>
</tr>
<tr>
<td><img src="docs/images/user-dashboard.webp" alt="Driver dashboard"></td>
<td><img src="docs/images/provider-dashboard.webp" alt="Station owner dashboard"></td>
</tr>
<tr>
<td><b>Drive.</b> Drivers see their next charge, spending and history, then rate each session and download a receipt.</td>
<td><b>Earn.</b> Station owners add chargers with an exact map pin, switch them online or offline, verify sessions and track what they've collected.</td>
</tr>
<tr>
<td><img src="docs/images/provider-analytics.webp" alt="Station owner analytics"></td>
<td><img src="docs/images/admin-dashboard.webp" alt="Admin console"></td>
</tr>
<tr>
<td><b>Grow.</b> Monthly bookings, busiest times of day and per-station performance, with CSV export.</td>
<td><b>Oversee.</b> Admins approve stations and owners, manage accounts, resolve reported issues and set the platform fee.</td>
</tr>
</table>

<img src="docs/images/mobile.webp" alt="ChargeHub on a phone: home, station finder and assistant" width="100%">

**Built for the phone in your car.** Every screen adapts to mobile, with a bottom navigation bar, a station list that scrolls in its own panel and an assistant that fills the screen.

<img src="docs/images/themes.webp" alt="Dark and light themes" width="100%">

**Dark and light themes**, and each role's panel has its own accent colour: green for drivers, amber for owners, blue for admins.

### More features

- **Guests** browse the full station map without an account. Signing in to book returns them to the same station with the booking form open.
- **Drivers** get directions in Google Maps, a saved default location, booking cancellation, issue reporting and notifications. The assistant listens in English, Tamil or Hindi and can read its answers aloud.
- **Admins** can turn driver and owner sign-ups on or off, switch on maintenance mode, block accounts and add other admins.
- **Everyone** can use Google sign-in, edit their profile, change their password or delete their account (which cancels upcoming bookings).

## Engineering highlights

The interesting parts are the problems behind the screens:

| Problem | How ChargeHub solves it |
|---|---|
| **Straight-line distance is misleading, and routing APIs are rate-limited** | Road distance and drive time come from OpenRouteService, falling back to OSRM and then to a clearly labelled estimate. Results are cached in MongoDB for 24 hours per ~100 m area, so nearby users share them and the free quota lasts. |
| **Drivers search for villages and landmarks, not street addresses** | A GeoNames gazetteer of Indian places stored in MongoDB, Photon and Nominatim for addresses and landmarks, and an Open Location Code (plus code) decoder. Station pins are checked against their written address when saved. |
| **Two drivers must never get the same slot** | The server checks overlapping bookings, opening hours (including overnight hours) and the 30-day window, all in Indian Standard Time. Slots that pass without a verified session are marked as no-shows automatically. |
| **Cash payments need proof the driver was there** | A 6-digit code is emailed to the driver and stored only as an HMAC-SHA256 hash, compared in constant time, limited to 5 attempts, with a 30-second resend cooldown. Verifying it completes the session and records the payment and platform fee. |
| **An AI assistant must not make up stations** | Google Gemini uses function calling over live data (`find_stations`, `get_my_bookings`, `estimate_charge`), so answers come from the database. Guests can use it, but questions about bookings need a sign-in. |
| **Gemini refuses requests from the backend's hosting region** | Gemini calls go through a small serverless relay on Vercel's Mumbai region, protected by a shared secret, while everything else stays close to the database. See [`api/gemini.js`](ChargeHub_frontend/api/gemini.js). |
| **Free servers sleep after 15 minutes** | The app wakes the backend the moment the site opens, and every API call waits for that handshake instead of failing, so users see a short wait rather than an error. |
| **Misconfigured deploys fail in confusing ways** | Settings are checked at startup and a missing one stops the server with a clear message. The health check reports the database state, shutdown is graceful, and a production build refuses to run without its API URL. |

Security throughout: bcrypt password hashing (cost 12), JWT sessions, Google sign-in verified on the server, role checks on every route, Helmet headers, input validation and stricter rate limits on login and sign-up.

## How a charging session works

```mermaid
sequenceDiagram
    autonumber
    actor D as Driver
    participant C as ChargeHub
    actor O as Station owner
    D->>C: Find stations near me
    C-->>D: Stations ranked by road distance and drive time
    D->>C: Book 6:00 PM for 2 hours
    C-->>D: Confirmed (slot, opening hours and 30-day window checked)
    Note over D,O: At the station
    O->>C: Send the session code
    C-->>D: Emails a 6-digit code (stored only as a hash)
    D->>O: Reads out the code
    O->>C: Verify the code
    C-->>O: Session completed, cash payment and platform fee recorded
    D->>C: Rate the session and download the receipt
```

## Architecture

```mermaid
flowchart LR
    U["React app<br/>(Vercel)"] -->|REST + JWT| A["Express API<br/>(Render)"]
    U -->|Google sign-in| F[Firebase Auth]
    U -->|Map tiles| O[OpenStreetMap]
    A --> M[(MongoDB Atlas)]
    A -->|Assistant| V["Gemini relay<br/>(Vercel, Mumbai)"] --> G[Google Gemini]
    A -->|Session codes| E[Brevo email]
    A -->|Road distance| R[OpenRouteService / OSRM]
    A -->|Place search| P[Photon / Nominatim]
```

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), React Router, Zustand, Axios, Recharts, Leaflet |
| **Backend** | Node.js 22, Express, Mongoose, JWT, bcrypt, express-validator, Helmet, express-rate-limit |
| **Data** | MongoDB Atlas, with geospatial indexes for nearest-station queries |
| **Services** | Google Gemini, Firebase Authentication, Brevo, OpenRouteService, OSRM, Photon, Nominatim, OpenStreetMap |
| **Hosting** | Vercel (frontend and Gemini relay), Render (API) |

**Performance:** route-level code splitting, large libraries in separately cached bundles, gzip compression, lean database queries and long-term caching for built assets.

## Run it locally

You need **Node.js 22** and a free **MongoDB Atlas** cluster. The API keys for maps, email and the assistant are optional: without one, only the matching feature is switched off.

```bash
# 1. API (http://localhost:5000)
cd ChargeHub_backend
npm install
cp .env.example .env            # add MONGODB_URI and JWT_SECRET at minimum
npm run setup-admin -- admin@example.com "StrongPassword" "Admin Name"
npm run import-places           # place names for location search
npm run dev

# 2. Web app (http://localhost:8080), in a second terminal
cd ChargeHub_frontend
npm install
cp .env.example .env
npm run dev
```

Sign in as the admin, or create a driver or station owner account from the sign-up page.

## Reference

<details>
<summary><b>Configuration</b></summary>
<br>

Each app has an `.env.example` listing every variable. `.env` files are git-ignored; in production, set the values in the Render and Vercel dashboards.

**Backend** (`ChargeHub_backend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Random secret for sessions, 32+ characters in production: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `FRONTEND_URL` | In production | Allowed frontend URL(s), comma-separated |
| `JWT_EXPIRE` | No | Session length (default `7d`) |
| `PORT`, `NODE_ENV` | No | Server port (default `5000`) and environment |
| `BREVO_API_KEY`, `EMAIL_FROM` | For session codes | Brevo API key and a sender address verified in Brevo |
| `FIREBASE_PROJECT_ID` | For Google sign-in | Firebase project that issues the ID tokens |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | For the assistant | Key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `GEMINI_RELAY_URL`, `GEMINI_RELAY_SECRET` | In production | Send Gemini calls through the relay instead of using `GEMINI_API_KEY` directly |
| `ORS_API_KEY` | Recommended | [OpenRouteService](https://openrouteservice.org/dev/#/signup) key for road distances (OSRM is used without it) |
| `OSRM_URL` | No | Custom OSRM server (defaults to the public one) |

**Frontend** (`ChargeHub_frontend/.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend URL ending in `/api`. Required for production builds. |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase web app config (Firebase console → Project settings → Your apps) |
| `GEMINI_API_KEY`, `GEMINI_RELAY_SECRET` | Set in the Vercel dashboard only, for the Gemini relay. No `VITE_` prefix, so they never reach the browser. |

**Google sign-in:** in the Firebase console, enable **Google** under Authentication → Sign-in method, and add the deployed domain under Authentication → Settings → Authorized domains.

</details>

<details>
<summary><b>Deployment (Render + Vercel, free plans)</b></summary>
<br>

1. **MongoDB Atlas:** under Network Access, allow `0.0.0.0/0`, because Render's free plan has no fixed IP address.
2. **API on Render:** New → Blueprint → select this repository. [`render.yaml`](render.yaml) sets up the service: free plan, Node 22, health check, production mode and a generated `JWT_SECRET`. Enter the requested values, then check that `https://<service>.onrender.com/api/health` returns `"status":"OK"`. Run `setup-admin` and `import-places` from your own computer against the same `MONGODB_URI`.
3. **Web app on Vercel:** Add New → Project → import the repository → set **Root Directory** to `ChargeHub_frontend`. Add `VITE_API_URL=https://<service>.onrender.com/api`, the four `VITE_FIREBASE_*` values, and `GEMINI_API_KEY` and `GEMINI_RELAY_SECRET`. Deploy, then put the Vercel URL into Render's `FRONTEND_URL`. [`vercel.json`](ChargeHub_frontend/vercel.json) handles page routing, asset caching, security headers and the relay's region.
4. **Gemini relay:** generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Set it as `GEMINI_RELAY_SECRET` on both Vercel and Render, and set Render's `GEMINI_RELAY_URL` to `https://<your-vercel-domain>/api/gemini`.
5. **Final checks:** add the Vercel domain to Firebase's authorized domains, and make sure `EMAIL_FROM` is a verified Brevo sender. If Brevo rejects emails with a 401 error, allow Render's IP addresses under Brevo → Security → Authorized IPs. An uptime monitor calling `/api/health` every 10 minutes keeps the free API awake.

</details>

<details>
<summary><b>API reference</b></summary>
<br>

Base URL `/api`. Responses are JSON in the form `{ success, message?, data? }`, with standard status codes (400 invalid input, 401 not signed in, 403 not allowed, 404 not found, 409 conflict, 429 rate limited, 503 maintenance).

| Area | Endpoints |
|---|---|
| **Auth** | `POST /auth/register` · `POST /auth/login` · `POST /auth/google` · `GET /auth/me` · `PUT /auth/update-profile` · `POST /auth/verify-password` · `PUT /auth/change-password` · `DELETE /auth/me` |
| **Stations** | `GET /stations` · `GET /stations/nearby?lat=&lng=` · `GET /stations/stats` · `GET /stations/mine` · `POST /stations` · `PUT /stations/:id` · `PATCH /stations/:id/availability` · `DELETE /stations/:id` |
| **Bookings** | `GET /bookings/availability/:stationId` · `POST /bookings` · `GET /bookings/my-bookings` · `PATCH /bookings/:id/cancel` · `POST /bookings/:id/rate` · `GET /bookings/provider` · `POST /bookings/:id/otp` · `POST /bookings/:id/verify` · `DELETE /bookings/:id` |
| **Dashboards** | `GET /users/stats` · `GET /providers/stats` · `GET /providers/analytics` · `GET /notifications` |
| **Reports** | `POST /reports` · `GET /reports` · `PATCH /reports/:id/resolve` · `DELETE /reports/:id` |
| **Admin** | `GET /admin/stats` · `GET /admin/analytics` · `GET /admin/transactions` · `GET /admin/users` · `POST /admin/users/admin` · `PATCH /admin/users/:id/block` · `PATCH /admin/users/:id/approve` · `DELETE /admin/users/:id` · `GET /admin/stations` · `PATCH /admin/stations/:id/verify` · `GET` and `PUT /admin/settings` |
| **Location** | `GET /geocode/search?q=` · `GET /geocode/reverse?lat=&lng=` · `GET /geocode/check-pin` |
| **Assistant and health** | `POST /chat` · `GET /health` |

</details>

<details>
<summary><b>Project structure and scripts</b></summary>
<br>

```
├── ChargeHub_backend/        Express API
│   ├── controllers/          Request handlers, one file per area
│   ├── services/             AI assistant, email, geocoding, routing, slot booking, station search
│   ├── models/               User, Station, Booking, Payment, Report, Settings, Place, CacheEntry
│   ├── routes/               Routes with input validation
│   ├── middleware/           Auth (JWT, roles, maintenance mode), validation, errors
│   ├── utils/                Cache, geo maths, plus codes, statistics, time helpers
│   └── config/               Database connection and startup settings check
├── ChargeHub_frontend/       React app
│   ├── src/pages/            Public pages and the driver, owner and admin dashboards
│   ├── src/components/       Maps, booking, chat assistant and shared UI
│   ├── src/hooks/            Location, voice, booking and animation hooks
│   ├── src/services/api.ts   Typed API client with the server wake-up handshake
│   └── api/gemini.js         Serverless Gemini relay
├── docs/images/              README screenshots
└── render.yaml               Render deployment blueprint
```

| Where | Command | What it does |
|---|---|---|
| Backend | `npm run dev` / `npm start` | Start the API with auto-reload / in production mode |
| Backend | `npm run setup-admin -- <email> <password> [name]` | Create an admin, or promote an existing account |
| Backend | `npm run import-places` | Load the GeoNames place list (safe to re-run) |
| Backend | `npm run audit:locations` | Report stations whose pin doesn't match their address (`:fix` corrects plus-code conflicts after a backup) |
| Backend | `npm run seed` | Insert demo stations. ⚠️ Deletes all users and stations first, so only use it on an empty database. |
| Frontend | `npm run dev` / `npm run build` / `npm run lint` | Development server / production build / ESLint |

</details>

## Acknowledgements

Place data from [GeoNames](https://www.geonames.org) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) · Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors · Routing by [OpenRouteService](https://openrouteservice.org) and [OSRM](https://project-osrm.org) · Geocoding by [Photon](https://photon.komoot.io) and [Nominatim](https://nominatim.org)

Screenshots use invented demo data.

<div align="center">
<br>
<sub>Built by <a href="https://github.com/kaviyasudhanc0404-source">Kaviyasudhan</a></sub>
</div>
