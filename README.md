# Recap

Turn messy post-interview notes into structured topics, confidence scores, and a focused prep plan for next time.

Built for a hackathon MVP, then extended with edit/correct flows, prep filters, voice input, and PDF export.

## Stack

- **Next.js 14** (App Router) + TypeScript
- **Supabase** (Postgres, magic-link auth, RLS)
- **Google Gemini** (topic extraction + prep pattern analysis)
- **Tailwind CSS** + **shadcn/ui**
- **recharts** (confidence trends)
- **jsPDF** (client-side prep PDF export)
- **Web Speech API** (optional voice notes — Chrome/Edge)

## Features

- Magic-link login and protected routes
- Log an interview (company, role, date, raw notes)
- AI extraction of topics, summaries, and confidence (1–5)
- Edit or delete extracted topics on the interview detail page
- Company autocomplete from your own past interviews
- Voice dictation into raw notes (Chrome/Edge)
- Prep page with:
  - Overall confidence trend chart
  - Per-topic confidence trend (recurring topics)
  - Role/company-scoped pattern analysis
  - Downloadable PDF of gaps, study priorities, and strengths
- Safe extract retries (replaces topics for an interview; won’t duplicate rows or create a second interview on retry)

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
- `GEMINI_API_KEY` (topic extraction and prep insights)

3. In the Supabase dashboard:

- Enable **Email** auth with magic links
- Set the Site URL to `http://localhost:3000`
- Add redirect URL: `http://localhost:3000/auth/callback`
- Run `supabase/schema.sql` in the SQL editor

4. Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## App map

| Route | What it does |
|-------|----------------|
| `/login` | Magic-link sign-in |
| `/dashboard` | Interview list |
| `/interviews/new` | Log notes (optional voice + company suggestions) |
| `/interviews/[id]` | Notes + editable extracted topics |
| `/interviews/[id]/edit` | Update interview details |
| `/prep` | Trends, scoped AI prep, PDF download |

## Notes

- Voice input uses the browser Web Speech API — best in **Chrome** or **Edge**; Safari support is limited.
- Gemini may return temporary “high demand” errors; the UI shows a friendly retry message.
