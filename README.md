# TaskFlow 2.0 — AI-Powered Smart Task Management System

**An enterprise-grade MERN SaaS project management, real-time collaboration, and AI productivity platform.**  
Plan sprints with Gemini AI, execute on drag-and-drop Kanban boards, track live billable hours, and ship faster across desktop, tablet, and mobile.

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=07080A)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Gemini AI](https://img.shields.io/badge/Gemini_AI-gemini--3.5--flash--lite-00E5A3?style=flat-square&logo=googlegemini&logoColor=07080A)](https://ai.google.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E_Verified-2EAD33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev/)
[![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://smart-task-management-system-omega.vercel.app)
[![Render](https://img.shields.io/badge/API-Render-46E3B7?style=flat-square&logo=render&logoColor=07080A)](https://smart-task-management-system-la45.onrender.com/api/health)

---

## Live Deployment

* **Live Web App (Vercel):** https://smart-task-management-system-omega.vercel.app
* **Live REST & Socket.io API (Render):** https://smart-task-management-system-la45.onrender.com
* **API Health Check:** https://smart-task-management-system-la45.onrender.com/api/health
* **Instant Demo Login:** Click **`⚡ Instant Demo Workspace (No Sign-Up)`** on `/login` to explore a pre-seeded workspace immediately.

> **Note:** The backend runs on Render's free tier, so the first API call after 15 minutes of inactivity may take ~30–40 seconds to cold-start.

---

## Key Features

* **AI Productivity Assistant (`/ai-assistant`):**
  * **Natural Language → Task:** Converts plain-English deliverables into structured tasks (title, description, priority, due date, category, estimated hours, subtasks, and AI rationale) powered by **Google Gemini (`gemini-3.5-flash-lite`)** over server-side REST (`v1beta`) with OpenAI fallback and a 25s `AbortController` timeout.
  * **AI Project Planner & Risk Detector:** Generates multi-milestone project roadmaps and analyzes real MongoDB workspace tasks for overdue, blocked, or over-estimated risks.
* **Project & Kanban Task Management (`/projects`, `/tasks`, `/add-task`):**
  * Project CRUD with custom Kanban workflow columns, milestones, document links, discussions (`@mentions`), and activity logs.
  * Native HTML5 Drag-and-Drop Kanban board + Compact List view, inline checklists/subtasks, task dependencies with blocked indicators, tags, categories, and a slide-over `TaskDetailDrawer`.
* **Multi-View Calendar & Timeline (`/calendar`):**
  * Switch cleanly between **Monthly**, **Weekly**, **Daily**, and **Project Timeline** views displaying task deadlines and project milestones.
* **Time Tracking & Timesheets (`/timesheets` + `FocusTimer`):**
  * Live MongoDB work timer (`start`/`stop` synced to `task.actualHours`), manual time logging, billable flags, and a floating Pomodoro focus timer with Web Audio chime.
* **Analytics & Exports (`/analytics`):**
  * Weekly (`7d`), Monthly (`30d`), and Quarterly (`90d`) reporting with SVG donut/velocity charts, Project Performance, Estimated vs. Actual Hours, Team Productivity, **CSV Export**, and **PDF Report Export**.
* **Authentication, RBAC Teams & Real-Time Collaboration (`/team`, `/profile`):**
  * JWT Bearer authentication, `bcrypt` hashing, OTP email verification & password reset, Role-Based Access Control (`Admin`, `Manager`, `Member`), `Socket.io` live notifications, and profile avatar upload.
* **Dual Theme & Full Mobile/Tablet Responsiveness:**
  * Instant **Obsidian Dark / Commercial Light** theme switching (`data-theme`), global `Ctrl + K` Command Palette, and zero-overflow responsive layouts (`320px–767px` mobile drawer + `768px–1024px` tablet grids).

---

## Architecture Overview

```mermaid
flowchart LR
    Client["React 18 + Vite SPA<br/>(Vercel Edge CDN)<br/>Axios • Socket.io Client"]
    API["Node.js + Express REST API<br/>+ Socket.io Server (Render)<br/>JWT Auth • RBAC • Rate Limit"]
    DB[("MongoDB Atlas<br/>Mongoose Models & Indexes")]
    AI["Google Gemini REST API (v1beta)<br/>gemini-3.5-flash-lite<br/>(25s Timeout + 400 Fallback)"]

    Client <-->|"HTTPS JSON + WebSockets"| API
    API <-->|"Mongoose ODM"| DB
    API <-->|"Server-Side fetch (API Key Protected)"| AI
```

### Repository Structure

```text
TaskFlow/
├── client/                     # React 18 + Vite frontend (Vercel)
│   ├── e2e/                    # Playwright E2E specs (auth, workspace, ai-assistant, responsive)
│   ├── src/
│   │   ├── components/         # Reusable common UI, App Shell (Sidebar/Topbar), Task widgets
│   │   ├── context/            # AuthContext, SocketContext, ThemeContext, ToastContext
│   │   ├── pages/              # Route-lazy pages (Landing, Dashboard, Projects, Tasks, AI, Analytics...)
│   │   ├── services/           # Axios API layer & service modules
│   │   └── styles/             # Modular CSS3 tokens, base, layout, and responsive breakpoints
│   ├── playwright.config.js    # Desktop Chrome & Mobile Chrome (390x844) E2E configuration
│   └── vercel.json             # SPA route rewrite rules
├── server/                     # Node.js + Express MVC backend (Render)
│   ├── src/
│   │   ├── config/             # MongoDB connection & Socket.io JWT setup
│   │   ├── controllers/        # MVC route handlers
│   │   ├── middleware/         # JWT protect, RBAC roles, validation, NoSQL sanitizer, error handler
│   │   ├── models/             # User, Workspace, Project, Task, TimeEntry, Comment, Notification, ActivityLog
│   │   ├── routes/             # Express REST routers with express-rate-limit
│   │   ├── services/           # aiService.js (Gemini / OpenAI structured JSON integration)
│   │   └── server.js           # HTTP + Express + Socket.io entrypoint
│   └── tests/e2e.test.js       # Backend API integration suite
├── docs/                       # Postman v2.1 collection
├── screenshots/                # Live production UI captures (desktop & mobile)
└── README.md
```

---

## Visual Showcase

### Landing Page & Authentication

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Flagship Obsidian Bento Landing Page</strong><br/>
      <img src="./screenshots/01-landing.png" alt="TaskFlow Landing Page" />
    </td>
    <td width="50%" align="center">
      <strong>Login with Instant Demo &amp; Back to Home</strong><br/>
      <img src="./screenshots/02-auth-login.png" alt="TaskFlow Login Page" />
    </td>
  </tr>
</table>

### Dashboard — Commercial Light Mode vs. Obsidian Dark Mode

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Light Mode Dashboard</strong><br/>
      <img src="./screenshots/03-dashboard-light.png" alt="Dashboard Light Mode" />
    </td>
    <td width="50%" align="center">
      <strong>Dark Mode Dashboard</strong><br/>
      <img src="./screenshots/04-dashboard-dark.png" alt="Dashboard Dark Mode" />
    </td>
  </tr>
</table>

### Kanban Execution & Gemini AI Assistant

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Drag-and-Drop My Tasks Kanban Board</strong><br/>
      <img src="./screenshots/05-my-tasks-kanban.png" alt="My Tasks Kanban Board" />
    </td>
    <td width="50%" align="center">
      <strong>AI Assistant (<code>gemini-3.5-flash-lite</code> Live Preview)</strong><br/>
      <img src="./screenshots/06-ai-assistant.png" alt="AI Productivity Assistant Preview" />
    </td>
  </tr>
</table>

### Analytics & Mobile Responsiveness (`390x844`)

<table>
  <tr>
    <td width="68%" align="center">
      <strong>Analytics &amp; Reporting Charts (Desktop)</strong><br/>
      <img src="./screenshots/07-analytics.png" alt="Analytics and Reports" />
    </td>
    <td width="32%" align="center">
      <strong>Mobile View (<code>390x844</code>)</strong><br/>
      <img src="./screenshots/08-mobile-responsive.png" alt="Mobile Responsive Dashboard" />
    </td>
  </tr>
</table>

---

## Automated E2E Testing (Playwright)

Playwright tests run directly against the live production deployment across **Desktop Chrome (`1280x720`)** and **Mobile Chrome (`390x844`)**:

| Test Suite | Desktop Chrome (`1280x720`) | Mobile Chrome (`390x844`) | Result |
| :--- | :--- | :--- | :--- |
| `client/e2e/auth.spec.js` | 3 passed (`3.4s`, `6.1s`, `7.0s`) | 3 passed (`3.9s`, `5.9s`, `7.4s`) | **6 passed / 0 failed** |
| `client/e2e/workspace.spec.js` | 1 passed (`26.3s`) | 1 passed (`26.8s`) | **2 passed / 0 failed** |
| `client/e2e/ai-assistant.spec.js` | 1 passed (`10.7s`) | 1 passed (`11.1s`) | **2 passed / 0 failed** |
| `client/e2e/responsive.spec.js` | 2 passed (`3.3s`, `8.0s`) | 2 passed (`3.0s`, `7.0s`) | **4 passed / 0 failed** |
| **Total** | **7 passed** | **7 passed** | **14 passed / 0 failed (`29.0s`)** |

### Running Playwright Tests

```bash
cd client

# Run headless E2E suite against production (or override with E2E_BASE_URL)
npm run test:e2e

# Interactive Playwright UI mode
npm run test:e2e:ui

# View HTML test report
npm run test:e2e:report
```

---

## Local Setup & Environment Variables

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/faizankhatib-ctrl/Smart-Task-Management-System.git
cd TaskFlow

# Install backend dependencies
cd server && npm install

# Install frontend dependencies
cd ../client && npm install
```

### 2. Configure Environment Variables

Create `server/.env` (from `server/.env.example`) and `client/.env` (from `client/.env.example`). **Never commit `.env` files.**

| File | Variable | Example / Description |
| :--- | :--- | :--- |
| `server/.env` | `PORT` | `5000` |
| `server/.env` | `NODE_ENV` | `development` or `production` |
| `server/.env` | `MONGO_URI` | `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/taskflow?retryWrites=true&w=majority` |
| `server/.env` | `JWT_SECRET` | Long random secret string for JWT signing |
| `server/.env` | `JWT_EXPIRES_IN` | `7d` |
| `server/.env` | `CLIENT_URL` | `http://localhost:5173` (comma-separated for multiple allowed CORS origins) |
| `server/.env` | `GEMINI_API_KEY` | Google Gemini API key (server-side only; optional) |
| `server/.env` | `GEMINI_MODEL` | `gemini-3.5-flash-lite` (optional override; defaults to `gemini-3.5-flash-lite`) |
| `client/.env` | `VITE_API_URL` | `http://localhost:5000/api` |

### 3. Run Locally

```bash
# Terminal 1 — Backend API & Socket.io
cd server
npm run dev

# Terminal 2 — React + Vite Frontend
cd client
npm run dev
```

Open **`http://localhost:5173`**. You can also import [`docs/TaskFlow.postman_collection.json`](docs/TaskFlow.postman_collection.json) into Postman or run `node tests/e2e.test.js` inside `server/`.

---

## Known Limitations & Coverage Notes

* **Render Free-Tier Cold Start:** On the hosted free-tier backend, the first API request after ~15 minutes of inactivity can take 30–40 seconds while the container wakes up.
* **Stateless JWT Without Refresh Rotation:** Sessions use a single signed JWT (`JWT_EXPIRES_IN=7d`) cleared automatically on `401` responses in `client/src/services/api.js`; silent refresh-token rotation is not yet implemented.
* **Optional SMTP Delivery:** Email verification and password reset codes fall back to returning a dev/demo code when `EMAIL_HOST` / `EMAIL_USER` / `EMAIL_PASS` are omitted in non-SMTP deployments.
* **E2E Happy-Path & Breakpoint Scope:** Playwright (`client/e2e/`) validates positive user flows across `1280x720` and `390x844` (using Instant Demo Workspace fallback when `E2E_TEST_EMAIL`/`E2E_TEST_PASSWORD` are unset), while negative form/auth/AI failure paths, tablet-only drag-and-drop gestures, and multi-tab Socket.io sync are covered via backend integration tests or deferred for future specs.

---

## AI Development Experience (Code0 VS Code Extension & Verification)

### Task 1 — Application Understanding & Architecture Analysis (Code0)
* **Prompt / Focus:** Traced end-to-end MERN request flow from `client/src/services/api.js` → Express routes → `authMiddleware.js` → controllers → Mongoose models, and evaluated tight couplings.
* **Code0 Proof:** [`code0/activity-01-1.png`](./code0/activity-01-1.png) &bull; [`code0/activity-01-2.png`](./code0/activity-01-2.png)
* **Independently Verified:** Confirmed Code0 accurately mapped `TOKEN_KEY`/`USER_KEY`, `401` cleanup, `protect` (`jwt.verify`), and `User.findById(decoded.id).select('-password')`. Caught three inaccuracies against the actual repo: `server/src/server.js` already mounts `helmet()`, strict `cors()`, `sanitizeRequest`, and `express-rate-limit` (Code0 assumed they were missing); `client/` uses Vite's `import.meta.env.VITE_API_URL` rather than CRA's `REACT_APP_API_URL`; and rejected Code0's suggestion to hardcode a fallback `JWT_SECRET`.

### Task 2 — Backend API Validation & MongoDB Error Handling Audit (Code0)
* **Prompt / Focus:** Audited `authRoutes.js`, `taskRoutes.js`, `validateMiddleware.js`, `errorMiddleware.js`, and `taskController.js` for payload validation, `CastError` / `11000` duplicate-key handling, and HTTP status consistency.
* **Code0 Proof:** [`code0/activity-02-1.png`](./code0/activity-02-1.png) &bull; [`code0/activity-02-2.png`](./code0/activity-02-2.png)
* **Independently Verified & Applied:** Confirmed `errorMiddleware.js` handles `SyntaxError` (`400`), `CastError` (`400`), duplicate key `11000` (`409`), `ValidationError` (`400`), and JWT errors (`401`). Corrected Code0's claim that `/login` lacked password type validation (`loginValidation` in `authRoutes.js` already checks `type: 'string'`), and applied the verified 1-line improvement in `server/src/middleware/errorMiddleware.js` aligning the top-level duplicate-key message (`${fieldName} must be unique`) with `errors[].message` (`node --check` passed).

### Task 3 — Frontend Component Refactoring & Dead Code Cleanup (`LoginPage.jsx` & `MyTasksPage.jsx`)
* **Focus:** Audited `client/src/pages/LoginPage.jsx` and `client/src/pages/MyTasksPage.jsx` for dead code, state bugs, and maintainability.
* **Code0 Proof:** [`code0/activity-03-1.png`](./code0/activity-03-1.png) &bull; [`code0/activity-03-2.png`](./code0/activity-03-2.png) *(Code0 read both files before timing out on the free OpenRouter model limit; refactoring and build verification were completed directly).*
* **Verified Outcome:** Removed an unreachable duplicate `handleDemoLogin` function nested inside `if (authLoading)` in `client/src/pages/LoginPage.jsx` (`-22` dead lines) while keeping UI and mobile layout unchanged (`npm run build` passed).

### Task 4 — Debugging & Resilience Audit (Code0)
* **Prompt / Focus:** Audited `server/src/services/aiService.js` and `server/src/middleware/authMiddleware.js` for runtime bugs, timeout edge cases, malformed AI JSON output, and JWT validation errors.
* **Code0 Proof:** [`code0/activity-04-1.png`](./code0/activity-04-1.png) &bull; [`code0/activity-04-2.png`](./code0/activity-04-2.png)
* **Independently Verified:** Confirmed `fetchWithTimeout()` enforces a 25s `AbortController` timeout (`504`) paired with a 30s Axios client timeout, Gemini HTTP `400` triggers a single minimal-payload retry (`502` on repeat failure), `extractJsonObject()` strips fences/recovers braces (`502` on malformed JSON), missing API keys return `503`, and `protect` cleanly throws `401` (missing/malformed/deleted-user) or `500` (missing `JWT_SECRET`), while `AuthContext` clears stale sessions on error.

### Task 5 — E2E Coverage Review & Known Limitations (Code0)
* **Prompt / Focus:** Reviewed `client/e2e/` (`auth.spec.js`, `workspace.spec.js`, `ai-assistant.spec.js`, `responsive.spec.js`) for covered workflows, missing negative edge cases, and README Known Limitations.
* **Code0 Proof:** [`code0/activity-05-1.png`](./code0/activity-05-1.png) &bull; [`code0/activity-05-2.png`](./code0/activity-05-2.png)
* **Independently Verified:** Cross-checked Code0's coverage matrix against `npx playwright test` (**14 / 14 passed in 29.0s**) and incorporated Code0's identified gaps (negative login/form-validation/AI-prompt specs, demo-workspace dependency fallback, and single mobile viewport check) into **Known Limitations & Coverage Notes**.

---

## Author

**Faizan Khatib**  
* **GitHub:** https://github.com/faizankhatib-ctrl  
* **LinkedIn:** https://linkedin.com/in/faizankhatib
