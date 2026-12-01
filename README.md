# Career Match

> Teammate guide (setup, architecture, configuration, troubleshooting): [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md). Config template: [.env.example](.env.example) (copy to `.env.local`).

A local job-search and resume-matching workspace for India. It supports role preferences, PDF/DOCX text extraction, Google Jobs discovery through SerpAPI, transparent keyword-overlap estimates, source caveats, and a session-only shortlist tracker.

## Requirements

- Node.js 20.9 or newer
- npm
- A SerpAPI API key to run live job discovery (the search endpoint does not fabricate demo listings)

## Run locally (Windows)

1. Open this workspace folder in VS Code.
2. In the integrated terminal, install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and add your key: `SERPAPI_API_KEY=your_key_here`.
4. Start the local server with `npm run dev`.
5. Open `http://localhost:3000` in a browser.

Without a key, the app launches normally but explains that live search is not configured. No fake sample vacancies are shown. Keep `.env.local` private; it is excluded from Git.

The Career Agent is optional. Add `OPENAI_API_KEY` to `.env.local` to let it analyze your resume, current results, and saved roles using the OpenAI Responses API. `OPENAI_MODEL` is optional and defaults to `gpt-6-astra`. The agent uses bounded application tools to inspect current matches and resume evidence; it cannot apply to jobs or modify your tracker. Your resume text and current results are sent to OpenAI only when you submit a request to the agent.

## How search works and accuracy limits

The backend calls SerpAPI's Google Jobs search endpoint with India location and target terms. This is one discovery source, not a comprehensive search across employer career pages, ATS systems, or every job portal. Search results are treated as **unverified**: status, direct URL, posting date, eligibility, and employer details must be checked on an official employer page before applying. A returned URL is a source link, not proof of an active opening.

The 0–100 match estimate uses simple resume/job-description keyword overlap and role-title text, with heuristic weighting. It is not AI evaluation, an ATS score, or a hiring probability. It cannot reliably judge experience depth, mandatory qualifications, work authorization, or nuance. Always assess each mandatory requirement yourself. Work-mode, salary, notice period, and posting-age form preferences are collected for context; the current Google Jobs request cannot guarantee precise filtering for all of them.

## Resume privacy

PDF/DOCX files (up to 5 MB) are sent to this local Next.js server for text extraction using `pdf-parse`/`mammoth`. The uploaded file is not saved. Extracted text remains in browser state and is sent to SerpAPI-backed search only when you choose to search; resume text is used by the local server to compute overlap estimates and is not included in the provider query. If you submit a request to the Career Agent, resume text, current results, and saved roles are sent to OpenAI for analysis. Avoid uploading sensitive information you do not want processed by these services. The shortlist exists in browser memory only and is not persistent. No applications are submitted and no resume is sent to employers.

Resume upload makes a best-effort local pass over the summary and latest listed experience to fill blank role, designation, experience, and skills fields, and displays resume improvement ideas. Current market skill signals are added only after a user-initiated search, based on returned listings; they are a limited sample, not a complete market measure. Review inferred values before searching, and add skills to the resume only when you can support them.

## Build checks

- `npm run lint`
- `npm run build`
