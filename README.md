# Welcome to Vitamind! 🧠
> *An application that connects a person's vitamin intake to their personal cognitive health*

 
## Table of Contents
- [Project Overview](#project-overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Installation](#installation)
- [Feedback and Contributing](#feedback-and-contributing)
- [Authors](#authors)

## Project Overview

At CareTech, our main mission is to build projects to promote early-disease detection. 

**Vitamind** helps users track daily and weekly vitamin intake. Cognitive health analysis and personalized food recommendations are project goals.

## Features

- Track daily vitamin intake
- Set personalized nutrient goals during onboarding
- Food logging and categorization
- Goal-based progress tracking

## Tech Stack

- **Frontend:** React.js, Next.js, Tailwind CSS
- **Backend:** FastAPI, Supabase
- **Database:** PostgreSQL
- **Machine Learning Libraries and Tools:** TensorFlow, YOLO, Roboflow
- **Dataset**: UEC256 + Original Roboflow Dataset (yusuf.abraham@ui.ac.id)

## Installation

### Start an existing checkout on macOS or Linux

Start both terminals in the repository root. The app and API run locally. The configured Supabase project provides authentication, database and storage. Food recognition calls Roboflow. Changes you make in the app can affect shared data.

**Terminal 1 — FastAPI**

```bash
cd backend
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app
```

**Terminal 2 — Next.js**

```bash
cd frontend
pnpm dev --hostname 127.0.0.1
```

Open [VitaMind](http://localhost:3000) or [sign in](http://localhost:3000/login). Keep both terminals running. Press Ctrl+C in each to stop. Restart both after changing environment files.

### First-time setup

Use Python 3.12, Node.js 20.9+ and pnpm 10.18.3. The frontend enforces pnpm. Skip the clone if you already have a checkout.

```bash
git clone https://github.com/CareTech-at-UCI/vitamin-tracking.git vitamind
cd vitamind
python3.12 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
(cd frontend && pnpm install --frozen-lockfile)
cp -n backend/.env.example backend/.env
cp -n frontend/.env.local.example frontend/.env.local
```

On Windows, use `py -3.12 -m venv backend/.venv`, substitute `.venv\Scripts\python.exe` for `.venv/bin/python`, and copy the example files manually if missing.

- Fill in both environment files for the same existing Supabase project. Use the publishable key in the frontend. Keep the service role key and Roboflow API key in `backend/.env` only.
- Keep `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000` and allow `http://localhost:3000` in `CORS_ORIGINS`. For Google sign-in, allow the local `/auth/callback` redirect in Supabase.
- Start the two servers above. Next.js fetches Google Fonts during compilation.

### Quick checks

1. Open [health](http://127.0.0.1:8000/health) to check that the API process is ready. [FastAPI docs](http://127.0.0.1:8000/docs) lists the endpoints. A direct visit to [nutrients](http://127.0.0.1:8000/api/v1/nutrients/) should return 401 without a bearer token.
2. [Sign in](http://localhost:3000/login) using a test account. Check that the dashboard, profile and recent foods load, then sign out from Profile. Visiting the dashboard while signed out should return you to login. If live requests fail, check the configured project URL and [Supabase status](https://supabase.com/dashboard).
3. While signed in, open [scan instructions](http://localhost:3000/scan) to check camera access. [Dashboard preview](http://localhost:3000/dashboard?sample=1) uses sample data for the chart in development.
4. For local teaching sessions only, set `ENABLE_WORKSHOP=true` in `backend/.env`, restart FastAPI and open [the workshop](http://localhost:3000/workshop) in development. All signed-in participants share the same demo data. Keep this flag off in deployed environments.

Run automated checks from the repository root. The backend tests use mocks. The frontend build checks production compilation.

```bash
(cd backend && .venv/bin/python -m unittest discover -s tests -v)
(cd frontend && pnpm lint && pnpm exec tsc --noEmit && pnpm build)
```

### Database setup and release checks

Routine local startup needs no database migrations. Track schema changes in `supabase/migrations/`. The SQL in `db/schema/` is for reference. The first migration expects existing tables, and two migrations share version `20261001000000`. Reconcile the baseline and version history against an isolated database before provisioning a new environment.

### Security and rollout

- All `/api/v1` requests require a Supabase bearer token. The API verifies the session and checks ownership before using the service role. The user directory, direct user creation and writes to shared catalogs require a server-managed boolean `app_metadata.vitamind_admin` flag. Regular registration goes through Supabase Auth.
- Apply [the serving migration](supabase/migrations/20261230000100_rescale_meal_nutrients.sql) to the configured database before testing serving edits. The trigger updates nutrient totals when a portion changes. It leaves historical meals untouched until edited. Run `psql -v ON_ERROR_STOP=1 -f supabase/tests/meal_servings.sql` in an empty disposable PostgreSQL database to check the trigger.
- [The access migration](supabase/migrations/20261230000000_restrict_direct_data_access.sql) targets the existing PostgreSQL 15+ schema. It revokes browser access to app tables and nutrition views. Auth and private Storage access remain separate. Check for other direct clients before rollout. Run [the SQL checks](supabase/tests/data_access.sql) with `psql -v ON_ERROR_STOP=1` against an isolated migrated database.
- The API limits each IP to 180 requests per minute and each account to 12 combined scan requests per minute per worker. Uploads must be still JPEG, PNG or WebP images up to 10 MiB and 16 megapixels. Configure shared limits, trusted proxy addresses and HTTPS at the hosting layer before scaling.
- Before release, test with two separate accounts in staging. Verify onboarding, meal scans and private images, meal edits and deletion, dashboard totals, profile updates and sign-out. Confirm that each account only sees and changes its own data.

## Feedback and Contributing
At CareTech, we highly value giving and receiving constructive feedback because we know each individual's thoughts and experiences make our app better adjusted for users. 

- *If you would like to make suggestions or fixes*, feel free to make a **Pull Request** that we will review! 
- *If you would like to submit anonymous feedback*, feel free to submit your feedback through this Google Form:
  - You are also free to put your email so we can contact you: [Vitamind Feedback Form](https://docs.google.com/forms/d/1ocuDQNGvFFIDK3r0vi7DDFfK1QjMUPOIPf6J6HyYsow/edit)
 

### Authors
Made by CareTech members for the community.

- Tech Committee
- UI/UX Committee
- Projects Committee
