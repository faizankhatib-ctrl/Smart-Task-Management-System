# TaskFlow – Smart Task Management System

## Live Deployment Links

* **Live App (Frontend — Vercel):** https://smart-task-management-system-omega.vercel.app/
* **Live API (Backend — Render):** https://smart-task-management-system-la45.onrender.com
* **API Health Check:** https://smart-task-management-system-la45.onrender.com/api/health

> **Note:** The backend is hosted on Render's free tier, so the first API request after 15 minutes of inactivity may take ~30–40 seconds to wake up.

## 1. Project Name & Description

**TaskFlow – Smart Task Management System** is a full-stack MERN productivity SaaS web application built with modern JavaScript (ES6+ / ESM) and an **Obsidian Bento** dark interface.

### Practical Problem Solved
Students, developers, and individual contributors often juggle scattered to-do notes, missed deadlines, and bloated team tools. TaskFlow solves this by providing a fast, private, distraction-free personal workspace where users can capture tasks with clear priorities (`Low`, `Medium`, `High`), track execution across workflow states (`Pending`, `In Progress`, `Completed`), inspect monthly deadlines on a calendar, and monitor completion trends through real-time analytics—all isolated strictly to their authenticated account.

---

## 2. Features & Functionality

* **Authentication & Private Workspaces:**
  * User registration and login with inline frontend validation and backend schema checks.
  * Passwords hashed with `bcrypt` and never exposed in API responses (`select: false`).
  * Stateless JWT (`jsonwebtoken`) authentication with persistent session restoration (`/api/auth/me`) and protected frontend routes.
  * Strict backend data isolation—every task query and mutation scopes by `{ user: req.user._id }`.
* **Task CRUD, Drag-and-Drop Kanban & List Views (`/tasks`, `/add-task`):**
  * Create, read, edit, and delete tasks with title, description, priority, status, and due dates.
  * Switch seamlessly between a **3-Column Drag-and-Drop Kanban Board** (`Pending` | `In Progress` | `Completed` with Mint drop-target highlights and optimistic updates) and a **Compact List Table** with inline status transitions and overdue Coral highlights.
  * Debounced keyword search, priority/status filtering, sorting (`Newest`, `Oldest`, `Due Date`, `Priority`), and delete confirmation modals.
* **Floating Focus Mode Pomodoro Timer:**
  * Launch a floating bottom-right Pomodoro timer from any task card (`25m Focus`, `15m Sprint`, `5m Break`, Start/Pause, Reset, and one-click **Mark Completed**) that stays visible while navigating across pages.
* **One-Click CSV Export:**
  * Export filtered or full task lists (`Title`, `Description`, `Priority`, `Status`, `Due Date`, `Created At`) directly from **My Tasks** and **Analytics** to a downloadable `.csv` file.
* **Global Keyboard Shortcuts & `Ctrl + K` Command Palette:**
  * `Ctrl + K` / `Cmd + K`: Open the glassmorphic Command Palette to jump to any page or log out.
  * `N`: Quick-jump to `/add-task` from anywhere outside form fields.
  * `?`: Open the Keyboard Shortcuts help modal (`Esc` closes active modals/palettes).
* **Dashboard Bento Overview (`/dashboard`):**
  * Live KPI cards (`Total Tasks`, `Pending`, `In Progress`, `Completed`, `Overdue`), SVG completion ring & progress bar, upcoming deadlines list, and recent tasks with quick status toggles.
* **Deadline Calendar (`/calendar`):**
  * Interactive monthly calendar grid highlighting today and rendering priority-colored task pills per day, paired with a Selected Day inspection drawer and quick date-prefilled task creation.
* **Productivity Analytics (`/analytics`):**
  * Custom responsive SVG Status Distribution Donut Chart, Priority Breakdown Bar Chart, and 7-Day Activity Trend Chart (`Created` vs `Completed`).
* **Profile & Settings (`/profile`):**
  * Update display name and email, change password securely (verifying current password via `bcrypt`), and log out cleanly.

---

## 3. Technologies Used

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Database** | MongoDB Atlas & Mongoose | Cloud NoSQL storage, schema validation, references, and compound indexes |
| **Backend** | Node.js & Express.js (ES6+ ESM) | RESTful MVC API server, security headers (`helmet`), CORS, request logging (`morgan`) |
| **Authentication** | JWT (`jsonwebtoken`) & `bcrypt` | Stateless Bearer token auth and salted password hashing |
| **Frontend** | React.js 18, Vite, React Router v6 | Fast SPA bundling, Context API (`AuthContext`, `ToastContext`), custom hooks |
| **HTTP Client** | Axios | Centralized API instance with JWT request & `401` response interceptors |
| **Styling & Icons** | HTML5, CSS3 (Obsidian Bento), Lucide React | Custom CSS3 design tokens (`#07080A`, `#0E1015`, `#00E5A3`), responsive grid & SVG charts |

---

## 4. Application Architecture

### Folder Structure

```text
TaskFlow/
  client/
    src/
      components/
        common/         # Button, Card, Badge, Input, Select, Modal, Spinner, EmptyState, CommandPalette, ProtectedRoute, ShortcutsModal
        layout/         # AppLayout, Sidebar, Topbar, AuthBrandPane
        tasks/          # TaskFormFields, TaskFormModal, FocusTimer
      context/          # AuthContext.jsx, ToastContext.jsx
      hooks/            # useDebounce.js
      pages/            # LandingPage, RegisterPage, LoginPage, DashboardPage, MyTasksPage, AddTaskPage, CalendarPage, AnalyticsPage, ProfilePage
      services/         # api.js, taskService.js, analyticsService.js, userService.js
      utils/            # taskHelpers.js, exportCsv.js
      App.jsx           # React Router v6 routes + Providers
      index.css         # Obsidian Bento CSS3 design system
      main.jsx
    .env.example
    index.html
    package.json
    vite.config.js
  server/
    src/
      config/           # db.js (MongoDB Atlas connection)
      controllers/      # authController.js, taskController.js, analyticsController.js, userController.js
      middleware/       # authMiddleware.js, validateMiddleware.js, errorMiddleware.js
      models/           # User.js, Task.js
      routes/           # authRoutes.js, taskRoutes.js, analyticsRoutes.js, userRoutes.js
      utils/            # ApiError.js, asyncHandler.js, generateToken.js
      server.js         # Express app & route mounting
    .env.example
    package.json
  docs/
    screenshots/
    TaskFlow.postman_collection.json
  .gitignore
  README.md
```

### Request Flow (MVC + Modular React)
1. **Frontend:** React pages call service functions (`taskService.js`, `analyticsService.js`, `userService.js`) backed by Axios (`api.js`), which automatically attaches `Authorization: Bearer <token>`.
2. **Routing & Middleware:** Express receives requests via Vite's `/api` proxy (or `VITE_API_URL`), runs security/CORS/JSON middleware, checks JWT ownership in `authMiddleware.js` (`protect`), and validates inputs via `validateMiddleware.js`.
3. **Controllers & Models:** Controllers wrapped in `asyncHandler` query Mongoose `User` / `Task` models scoped to `req.user._id` and forward operational or Mongoose/JWT errors to `errorMiddleware.js`.

---

## 5. Setup & Installation Instructions

### Prerequisites
* **Node.js** `v18+` (tested on `v22.20.0`) and **npm** `v9+`
* **MongoDB Atlas** free-tier cluster (with Network Access allowed for your IP)
* **Git**

### 1. Clone the Repository
```bash
git clone <your-github-repository-url>
cd TaskFlow
```

### 2. Install Dependencies
```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in both `server/` and `client/`:

```powershell
# Windows PowerShell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

#### `server/.env` Variables (matches `server/.env.example`)
| Variable | Example Value | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Express server port |
| `NODE_ENV` | `development` | `development` or `production` |
| `MONGO_URI` | `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/taskflow?retryWrites=true&w=majority` | MongoDB Atlas connection string |
| `JWT_SECRET` | `replace_with_a_long_random_secret_key` | Secret key for signing JWT tokens |
| `JWT_EXPIRES_IN` | `7d` | JWT token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS frontend origin |

#### `client/.env` Variables (matches `client/.env.example`)
| Variable | Example Value | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for Axios requests |

> **Security Note:** `.env` and `.env.*` files are strictly excluded by `.gitignore` and must never be committed.

---

## 6. Instructions to Run the Application

Open two terminals inside `TaskFlow/`:

**Terminal 1 — Start Backend API:**
```bash
cd server
npm run dev
```
Expected output:
```text
MongoDB connected: <your-atlas-host>
TaskFlow server running on http://localhost:5000
```

**Terminal 2 — Start Frontend App:**
```bash
cd client
npm run dev
```
Open **`http://localhost:5173`** in your browser.

### API Endpoint Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API & MongoDB connection health check |
| `POST` | `/api/auth/register` | Public | Register a new user and issue JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT |
| `GET` | `/api/auth/me` | Private | Restore current authenticated user |
| `GET` | `/api/tasks` | Private | List user tasks (`search`, `status`, `priority`, `startDate`, `endDate`, `sortBy`, `page`, `limit`) |
| `GET` | `/api/tasks/:id` | Private | Fetch single owned task |
| `POST` | `/api/tasks` | Private | Create a new task |
| `PUT` | `/api/tasks/:id` | Private | Update an owned task |
| `DELETE` | `/api/tasks/:id` | Private | Delete an owned task |
| `GET` | `/api/analytics/dashboard` | Private | KPI totals, completion rate, upcoming & recent tasks |
| `GET` | `/api/analytics/overview` | Private | Status distribution, priority breakdown & 7-day trend |
| `GET` | `/api/users/profile` | Private | Fetch current user profile |
| `PUT` | `/api/users/profile` | Private | Update name and email |
| `PUT` | `/api/users/password` | Private | Verify current password and hash new password |

---

## 7. Screenshots & Demonstration

> Drop captured screenshots into `docs/screenshots/` using the filenames below before pushing to GitHub.

* **Demo Video / Live Link:** `[Add Loom / YouTube / Deployed URL here]`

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

## 8. Testing, Debugging & Known Limitations

### How Workflows & APIs Were Tested
* **Postman Collection:** Import [`docs/TaskFlow.postman_collection.json`](docs/TaskFlow.postman_collection.json) into Postman (`v2.1`) to test all endpoints across Health, Auth, Tasks CRUD, Analytics, Profile, and negative cases (`401` missing token, `400` validation error, `404` nonexistent ObjectId). The `Register` and `Login` requests automatically store `token` in collection variables.
* **Syntax & Production Build Verification:**
  * Verified all backend modules with `node --check`.
  * Verified the React + Vite frontend bundles cleanly with `npm run build`.
* **End-to-End Manual Walkthroughs:** Verified register/login validation, protected route redirects, Kanban & List view updates, search/filter/sort combinations, calendar day selection, analytics chart totals, profile updates, password changes, and mobile/tablet responsiveness.

### Known Limitations
1. **No Real-Time WebSockets:** Changes made in one browser tab require a page refresh or mutation trigger in another tab (no Socket.io push sync yet).
2. **No Email Password Reset Flow:** Users can change their password from Profile & Settings while logged in, but "Forgot Password" email recovery via SMTP is not implemented.
3. **Single-User Private Workspace:** Tasks belong strictly to a single user account; team collaboration, shared boards, and task comments are out of scope for this assessment.
4. **LocalStorage JWT Storage:** Tokens are stored in `localStorage` for SPA simplicity rather than `HttpOnly` cookies (mitigated by client-side sanitization and `401` cleanup).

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
