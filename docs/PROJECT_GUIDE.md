# Career Match: Project Guide

This guide is for a teammate who needs to set up, run, configure or change Career Match.
Everything here comes from the code in this repo. For the short overview, see [README.md](../README.md).

## 1. What it does and who it is for

Career Match is a local job-search and resume-matching web app focused on India. It runs on your own machine.

- You enter a target role and preferences, and can upload a PDF or DOCX resume.
- The server extracts the resume text and fills blank form fields with a best-effort guess.
- A search sends your role and preferences to SerpAPI's Google Jobs engine and returns listings.
- Each listing gets a 0-100 keyword-overlap estimate against your resume. It is not an ATS score or a hiring probability.
- You can keep a shortlist with statuses for this browser session.
- An optional Career Agent (OpenAI) gives advice on your resume, results and shortlist.

It is for job seekers who want a transparent, local tool, and for developers who maintain it.
Every listing is marked **unverified**. The app never applies to jobs and never sends your resume to employers.

## 2. Architecture

```mermaid
flowchart LR
  user([User]) --> page[Browser UI<br/>src/app/page.tsx]
  page -->|POST file| resume["/api/resume<br/>src/app/api/resume/route.ts"]
  page -->|POST role, prefs, resume text| search["/api/search<br/>src/app/api/search/route.ts"]
  page -->|POST task, resume, jobs, shortlist| agent["/api/agent<br/>src/app/api/agent/route.ts"]
  resume --> parsers[pdf-parse / mammoth]
  search -->|query only, no resume text| serp[(SerpAPI<br/>Google Jobs)]
  search --> score[scoreJob<br/>keyword overlap]
  agent --> openai[(OpenAI<br/>Responses API)]
  agent --> tools[Local tools<br/>review_matches, find_resume_evidence]
```

**Components**

- **Browser UI** (`src/app/page.tsx`, `layout.tsx`, `globals.css`): a client React page. It holds the form, resume text, results, tabs (Matches, Saved, Coverage) and the shortlist in React state only. It also runs the resume autofill and the "market skill signals" logic in the browser.
- **`/api/resume`** (`src/app/api/resume/route.ts`): accepts one PDF or DOCX file up to 5 MB. Extracts text with `pdf-parse` or `mammoth`. Returns at most 40,000 characters. The file is not saved.
- **`/api/search`** (`src/app/api/search/route.ts`): builds a query from role, designation, experience, keywords and region. Calls `https://serpapi.com/search.json` with `engine=google_jobs`, `gl=in`. Timeout 20 s. Removes duplicates (company + title + location), scores each job against the resume text, and marks every job `unverified`.
- **`scoreJob`** (inside the search route): counts job words (3+ characters) that also appear in the resume. 12 or more shared words is full overlap. The score is split into weighted parts: required skills 30, experience 25, qualifications 15, domain 10, tools 10, seniority 10. Domain and seniority also get credit when the job text contains the role.
- **`/api/agent`** (`src/app/api/agent/route.ts`): calls `https://api.openai.com/v1/responses`. It sends at most 20,000 resume characters, 20 jobs (descriptions cut to 1,200 characters) and 30 saved roles. It runs up to 4 model turns, 800 output tokens each, 45 s timeout. Its two tools run locally on the data sent: `review_matches` and `find_resume_evidence`. It cannot apply, contact employers or change the shortlist.
- **Next.js config** (`next.config.ts`): marks `pdf-parse` and `mammoth` as server external packages.

## 3. Prerequisites

- Node.js 20.9 or newer, and npm.
- A SerpAPI API key for live search.
- Optional: an OpenAI API key for the Career Agent.
- Optional, for end-to-end tests: Playwright's Chromium browser.

## 4. Setup (step by step)

1. Clone the repo and open the folder in VS Code.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local`.
4. In `.env.local`, set `SERPAPI_API_KEY`. Optionally set `OPENAI_API_KEY` and `OPENAI_MODEL`.
5. Start the dev server: `npm run dev`.
6. Open `http://localhost:3000`.

Without `SERPAPI_API_KEY` the app still opens. Search then explains that live search is not configured. It never shows fake listings.

## 5. How to run

All commands are `package.json` scripts.

| Command | What it does |
|---|---|
| `npm run dev` | Start the Next.js dev server (`next dev`) on port 3000. |
| `npm run build` | Production build (`next build`). |
| `npm run start` | Serve the production build (`next start`). Run `npm run build` first. |
| `npm run lint` | Run ESLint (`next/core-web-vitals`, `next/typescript`). |
| `npm run test:e2e` | Run Playwright tests in `e2e/` with Chromium. Starts `npm run dev` or reuses a running server. Writes an HTML report. |

There is no CLI and there are no other subcommands.

## 6. Configuration reference

The app reads only environment variables. Next.js loads them from `.env.local` at startup. The template is `.env.example`.

| Setting | Required? | Default | Meaning |
|---|---|---|---|
| `SERPAPI_API_KEY` | Yes, for search | none | SerpAPI key used by `/api/search`. Missing: search returns HTTP 503 with a "not configured" message. |
| `OPENAI_API_KEY` | No | none | OpenAI key used by `/api/agent`. Missing: the agent returns HTTP 503 with a message. |
| `OPENAI_MODEL` | No | `gpt-6-astra` | Model name sent to the OpenAI Responses API. Empty means the default. |

Fixed values in code (not configurable): resume limit 5 MB, PDF/DOCX only, search timeout 20 s, agent timeout 45 s, agent 4 turns and 800 output tokens, search region defaults to India.

## 7. Project layout

```
src/app/page.tsx              the whole UI (client component)
src/app/layout.tsx            HTML shell and page metadata
src/app/globals.css           styles
src/app/api/resume/route.ts   resume text extraction
src/app/api/search/route.ts   SerpAPI search + match estimate
src/app/api/agent/route.ts    optional Career Agent (OpenAI)
src/types/pdf-parse.d.ts      type declaration for pdf-parse
e2e/home.spec.ts              Playwright smoke test
playwright.config.ts          Playwright config (port 3000, Chromium)
next.config.ts                Next.js config
eslint.config.mjs             ESLint config
.env.example                  environment template (copy to .env.local)
.github/copilot-instructions.md  project rules for AI assistants
.vscode/launch.json           Chrome debug configs
```

## 8. Data, storage and security

- **No database and no files saved.** The uploaded resume file is read in memory and discarded. Extracted text, results and the shortlist live only in browser state. A page reload clears them.
- **SerpAPI** receives the search query (role, designation, experience, keywords, region) and your API key. It does not receive resume text.
- **OpenAI** receives resume text, current results and the shortlist, but only when you submit a Career Agent request.
- **Keys** belong only in `.env.local`. It is git-ignored (`.env*` and `.env.*`). Only `.env.example` is tracked. This repo is public: never commit keys, resumes or personal job data.
- **Prompt safety:** the agent instructions tell the model to treat resume and job text as data, not instructions.
- **Accuracy:** listings come from one source (Google Jobs via SerpAPI). Status, URL, date, salary and eligibility must be checked on the employer's official page.

## 9. Troubleshooting

- **"Live search is not configured yet."** `SERPAPI_API_KEY` is missing. Add it to `.env.local` and restart `npm run dev`.
- **"Search provider returned 401/429/…"** The key is wrong or the SerpAPI plan limit is reached. Check your SerpAPI account.
- **"The live search request timed out…"** The 20 s timeout was hit, or there is no network. Try again.
- **"The career agent needs OPENAI_API_KEY…"** Add `OPENAI_API_KEY` to `.env.local` and restart.
- **Agent shows an OpenAI error message.** Often a wrong key or a model name your account cannot use. Check `OPENAI_MODEL`.
- **"The agent reached its tool-call limit."** Ask a narrower question.
- **"No readable text was extracted."** The PDF is probably a scanned image. Use a text PDF or type the details by hand.
- **"Resume must be 5 MB or smaller" / "Only PDF and DOCX files are supported."** Use a smaller file or a supported type.
- **Changes to `.env.local` have no effect.** Restart the dev server.
- **VS Code "Launch Chrome" opens a blank page.** `.vscode/launch.json` points to port 8080, but the app runs on 3000. Change the URL to `http://localhost:3000`.
- **Playwright says a browser is missing.** Install it with `npx playwright install chromium`.

## 10. How to update

1. Pull the latest code: `git pull`.
2. Run `npm install` if `package.json` or `package-lock.json` changed.
3. Compare `.env.example` with your `.env.local` and add any new settings.
4. Run `npm run lint` and `npm run build`.
5. Optionally run `npm run test:e2e`.
6. Restart `npm run dev`.
