# IEEE SVU Student Branch — Web Platform

The official web platform for the **IEEE South Valley University Student Branch (IEEE SVU SB)**—empowering future engineers through workshops, hackathons, competitions, committee recruitment, and a connected technical community.

---

## Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org) (App Router + Turbopack) & React 19
- **Language:** TypeScript 5 (`strict` mode)
- **Styling & UI:** Tailwind CSS v4, Radix UI / shadcn, Motion, Lucide React
- **Backend & Data:** [Supabase](https://supabase.com) (`@supabase/supabase-js`, `@supabase/ssr`) — Postgres with Row Level Security (RLS), Auth, RPC Functions, and Storage
- **Local API Explorer:** OpenAPI 3.0.3 (`public/openapi.json`) + `swagger-ui-react` (dev-only `/api-docs`)

---

## Architecture Highlights

- **Direct Frontend ↔ Supabase (No `/api/*` Routes):** All data reads, mutations, authentication, and file uploads go directly to Supabase via typed service functions in `services/`, protected at the database level by **Row Level Security (RLS)** and **column-level grants**.
- **Typed Service Layer:** Frontend components import clean async functions from `@/services` (returning standardized `{ data, error }` results) instead of writing raw database queries.
- **Full Type Safety:** `types/database.types.ts` mirrors every public table, view, enum, and RPC function in Supabase.

---

## Getting Started

Frontend contributors **do not** need access to the Supabase Dashboard or a Postgres `DATABASE_URL`. Only the two public Supabase keys are required.

### 1. Clone & Install
```bash
git clone https://github.com/IEEE-SVU/Frontend.git
cd Frontend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and paste the two public values shared by the team lead:
```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
```

> Never commit `.env` or `.env.local`, and never place secrets (such as `DATABASE_URL` or a service-role key) in any `NEXT_PUBLIC_*` variable.

### 3. Run Locally
```bash
npm run dev
```

- **App:** [http://localhost:3000](http://localhost:3000)
- **Interactive API Explorer (Dev Only):** [http://localhost:3000/api-docs](http://localhost:3000/api-docs)

---

## Project Structure

```text
.
├── app/
│   ├── (public)/          # Public pages: Home, About, Events, Join, Sponsors, Contact, Legal
│   ├── (auth)/            # Auth flows: Login, Create Account, Reset Password
│   ├── (protected)/       # Authenticated portals: Profile, Admin Dashboard
│   ├── api-docs/          # Dev-only Swagger UI (returns 404 in production)
│   ├── globals.css
│   └── layout.tsx
├── components/            # Feature & reusable UI components (auth, about, events, landing, layout, ui, api-docs)
├── data/                  # Static/fallback content data
├── docs/                  # Engineering conventions, design system, and testing docs
├── lib/
│   ├── supabase/          # Browser client, App Router server client, session middleware, ServiceResult helpers
│   └── utils.ts
├── public/
│   └── openapi.json       # OpenAPI 3.0.3 spec for all Supabase REST & RPC endpoints
├── services/              # Strongly-typed domain service modules (auth, events, membership, profiles, storage, etc.)
├── types/
│   └── database.types.ts  # Generated Supabase database types & domain aliases
├── FRONTEND_API_GUIDE.md  # Quick-start guide for calling services & testing in /api-docs
├── ROLES_AND_PERMISSIONS.md # Plain-language UX roles & capabilities matrix
└── .env.example
```

---

## Interactive API Docs (`/api-docs`)

While running `npm run dev`, open **[http://localhost:3000/api-docs](http://localhost:3000/api-docs)** to inspect every Supabase table, view, and RPC payload and test live requests:

- **Public endpoints:** Your `NEXT_PUBLIC_SUPABASE_ANON_KEY` is pre-filled into the `apikey` header automatically.
- **Protected endpoints:** Sign in through the app (`/login`), return to `/api-docs`, and click **Load Active Session JWT** to populate `BearerAuth`.
- **Production safety:** `/api-docs` is guarded by `process.env.NODE_ENV === "production"` and returns HTTP `404` in production builds.

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Serve the production build locally |
| `npm run lint` | Run ESLint across the repository |
| `npx tsc --noEmit` | Run strict TypeScript type-checking |

---

## Team Documentation

- **[FRONTEND_API_GUIDE.md](./FRONTEND_API_GUIDE.md)** — How to configure `.env.local`, call `services/*` in Client & Server Components, and test endpoints at `/api-docs`.
- **[ROLES_AND_PERMISSIONS.md](./ROLES_AND_PERMISSIONS.md)** — All 6 user access levels (`Visitor`, `user`, `member`, `hr`, `admin`, `super_admin`), feature capability matrix, UX guardrails, and file upload limits.
- **[docs/readme.md](./docs/readme.md)** — Naming rules, JSDoc guidelines, Conventional Commits, and branch/PR format.
- **[docs/design_system.md](./docs/design_system.md)** — Colors, typography, and design tokens.
- **[docs/Testing.md](./docs/Testing.md)** — Testing guidelines.

---

## Contributing

1. Create a feature branch from `main` following `<type>/<issue-number>/<short-description>` (e.g., `feat/25/connect-events-page`).
2. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat(front): ...`, `fix: ...`, `docs: ...`).
3. Before opening a Pull Request, verify all checks pass:
   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

---

## Deployment

Deploy directly on [Vercel](https://vercel.com):
1. Connect the `IEEE-SVU/Frontend` repository.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under **Project Settings → Environment Variables**.
3. Ensure your production domain is added under **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**.
