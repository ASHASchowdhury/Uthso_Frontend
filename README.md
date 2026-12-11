# Utsho (উৎস) — frontend

React 18 + Vite app for doctors, nurses and front-desk staff. It talks to two services:

- the Spring Boot API in [Uthso_Backend](https://github.com/ASHASchowdhury/Uthso_Backend) (patients, doctors, visits, notes and prescriptions, tumour board), at `/api`
- the CUP tissue-of-origin model service (`Uthso_Backend/cup-service`, FastAPI), at `/cup`

## Run it

You need three terminals.

1. **Backend** with demo data (no PostgreSQL needed, uses in-memory H2):

   ```
   cd Uthso_Backend
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
   ```

   Without `dev` it uses PostgreSQL `digimed` on `localhost:5432` as before.
   The backend as pushed does not compile. Apply `docs/backend-fixes.patch` first
   (`git apply path/to/docs/backend-fixes.patch` inside Uthso_Backend). The patch also adds `cup-service/`.

2. **Origin model service** (see `cup-service/README.md`):

   ```
   cd Uthso_Backend/cup-service
   python -m venv .venv
   .venv/Scripts/python -m pip install -r requirements.txt
   .venv/Scripts/python -m uvicorn app.main:app --port 8000
   ```

3. **Frontend:**

   ```
   npm install
   npm run dev
   ```

   Open http://localhost:5173. Vite proxies `/api` to `http://localhost:8080` and `/cup` to `http://localhost:8000`.
   If either runs elsewhere, set `VITE_BACKEND_URL` or `VITE_CUP_URL` in `.env.local`.

Demo sign-ins (dev profile only): `nusrat@utsho.test` / `doctor123`, `admin@utsho.test` / `admin123`.
The login page has "Fill doctor / Fill admin" buttons in development builds.

## Screens

| Route | Screen |
| --- | --- |
| `/today` | Doctor home: greeting, live counts, today's clinic with a "now" line, things needing action |
| `/patients` | Search, tabs, sortable table (state kept in the URL) |
| `/patients/new` | Registration with Bangladesh phone/postcode rules and duplicate-mobile check |
| `/patients/:id` | Record: allergy strip, care pathway, Ask Utsho panel (`?ask=1`) |
| `/patients/:id/notes` | Visit summaries and prescriptions. The composer (`?write=new` or `?write=<visitId>`) has a 1+0+1 dose builder, allergy matching and follow-up chips. Notes print one at a time |
| `/patients/:id/origin` | CUP origin: Day-0 assessment, NGS update, plausible sites (90%), act now / wait for NGS / tumour board, Day 0 vs NGS comparison |
| `/patients/:id/visits`, `/details` | All visits (with "write note" per visit), identity and record status |
| `/schedule` | Week grid (Sun–Thu, plus weekend days that have visits), booking with free-slot picker, move/cancel/seen |
| `/board` | Tumour board agenda by meeting date: record a decision, or defer to next week. Past decisions |
| `/doctors`, `/doctors/new`, `/doctors/:id` | Directory, add doctor, profile with upcoming visits |
| `/ask`, `/ask/:patientId` | Ask Utsho, larger view |
| `/settings` | Profile and device notes |

## Structure

```
src/
  api/         client.js (axios + ApiError, one client per service), endpoints.js, hooks.js (TanStack Query)
  auth/        AuthProvider (session in sessionStorage, never patient data)
  components/  AppShell, ui (Button, Tag, Card, Field, Tabs, states), Overlays (SidePanel, ConfirmDialog),
               motion (Page, Stagger, AnimatedNumber, Pulse), PatientSearch, Logo
  features/    today, patients, register, record, notes, origin, board, schedule, doctors, ask, auth, misc
  hooks/       useUnsavedGuard
  lib/         format.js
```

Design tokens (paper, teal, ochre, moss, gold, brick, charcoal; IBM Plex Sans/Serif/Mono, Noto Sans Bengali)
live in `tailwind.config.js`. Fonts are self-hosted through `@fontsource`. All motion respects
`prefers-reduced-motion`.

## Origin model (CUP)

The service ships with a **demo model** built from synthetic cases, and every screen that uses it says so. Replace it with
the artifact exported from the `CUP_multimodal_pipeline` notebook. The format is in `cup-service/README.md`.
The result is decision support only. The 90% coverage is an average and may be lower at a new hospital.

## Ask Utsho

No language model is connected. Ask Utsho shows three "at a glance" lines and six one-tap questions. Each answer is one or
two sentences from the record (registration, visits, the latest note, the origin result, the tumour board), with a link
to where it came from (`src/features/ask/engine.js`).
