# Recap

AI-powered interview retrospective tool for a 2-day hackathon.

## Stack

- Next.js 14 (App Router) + TypeScript
- Supabase (Postgres + magic link auth)
- Google Gemini API
- Tailwind CSS + shadcn/ui
- recharts

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy env vars:

```bash
cp .env.example .env.local
```

Fill in:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `GEMINI_API_KEY` (needed for topic extraction and prep insights)

3. In the Supabase dashboard:

- Enable **Email** auth with magic links
- Set the Site URL to `http://localhost:3000`
- Add redirect URL: `http://localhost:3000/auth/callback`
- Run `supabase/schema.sql` in the SQL editor

4. Start the app:

```bash
npm run dev
```

## Current milestone

Auth is wired end to end:

- `/login` — magic link sign-in
- `/auth/callback` — session exchange
- `/dashboard` — protected route + logout
- middleware redirects unauthenticated users away from protected pages
# recap-ai
