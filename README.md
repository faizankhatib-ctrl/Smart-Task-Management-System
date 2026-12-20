# TaskFlow 2.0 – Smart Project Management & Team Collaboration SaaS Platform

## Live Deployment Links

* **Live App (Frontend — Vercel):** https://smart-task-management-system-omega.vercel.app/
* **Live API (Backend — Render):** https://smart-task-management-system-la45.onrender.com
* **API Health Check:** https://smart-task-management-system-la45.onrender.com/api/health

> **Note:** The backend is hosted on Render's free tier, so the first API request after 15 minutes of inactivity may take ~30–40 seconds to wake up.

## 1. Project Name & Description

**TaskFlow 2.0** is a full-stack MERN SaaS project management, time-tracking, and team collaboration platform built with modern JavaScript (ES6+ / ESM) and dual **Obsidian Bento (Dark)** & **Commercial Slate (Light)** themes.

### Practical Problem Solved
Teams and builders frequently split work across disconnected task lists, project docs, time trackers, and spreadsheets. TaskFlow 2.0 unifies workspace RBAC teams, multi-column project Kanban boards, task dependencies, real-time Socket.io collaboration (`@mentions`, comments, persistent notifications), multi-view calendars, live timesheets, productivity reports (CSV + PDF), and an integration-ready server-side AI productivity assistant inside one cohesive platform.

---

## 2. Features & Functionality

* **Authentication, Email Verification & Workspace RBAC (`/register`, `/login`, `/forgot-password`, `/verify-email`, `/team`):**
  * JWT (`jsonwebtoken`) Bearer authentication with `bcrypt` password hashing and `express-rate-limit` brute-force protection.
  * 6-digit SHA-256 Forgot/Reset Password & Email Verification flows backed by Nodemailer SMTP (`EMAIL_*`) with graceful fallback when SMTP is unconfigured.
  * **Role-Based Access Control (`Admin`, `Manager`, `Member`)** enforced server-side via `authorizeRoles`, with workspace invitations, role management, and Member Workload & Productivity dashboards.
  * 1-Click **Instant Recruiter Demo** login (`POST /api/auth/demo-login`) seeding a realistic workspace.
* **Project Management & Custom Kanban (`/projects`, `/projects/:id`):**
  * Full Project CRUD with status (`Planning`, `Active`, `On Hold`, `Completed`), priority, color accents, date ranges, custom Kanban workflow columns (add/rename/delete), milestones, project documents, **Discussions** (`@mentions`), and **Activity History**.
* **Advanced Task Management & Slide-Over Inspector (`/tasks`, `/add-task`):**
  * Native HTML5 Drag-and-Drop Kanban + Compact List table, tags, categories, **task dependencies** (with blocked indicators), **estimated vs. actual hours**, file/link attachments, and checklists/subtasks (`PATCH /api/tasks/:id/subtasks/:subtaskId`).
  * Slide-over `TaskDetailDrawer` with 1-click inline subtask toggling, quick `+0.5h` hour logging, attachments, and live comments.
  * Filter by search, status, priority, category, tag, and assignee; sort by newest, due date, priority, or estimated hours.
* **Multi-View Calendar & Timeline (`/calendar`):**
  * Switch across **Monthly**, **Weekly**, **Daily**, and **Project Timeline** views displaying both task deadlines and project milestones with inline toggling.
* **Real-Time Collaboration & Notification Center (`Socket.io`):**
  * JWT-authenticated Socket.io rooms (`user:<id>`, `workspace:<id>`, `project:<id>`) pushing real-time assignment alerts, `@mention` notifications, comments, and Kanban sync.
  * Topbar **Notification Center** combining persistent notifications (`Updates` tab with unread badge, mark-read, mark-all-read, dismiss) and upcoming/overdue `Deadlines`.
* **Time Tracking & Timesheets (`/timesheets` + Floating `FocusTimer`):**
  * Live MongoDB time tracker (`POST /api/time/start` & `/stop`), manual time entry logging, automatic `task.actualHours` synchronization, billable tracking, and filterable team/personal timesheets.
  * Dual-mode floating `FocusTimer` supporting Pomodoro countdowns (with Web Audio chime) and live database time tracking.
* **Analytics, Reports & Exports (`/analytics`):**
  * **Weekly (7d)**, **Monthly (30d)**, and **Quarterly (90d)** reporting windows with Status Donut, Priority Breakdown, Velocity Bar Chart, **Project Performance**, **Estimated vs. Actual Hours**, and **Team Productivity** (on-time delivery rate & tracked hours).
  * Paginated full **CSV Export** and print-ready **PDF Report Export**.
* **AI Productivity Assistant (`/ai-assistant`):**
  * Server-side integration for **Google Gemini** (`GEMINI_API_KEY`) or **OpenAI** (`OPENAI_API_KEY`) with Natural Language → Task parsing, AI Project Planner, and Workspace Insights & Risk Detection—plus an honest Integration-Ready setup state when no API key is set.
* **Global Search, Keyboard Shortcuts & Dual Theme:**
  * `Ctrl + K` / `Cmd + K` searches live Tasks, Projects, Team Members, and pages (`N` creates a task, `?` opens shortcuts help), with instant **Obsidian Dark / Commercial Light** switching across every chart and view.

---

## 3. Technologies Used

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Database** | MongoDB Atlas & Mongoose | Cloud NoSQL storage for Users, Workspaces, Projects, Tasks, TimeEntries, Comments, Notifications & ActivityLogs |
| **Backend** | Node.js, Express.js (ES6+ ESM), Socket.io | MVC REST API, real-time WebSockets, Helmet security, NoSQL key sanitization, CORS & rate limiting |
| **Auth & Mail** | JWT (`jsonwebtoken`), `bcrypt`, `nodemailer` | Stateless auth, salted password hashes, SMTP verification/invites with safe fallback |
| **AI Integration** | Server-side `fetch` (Gemini / OpenAI) | Structured JSON generation without exposing API keys to client |
| **Frontend** | React.js 18, Vite (route lazy loading), React Router v6 | Modular SPA with `AuthContext`, `ThemeContext`, `SocketContext`, `ToastContext` |
| **HTTP & Realtime** | Axios & `socket.io-client` | JWT request/401 interceptors + auto-reconnecting live rooms |
| **Styling & Icons** | HTML5, Modular CSS3 (`tokens`, `base`, `layout`, `pages`), Lucide React | Dark/Light CSS custom properties, responsive layouts, theme-aware SVG charts |

---

## 4. Application Architecture

### Folder Structure

```text
TaskFlow/
  client/
    src/
      components/
        common/         # Badge, Button, Card, CommandPalette (Global Search), EmptyState, Input, Modal, ProtectedRoute, Select, ShortcutsModal, Spinner
        layout/         # AppLayout, AuthBrandPane, Sidebar, Topbar (Notification Center + Theme Toggle)
        tasks/          # FocusTimer, TaskComments (@Mentions), TaskDetailDrawer, TaskFormFields, TaskFormModal
      context/          # AuthContext.jsx, SocketContext.jsx, ThemeContext.jsx, ToastContext.jsx
      hooks/            # useDebounce.js
      pages/            # LandingPage, RegisterPage, LoginPage, ForgotPasswordPage, VerifyEmailPage, DashboardPage, ProjectsPage, ProjectDetailPage, TeamPage, MyTasksPage, AddTaskPage, CalendarPage, TimesheetsPage, AnalyticsPage, AIAssistantPage, ProfilePage
      services/         # api.js, authService.js, taskService.js, projectService.js, workspaceService.js, notificationService.js, commentService.js, timeService.js, analyticsService.js, aiService.js, userService.js
      styles/           # tokens.css, base.css, layout.css, pages.css
      utils/            # taskHelpers.js, exportCsv.js, exportPdf.js
      App.jsx           # Route-level React.lazy code splitting + Providers
      index.css
      main.jsx
    vercel.json         # SPA route rewrites for Vercel
  server/
    src/
      config/           # db.js, socket.js
      controllers/      # authController, taskController, projectController, workspaceController, notificationController, commentController, timeController, analyticsController, aiController, userController
      middleware/       # authMiddleware, roleMiddleware, validateMiddleware, sanitizeMiddleware, errorMiddleware
      models/           # User, Workspace, Project, Task, TimeEntry, Notification, Comment, ActivityLog
      routes/           # authRoutes, taskRoutes, projectRoutes, workspaceRoutes, notificationRoutes, commentRoutes, timeRoutes, analyticsRoutes, aiRoutes, userRoutes
      services/         # aiService.js
      utils/            # ApiError, asyncHandler, collaboration, generateToken, sendEmail
      server.js         # HTTP + Express + Socket.io server
    tests/
      e2e.test.js       # Full automated live E2E test suite
  docs/
    screenshots/
    TaskFlow.postman_collection.json
```

---

## 5. Setup & Installation Instructions

### Prerequisites
* **Node.js** `v18+` (tested on `v22.20.0`) and **npm** `v9+`
* **MongoDB Atlas** cluster (or MongoDB URI)
* **Git**

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/faizankhatib-ctrl/Smart-Task-Management-System.git
cd TaskFlow

cd server && npm install
cd ../client && npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in both `server/` and `client/`:

#### `server/.env` Variables (matches `server/.env.example`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | Yes (`5000`) | Express & Socket.io server port |
| `NODE_ENV` | Yes | `development` or `production` |
| `MONGO_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Long random secret key for JWT signing |
| `JWT_EXPIRES_IN` | Yes (`7d`) | JWT token expiration |
| `CLIENT_URL` | Yes | Comma-separated allowed CORS origins (e.g., Vercel URL + `http://localhost:5173`) |
| `EMAIL_HOST` / `EMAIL_PORT` / `EMAIL_USER` / `EMAIL_PASS` | Optional | Nodemailer SMTP credentials (falls back cleanly when empty) |
| `GEMINI_API_KEY` or `OPENAI_API_KEY` | Optional | Server-side AI Assistant provider key |

#### `client/.env` Variables
| Variable | Example Value | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for Axios & Socket.io |

---

## 6. Instructions to Run & Test

```bash
# Terminal 1 — Backend + Socket.io
cd server
npm run dev

# Terminal 2 — Frontend
cd client
npm run dev
```

Open **`http://localhost:5173`**.

To run the full automated End-to-End test suite against the running backend:
```bash
cd server
node tests/e2e.test.js
```

### Core API Endpoint Summary

| Group | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **Health** | `/api/health` | `GET /` (API & MongoDB status) |
| **Auth** | `/api/auth` | `POST /register`, `POST /login`, `POST /demo-login`, `GET /me`, `POST /forgot-password`, `POST /reset-password`, `POST /send-verification`, `POST /verify-email` |
| **Tasks** | `/api/tasks` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/subtasks/:subtaskId`, `DELETE /:id` |
| **Projects** | `/api/projects` | `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `/columns`, `/milestones`, `/documents` |
| **Workspaces** | `/api/workspaces` | `GET /current`, `PUT /current`, `GET /current/workload`, `POST /current/invites`, `POST /invites/accept`, `PATCH /current/members/:memberId/role`, `DELETE /current/members/:memberId` |
| **Collaboration** | `/api/notifications`, `/api/comments` | `GET /notifications`, `PATCH /notifications/read-all`, `GET /comments`, `POST /comments`, `GET /comments/activity` |
| **Time Tracking** | `/api/time` | `GET /`, `GET /active`, `POST /start`, `POST /stop`, `POST /manual`, `DELETE /:id` |
| **Analytics & AI** | `/api/analytics`, `/api/ai` | `GET /analytics/dashboard`, `GET /analytics/overview?range=7d|30d|90d`, `GET /ai/status`, `POST /ai/nl-to-task`, `POST /ai/plan-project`, `POST /ai/analyze-workspace` |
| **Users** | `/api/users` | `GET /profile`, `PUT /profile`, `PUT /password` |

---

## 7. Screenshots & Demonstration

* **Live Production App:** https://smart-task-management-system-omega.vercel.app/

| Page | Screenshot |
| :--- | :--- |
| Landing Page | ![Landing Page](docs/screenshots/landing.png) |
| Login Page | ![Login Page](docs/screenshots/login.png) |
| Dashboard | ![Dashboard](docs/screenshots/dashboard.png) |
| My Tasks (Board & List) | ![My Tasks](docs/screenshots/my-tasks.png) |
| Calendar | ![Calendar](docs/screenshots/calendar.png) |
| Analytics | ![Analytics](docs/screenshots/analytics.png) |
| Profile & Settings | ![Profile](docs/screenshots/profile.png) |

---

## 8. Testing, Security & Known Notes

* **Automated E2E Suite:** [`server/tests/e2e.test.js`](server/tests/e2e.test.js) tests Health, Auth, Email Verification, Forgot/Reset Password, Tasks + Subtasks + Dependencies + Attachments, Cross-user Privacy (`404`), Projects + Custom Columns + Milestones + Documents, Workspaces + Invites + RBAC (`403`/`200`), Persistent Notifications + `@Mentions` Comments + Activity Logs, Live & Manual Time Tracking + `actualHours` sync, Range Analytics (`7d`/`30d`/`90d`), and AI status handling, cleaning up temporary records afterward.
* **Postman Collection:** Import [`docs/TaskFlow.postman_collection.json`](docs/TaskFlow.postman_collection.json) (`v2.1`) to test all endpoints manually.
* **Security Hardening:** Helmet headers, strict multi-origin CORS, JWT `protect`, `authorizeRoles` RBAC, `sanitizeRequest` NoSQL `$`/`.` key stripping, `express-rate-limit` on `/api`, `/api/auth`, and `/api/ai`, and non-production secret safety.
* **AI Provider Requirement:** AI generation endpoints require `GEMINI_API_KEY` or `OPENAI_API_KEY` in `server/.env`; without a key, the UI shows an Integration-Ready setup state and returns `503` instead of fabricating outputs.

---

## 9. AI Development Experience (Code0 VS Code Extension)

> Fill in each activity below with your actual Code0 VS Code extension prompts, observations, and screenshots after running them in VS Code.

### Activity 1 — Code Explanation
* **Task:** `[e.g., Inspect authMiddleware.js JWT verification & User.js bcrypt pre-save hook]`
* **How Code0 Helped:** `[Describe what Code0 explained about the code]`
* **What I Independently Verified:** `[Describe how you verified it against Express/Mongoose behavior or Postman]`
* **Final Outcome:** `[Summarize takeaway or screenshot reference]`

### Activity 2 — Code Review
* **Task:** `[e.g., Review taskController.js for user ownership isolation and edge cases]`
* **How Code0 Helped:** `[Describe issues or suggestions Code0 flagged]`
* **What I Independently Verified:** `[Describe cross-user Postman test or manual check you ran]`
* **Final Outcome:** `[Summarize accepted/rejected changes]`

### Activity 3 — Debugging
* **Task:** `[e.g., Diagnose a date/timezone or API integration error]`
* **How Code0 Helped:** `[Describe Code0's root-cause suggestion]`
* **What I Independently Verified:** `[Describe how you reproduced and confirmed the fix in DevTools/Postman]`
* **Final Outcome:** `[Summarize resolved bug]`

### Activity 4 — Refactoring / Test Assistance
* **Task:** `[e.g., Generate edge-case test payloads or review validation rules]`
* **How Code0 Helped:** `[Describe Code0's refactoring/test suggestions]`
* **What I Independently Verified:** `[Describe running the tests/build to verify behavior]`
* **Final Outcome:** `[Summarize improvement]`
