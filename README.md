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

1. Open [FastAPI docs](http://127.0.0.1:8000/docs) to check the API process. Open [nutrients](http://127.0.0.1:8000/api/v1/nutrients/) to check database connectivity. If the docs work but data requests fail with a DNS error, check the project URL and [Supabase project status](https://supabase.com/dashboard).
2. Open [the workshop](http://localhost:3000/workshop) and click Refresh to check the browser → API → database path. The workshop uses a shared demo table.
3. Open [scan instructions](http://localhost:3000/scan) to check camera access. [Dashboard preview](http://localhost:3000/dashboard?sample=1) uses sample data for the chart in development. Use a test account to verify personalized data.

Run automated checks from the repository root. The backend tests use mocks. The frontend build checks production compilation.

```bash
(cd backend && .venv/bin/python -m unittest discover -s tests -v)
(cd frontend && pnpm lint && pnpm exec tsc --noEmit && pnpm build)
```

### Database setup and release checks

Routine local startup needs no database migrations. Track schema changes in `supabase/migrations/`. The SQL in `db/schema/` is for reference. The first migration expects existing tables, and two migrations share version `20261001000000`. Reconcile the baseline and version history against an isolated database before provisioning a new environment.

Keep the API on loopback until routes accessing personal data enforce authentication and ownership. Test onboarding, scan logging, meal edits and deletion, dashboard totals and profile updates with separate test accounts before a public release.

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
