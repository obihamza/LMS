# Velmont University LMS

**A bilingual learning management system for students, instructors, department heads, and university administrators.**

Velmont connects the public course catalog to the work that happens during a semester. Students can explore a faculty in the interactive 3D campus, find a course, and follow their progress from the first lesson to the final grade. Instructors manage sections and assessments, while department heads review proposals and administrators oversee enrollment and reporting.

[Local setup](#local-setup) · [Demo accounts](#demo-accounts) · [Architecture](#architecture) · [Tests](#tests) · [Troubleshooting](#troubleshooting)

## Explore Velmont

The public homepage features a scroll-controlled WebGL campus. The building separates into floors, and visitors can select a faculty, rotate the model, and inspect the rooms. The catalog, course outlines, and instructor profiles use data from the Laravel API.

The interface supports Arabic with right-to-left layouts and English with left-to-right layouts. Users can switch themes, and the site remembers their preference.

| Portal | What users can do | Sign-in route |
| --- | --- | --- |
| Student | Follow lessons, submit assignments, take quizzes, and track grades, attendance, and payments | `/login/student` |
| Instructor | Manage sections, publish learning materials, record attendance, and grade submissions | `/login/instructor` |
| Department Head | Review course proposals, teaching loads, and seat occupancy within one department | `/login/department-head` |
| Computer Center | Manage accounts, permissions, academic structure, enrollments, reports, and audit records | `/login/admin` |

**How a course reaches the catalog.** An instructor submits a proposal. A department head can publish it or return it with a revision note. Laravel checks that the proposal is pending, belongs to the head's department, and was submitted by someone else. It records the decision and notifies the instructor. Administrators with course permissions can also review proposals.

## Screenshots

These screens use a fresh database populated with sample accounts.

| Student dashboard in Arabic | Instructor dashboard in English |
| --- | --- |
| ![Student dashboard with coursework and grades](docs/screenshots/student.png) | ![Instructor work list and progress](docs/screenshots/instructor.png) |

| Section discussion and progress badges | Course feedback and performance |
| --- | --- |
| ![Student question and instructor reply](docs/screenshots/discussion.png) | ![Course averages and review counts](docs/screenshots/ratings.png) |

The instructor sees a course average across their own sections after at least three distinct students respond. Review comments and individual scores remain private.

## Local setup

These commands use Windows PowerShell and start from the repository root, the folder containing `backend/` and `frontend/`. Use the full project source. If you received the team archives, assemble all contributions first.

### Prerequisites

- PHP 8.2 or later and Composer 2. Enable PDO MySQL for the application and PDO SQLite for the test suite.
- Node.js 22.12+ and npm. Node.js 24 is a suitable choice.
- MySQL or MariaDB. With XAMPP, start MySQL in the control panel and make sure PowerShell can run PHP.

### 1. Create a local database

Run this statement in phpMyAdmin or a MySQL client. Use a separate database name if you already have a working Velmont installation.

```sql
CREATE DATABASE sindyan_lms
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 2. Configure Laravel

In the first terminal, install the locked dependencies and create the local configuration.

```powershell
Set-Location backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
composer install
```

Edit the following entries in `backend/.env`. Replace the database credentials with those for your local server.

```dotenv
APP_ENV=local
APP_URL=http://127.0.0.1:8000
FRONTEND_URL=http://localhost:5173
SANCTUM_STATEFUL_DOMAINS=127.0.0.1:4173,localhost:4173,localhost:5173,127.0.0.1:5173

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=sindyan_lms
DB_USERNAME=your_local_user
DB_PASSWORD=your_local_password
```

Generate an application key **only for a new installation with an empty `APP_KEY`**. Keep the existing key when reconnecting to an installation.

```powershell
php artisan key:generate
php artisan migrate
```

For sample courses and users, complete [Demo accounts](#demo-accounts) before starting the server. Otherwise, start the API now.

```powershell
php artisan serve --host=127.0.0.1 --port=8000
```

### 3. Start React

Open a second terminal at the repository root.

```powershell
Set-Location frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm ci
```

Check that `frontend/.env` points to the same port as Laravel.

```dotenv
VITE_API_URL=/api
API_URL=http://127.0.0.1:8000
```

```powershell
npm run dev -- --host localhost --port 5173 --strictPort
```

Open [the campus](http://localhost:5173/), [the catalog](http://localhost:5173/catalog), or [the sign-in page](http://localhost:5173/login).

## Demo accounts

Use an empty local database for demo data. The main seeder creates related academic terms, courses, sections, enrollments, assessments, and messages. Running it again on populated tables can cause duplicate records or constraint errors.

The demo accounts use the shared `DEMO_PASSWORD` constant in [DatabaseSeeder.php](backend/database/seeders/DatabaseSeeder.php). Use these fixtures only in an isolated local environment. Never seed a production database.

From `backend/`, run the following once.

```powershell
php artisan db:seed
```

| Portal | Seeded email |
| --- | --- |
| Student | `student@velmont.test` |
| Instructor | `instructor@velmont.test` |
| Computer Center | `admin@velmont.test` |

To try the fourth portal, sign in as the administrator. Open **Users**, choose an active instructor with a department, and enable **Department Head**. Sign out and use that instructor's credentials at `/login/department-head`. The permission extends the instructor account.

The optional [DashboardSeeder](backend/database/seeders/DashboardSeeder.php) expects four specific accounts to exist already. A fresh installation can use the main seeder alone.

## Architecture

```mermaid
flowchart LR
    UI["React 19 · Redux Toolkit · React Router"] -->|"Same-origin requests"| Proxy["Vite proxy in development"]
    Proxy -->|"/api and /sanctum"| API["Laravel 12 · Sanctum"]
    API --> DB[("MySQL / MariaDB")]
    API --> Storage["Local file storage"]
    API -.-> AI["Optional Gemini assistant"]
    API -.-> Pay["Optional Stripe test payments"]
```

React uses feature-specific Redux slices and a shared [HTTP client](frontend/src/services/api.js). Laravel authenticates requests with a session cookie and checks permissions on the server. The frontend requests a CSRF cookie before sending changes.

| Location | Start here when working on… |
| --- | --- |
| [Public pages](frontend/src/pages/public/) | Homepage, 3D campus, course catalog, and instructor profiles |
| [Features](frontend/src/features/) | Role dashboards, authentication, coursework, exams, and notifications |
| [Routes](frontend/src/routes/) | Public URLs, protected portals, and lazy-loaded screens |
| [Store](frontend/src/store/) | Redux configuration and API slice registration |
| [API routes](backend/routes/api.php) | Endpoints and middleware |
| [HTTP layer](backend/app/Http/) | Request handling, access checks, and responses |
| [Database](backend/database/) | Migrations, course content, and demo seeders |
| [Feature tests](backend/tests/Feature/) | Authorization, grading, payments, and learning workflows |

See the [frontend guide](docs/frontend.md) for folder conventions, API configuration, and instructions for adding a student screen.

### Optional integrations

The learning assistant runs in demo mode when `GEMINI_API_KEY` is empty. Set a server-side Google AI Studio key and configure `GEMINI_MODEL` to enable model-backed responses.

Payments default to `PAYMENTS=off`. Use `demo` for a local simulation or `stripe` with test credentials for checkout testing. Keep provider keys in `backend/.env`. Values prefixed with `VITE_` are visible to browsers.

### Exercise the integrations locally

- **Gemini** — Set `GEMINI_API_KEY` and `GEMINI_MODEL` in the backend environment. Try a fictional learning goal in **My courses**, ask a lesson question, then generate a quiz or request grading feedback as an instructor. Only send course material and submissions you have permission to share. Instructors review suggestions before publishing.
- **Stripe** — Set `PAYMENTS=stripe`, a test-only `STRIPE_SECRET` and `FRONTEND_URL=http://localhost:5173`. Use a premium section with a free seat and met prerequisites. Verify the student payment record after returning from Checkout. A pending session can be resumed until it expires. A refund should remove enrollment access.
- **Webhook** — Use a signing secret issued for the LMS endpoint `/api/payments/webhook` in `STRIPE_WEBHOOK_SECRET`. For local testing without forwarding, the student payment detail page queries Stripe on return. Background confirmations require webhook configuration.
- **Existing installation** — Back up the database and review `php artisan migrate:status`. For an already populated LMS database missing only the board table, run `php artisan migrate --path=database/migrations/2026_12_19_000001_create_section_posts_table.php`. Do not reseed existing accounts.

## Tests

Run these commands from the repository root. The Laravel suite uses an in-memory SQLite database as configured in [phpunit.xml](backend/phpunit.xml).

```powershell
Push-Location backend
php artisan test
Pop-Location

Push-Location frontend
npm run lint
npm run build
Pop-Location
```

With Laravel running, check the connection through Vite from the repository root.

```powershell
node ops/check-api.mjs
```

The check expects JSON from `/api/home` and `/api/catalog` with HTTP 200, plus an XSRF cookie from `/sanctum/csrf-cookie` with HTTP 204.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The catalog is empty | Confirm Laravel is using the intended database and that it contains published courses. |
| Vite reports a proxy error | Match `API_URL` to the running Laravel origin and restart Vite. Keep `VITE_API_URL=/api`. |
| Sign-in returns 419 or the session disappears | Use the same browser hostname throughout. Check the frontend host and port in `SANCTUM_STATEFUL_DOMAINS`, run `php artisan config:clear` in the backend, and clear stale site cookies. |
| PHP reports “could not find driver” | Run `php --ini` to locate the CLI configuration. Enable `pdo_mysql` for MySQL or `pdo_sqlite` for tests. |
| The Department Head portal denies access | Confirm the instructor is active, has a department, and holds the Department Head permission. |

## Deployment notes

Build the frontend with `npm run build` and serve `frontend/dist/` with a fallback to `index.html` for client-side routes. Forward `/api` and `/sanctum` to Laravel on the same origin. Point the PHP web server at `backend/public/` and keep the rest of the backend private.

Use HTTPS, set `APP_ENV=production`, disable debug mode, and enable secure session cookies. Configure the production domain and database separately. Keep local environment files, demo accounts, database dumps, and uploaded user files out of Git.

## Team

Omar · Mohammad · Hamzah · Rima · Leen
