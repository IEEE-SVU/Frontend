# Frontend API Quick-Start Guide

This project talks directly to **Supabase** from the frontend using `@supabase/supabase-js`, `@supabase/ssr`, and **Row Level Security (RLS)**. There are no Next.js `/api/*` routes—just import the strongly-typed functions from `@/services`.

> Want to see which screens and buttons each user role should have? Read [ROLES_AND_PERMISSIONS.md](./ROLES_AND_PERMISSIONS.md).

---

## 1. Set Up `.env.local`

1. Copy `.env.example` to `.env.local` in the project root:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in the two public keys from **Supabase Dashboard → Project Settings → API** (or ask the backend lead):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://ahsuotyyaxdrrgxndjjl.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
   ```
3. Restart `npm run dev` so Next.js picks up the new environment variables.

> `.env.local` is git-ignored—never commit secrets or real tokens.

---

## 2. Import & Call Typed Service Functions

Every function in `services/` returns a consistent `{ data, error }` object (`ServiceResult<T>`). Always check `if (error)` before reading `data`.

### Example A — Fetch Public Data in a Client Component
```tsx
"use client";

import { useEffect, useState } from "react";
import { getPublishedEvents } from "@/services/events.service";
import type { EventRow } from "@/types/database.types";

export function UpcomingEventsList() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { data, error } = await getPublishedEvents({
        upcomingOnly: true,
        category: "workshop",
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setEvents(data);
    }

    load();
  }, []);

  if (errorMsg) return <p className="text-red-400">{errorMsg}</p>;

  return (
    <ul>
      {events.map((event) => (
        <li key={event.id}>{event.title}</li>
      ))}
    </ul>
  );
}
```

### Example B — Authenticated Action (Register for an Event)
```tsx
"use client";

import { useState } from "react";
import { registerForEvent } from "@/services/events.service";

export function RegisterButton({ eventId }: { eventId: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    setLoading(true);
    const { data, error } = await registerForEvent(eventId);
    setLoading(false);

    if (error) {
      // RLS / capacity errors (e.g., "Event is full" or not signed in) are normalized here
      setStatus(error.message);
      return;
    }

    setStatus(`Registered! Confirmation ID: ${data.id}`);
  }

  return (
    <div>
      <button onClick={handleRegister} disabled={loading}>
        {loading ? "Registering..." : "Register Now"}
      </button>
      {status && <p>{status}</p>}
    </div>
  );
}
```

### Example C — Call the Same Service Inside a Server Component
Pass a server-scoped Supabase client from `@/lib/supabase/server` as the optional last argument:

```tsx
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getActiveSponsors } from "@/services/sponsors.service";

export default async function SponsorsSection() {
  const supabase = await createServerSupabaseClient();
  const { data: sponsors, error } = await getActiveSponsors(undefined, supabase);

  if (error) return null;

  return (
    <div className="grid grid-cols-3 gap-4">
      {sponsors.map((s) => (
        <img key={s.id} src={s.logo_url} alt={s.name} />
      ))}
    </div>
  );
}
```

### Available Service Modules

| File | What It Covers |
| :--- | :--- |
| `services/auth.service.ts` | Sign up, sign in, sign out, email confirmation/resend (`/auth/confirm`), password reset, current session, `getMyAccessContext()` |
| `services/profiles.service.ts` | Own profile read/edit, staff directory view/edit, Super Admin `setUserRole()` |
| `services/events.service.ts` | Published & admin events, event registrations, check-in attendance, `event_admin_stats` |
| `services/committees.service.ts` | Public committees list (including open recruitment filter) & admin CRUD |
| `services/membership.service.ts` | Submit/track applications, HR interview review, member directory CRUD |
| `services/news.service.ts` | Public news feed & admin article publishing |
| `services/sponsors.service.ts` | Active sponsors & partners showcase + admin CRUD |
| `services/certificates.service.ts` | Own certificates list & staff certificate issuance |
| `services/announcements.service.ts` | Member-only internal announcements & selected recipients |
| `services/notifications.service.ts` | User notification bell/inbox, mark read/dismiss, staff `sendNotification()` RPC |
| `services/newsletter.service.ts` | Public newsletter subscription, email templates, read-only delivery logs |
| `services/dashboard.service.ts` | Staff KPI summary (`getDashboardStats()` RPC) |
| `services/storage.service.ts` | Avatar, CV, certificate PDF, and site media uploads + signed download links |

> Hover over any service function in your IDE to see its JSDoc `@access` requirement (`Public`, `Authenticated`, `Member`, `Staff`, `Admin`, or `Super Admin`).

---

## 3. Explore & Test Endpoints Live at `/api-docs`

1. Start the dev server:
   ```bash
   npm run dev
   ```
2. Open **[http://localhost:3000/api-docs](http://localhost:3000/api-docs)** in your browser.
   - The page reads `public/openapi.json` and automatically targets your `NEXT_PUBLIC_SUPABASE_URL`.
   - It is **disabled in production** (`NODE_ENV === "production"` returns `404`).
3. **Testing Public Endpoints**:
   - Your `NEXT_PUBLIC_SUPABASE_ANON_KEY` is pre-filled into the `apikey` header automatically (or click **Pre-fill Anon Key** / **Authorize**).
   - Expand any public `GET` endpoint (e.g., `GET /rest/v1/events` or `GET /rest/v1/committees`), click **Try it out → Execute**.
4. **Testing Protected (Authenticated / Staff / Admin) Endpoints**:
   - Sign in through the app (e.g., `/login`) in the same browser.
   - Return to `/api-docs` and click **Load Active Session JWT** (or paste your JWT into **Authorize → BearerAuth**).
   - Test endpoints such as `GET /rest/v1/profiles`, `POST /rest/v1/event_registrations`, or `POST /rest/v1/rpc/get_dashboard_stats`.

