# Utsho (উৎস) — frontend

React 18 + Vite app for doctors, nurses and front-desk staff. It talks only to the
Spring Boot API in [Uthso_Backend](https://github.com/ASHASchowdhury/Uthso_Backend).

## Run it

1. Start the backend with demo data (no PostgreSQL needed, uses in-memory H2):

   ```
   cd Uthso_Backend
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
   ```

   Without `dev` it uses PostgreSQL `digimed` on `localhost:5432` as before.
   The backend as pushed does not compile; apply `docs/backend-fixes.patch` first
   (`git apply path/to/docs/backend-fixes.patch` inside Uthso_Backend).

2. Start the frontend:

   ```
   npm install
   npm run dev
   ```

   Open http://localhost:5173. Vite proxies `/api` to `http://localhost:8080`.
   If the backend runs elsewhere, create `.env.local` with
   `VITE_BACKEND_URL=http://localhost:8081`.

Demo sign-ins (dev profile only): `nusrat@utsho.test` / `doctor123`, `admin@utsho.test` / `admin123`.
The login page has "Fill doctor / Fill admin" buttons in development builds.

## Screens

| Route | Screen |
| --- | --- |
| `/today` | Doctor home: greeting, live counts, today's clinic with a "now" line, things needing action |
| `/patients` | Search, tabs, sortable table (state kept in the URL) |
| `/patients/new` | Registration with Bangladesh phone/postcode rules and duplicate-mobile check |
| `/patients/:id[/visits\|/details]` | Record: allergy safety strip, care pathway, visits, Ask Utsho panel (`?ask=1`) |
| `/schedule` | Week grid (Sun–Thu, plus weekend days that have visits), booking with free-slot picker, move/cancel/seen |
| `/doctors`, `/doctors/new`, `/doctors/:id` | Directory, add doctor, profile with upcoming visits |
| `/ask`, `/ask/:patientId` | Ask Utsho full screen |
| `/settings` | Profile and device notes |

## Structure

```
src/
  api/         client.js (axios + ApiError), endpoints.js, hooks.js (TanStack Query)
  auth/        AuthProvider (session in sessionStorage, never patient data)
  components/  AppShell, ui (Button, Tag, Card, Field, Tabs, states), Overlays (SidePanel, ConfirmDialog),
               motion (Page, Stagger, AnimatedNumber, Pulse), PatientSearch, Logo
  features/    today, patients, register, record, schedule, doctors, ask, auth, misc
  hooks/       useUnsavedGuard
  lib/         format.js
```

Design tokens (paper, teal, ochre, moss, gold, brick, charcoal; IBM Plex Sans/Serif/Mono, Noto Sans Bengali)
live in `tailwind.config.js`. Fonts are self-hosted through `@fontsource`. All motion respects
`prefers-reduced-motion`.

## Ask Utsho

The backend has no AI endpoint yet, so Ask Utsho answers only from fields in the record and cites
each one (`src/features/ask/engine.js`). The panel says so on screen. Replace `answer()` with a call to the
real assistant endpoint when it exists.
