"use client";

import { ChangeEvent, FormEvent, useMemo, useRef, useState } from "react";

type Job = { id: string; title: string; company: string; location: string; mode: string; posted: string; salary: string; description: string; source: string; url: string; score: number; dimensions: { requiredSkills: number; experience: number; qualifications: number; domain: number; tools: number; seniority: number }; matchedTerms: string[]; status: "unverified"; verificationNote: string; eligibility: string };
type SearchResult = { jobs: Job[]; searchedAt: string; query: string; coverage: string };
type TrackerItem = { id: string; title: string; company: string; location: string; score: number; url: string; status: string };

const initialForm = { role: "", designation: "", region: "Pan India", totalExperience: "", relevantExperience: "", desiredExperience: "", workMode: "Any", keywords: "", minSalary: "", noticePeriod: "" };
const statusLabels = ["Not Applied", "Shortlisted", "Awaiting Approval", "Applied", "Assessment", "Interview", "Rejected", "Offer"];
const skillSignals = ["business analysis", "sql", "python", "excel", "power bi", "tableau", "jira", "agile", "stakeholder management", "stakeholder", "automation", "selenium", "java", "react", "aws", "azure", "project management", "data analysis", "testing", "communication", "javascript", "typescript", "node.js", "machine learning", "account management", "salesforce", "financial analysis", "accounting", "marketing", "product management", "html", "css", "oracle", "sales", "crm", "risk management", "pandas", "statistics"];

function extractResumeAutofill(text: string) {
  const lines = text.replace(/\r/g, "\n").split("\n").map((line) => line.replace(/[\t•▪●]+/g, " ").trim()).filter(Boolean);
  const experienceHeading = /^(professional experience|work experience|employment history|experience)\s*:?$/i;
  const sectionEnd = /^(education|academic background|skills|technical skills|certifications|projects|awards|interests|languages|references)\s*:?$/i;
  const start = lines.findIndex((line) => experienceHeading.test(line));
  const remaining = start < 0 ? [] : lines.slice(start + 1);
  const end = remaining.findIndex((line) => sectionEnd.test(line));
  const experienceLines = end < 0 ? remaining : remaining.slice(0, end);
  const rolePattern = /\b(analyst|engineer|developer|consultant|manager|lead|designer|architect|specialist|administrator|scientist|researcher|executive|coordinator|associate|director|officer|recruiter|accountant|teacher|nurse|therapist|technician|product owner|scrum master|intern)\b/i;
  let latestRole = "";
  for (const line of experienceLines.slice(0, 14)) {
    if (!rolePattern.test(line) || line.length > 160) continue;
    const roleLine = line.replace(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?\s+)?20\d{2}\b.*$/i, "").trim();
    const pieces = roleLine.split(/\s+[|•]\s+|\s+at\s+/i).map((part) => part.trim());
    latestRole = (pieces.find((part) => rolePattern.test(part)) ?? line).trim();
    if (latestRole) break;
  }

  const summaryHeading = lines.findIndex((line) => /^(professional summary|summary|profile|about me|career summary)\s*:?$/i.test(line));
  const summary = summaryHeading >= 0
    ? lines.slice(summaryHeading + 1, summaryHeading + 8).join(" ")
    : lines.slice(0, Math.min(start < 0 ? 8 : start, 8)).join(" ");
  const explicitYears = summary.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:relevant\s+)?experience\b/i);
  const dateLine = experienceLines.slice(0, 10).find((line) => /\b20\d{2}\b.*\b(present|current|20\d{2})\b/i.test(line));
  let relevantExperience = "";
  if (dateLine) {
    const dates = dateLine.match(/\b20\d{2}\b/g) ?? [];
    const startYear = Number(dates[0]);
    const endYear = /present|current/i.test(dateLine) ? new Date().getFullYear() : Number(dates[1]);
    const years = endYear - startYear;
    if (startYear && years > 0) relevantExperience = `${years} ${years === 1 ? "year" : "years"}`;
  }
  const searchable = `${summary} ${experienceLines.join(" ")}`.toLowerCase();
  const keywords = skillSignals.filter((skill) => searchable.includes(skill));
  const roleLower = latestRole.toLowerCase();
  const designation = roleLower.includes("senior analyst") ? "Senior Analyst"
    : roleLower.includes("lead") ? "Lead"
      : roleLower.includes("manager") ? "Manager"
        : roleLower.includes("consultant") ? "Consultant"
          : roleLower.includes("associate") ? "Associate"
            : roleLower.includes("executive") ? "Executive"
              : roleLower.includes("analyst") ? "Analyst" : "";
  return { role: latestRole, designation, totalExperience: explicitYears ? `${explicitYears[1]} years` : "", relevantExperience, keywords: keywords.join(", ") };
}

export default function Home() {
  const [form, setForm] = useState(initialForm);
  const [resumeText, setResumeText] = useState("");
  const [resumeName, setResumeName] = useState("");
  const [resumeMessage, setResumeMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [activeTab, setActiveTab] = useState("Matches");
  const [tracker, setTracker] = useState<TrackerItem[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [agentTask, setAgentTask] = useState("");
  const [agentAnswer, setAgentAnswer] = useState("");
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentError, setAgentError] = useState("");
  const autoFilledFields = useRef<Partial<Pick<typeof initialForm, "role" | "designation" | "totalExperience" | "relevantExperience" | "keywords">>>({});

  const profile = useMemo(() => {
    return skillSignals.filter((skill) => resumeText.toLowerCase().includes(skill));
  }, [resumeText]);

  const resumeAdvice = useMemo(() => {
    if (!resumeText) return null;
    const latestRole = extractResumeAutofill(resumeText).role;
    const experienceStart = resumeText.search(/(?:professional\s+experience|work\s+experience|employment\s+history|experience)\s*:?/i);
    const experienceText = experienceStart >= 0 ? resumeText.slice(experienceStart, experienceStart + 4500) : "";
    const hasSummary = /(?:professional\s+)?summary|career\s+profile/i.test(resumeText.slice(0, experienceStart >= 0 ? experienceStart : 2000));
    const tips = [
      latestRole
        ? `Make your ${latestRole} experience the anchor: keep the target title and your most relevant tools near the top of the resume.`
        : "Put your target role and strongest relevant experience near the top so a recruiter can see your fit quickly.",
      !(/\d+(?:\.\d+)?\s*(?:%|\+|x|hours?|days?|weeks?|months?|years?|users?|customers?|clients?|projects?|crores?|lakhs?|million|billion)\b|₹|\$|\b(?:increased|reduced|saved|improved|grew|delivered)\b/i.test(experienceText))
        ? "Add measurable outcomes to recent experience bullets where you can support them, such as time saved, revenue, volume, quality, or project scope."
        : "Bring the strongest measured result from your latest experience into the first few bullets, with the action and outcome together.",
      hasSummary
        ? "Keep the opening summary focused on your target role, experience level, and two or three strengths that your work history can prove."
        : "Add a short, role-focused summary with your experience level and two or three strengths backed by examples below.",
    ];
    const jobs = result?.jobs ?? [];
    const marketSkills = skillSignals
      .filter((skill) => !resumeText.toLowerCase().includes(skill))
      .map((skill) => ({ skill, count: jobs.filter((job) => `${job.title} ${job.description}`.toLowerCase().includes(skill)).length }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
    return { tips, latestRole, marketSkills, listingCount: jobs.length };
  }, [resumeText, result]);

  async function uploadResume(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setResumeMessage(""); setError(""); setResumeName(file.name);
    const body = new FormData(); body.append("file", file);
    try {
      const response = await fetch("/api/resume", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not read resume.");
      const extracted = extractResumeAutofill(data.text);
      const previousAutofill = autoFilledFields.current;
      setForm((current) => ({
        ...current,
        role: current.role === previousAutofill.role ? extracted.role : current.role || extracted.role,
        designation: current.designation === previousAutofill.designation ? extracted.designation : current.designation || extracted.designation,
        totalExperience: current.totalExperience === previousAutofill.totalExperience ? extracted.totalExperience : current.totalExperience || extracted.totalExperience,
        relevantExperience: current.relevantExperience === previousAutofill.relevantExperience ? extracted.relevantExperience : current.relevantExperience || extracted.relevantExperience,
        keywords: current.keywords === previousAutofill.keywords ? extracted.keywords : current.keywords || extracted.keywords,
      }));
      autoFilledFields.current = extracted;
      setResumeText(data.text); setResumeMessage(`${file.name} · Text extracted locally for this session; file not saved.`); setConfirmed(false);
    } catch (e) { setResumeMessage(""); setError(e instanceof Error ? e.message : "Could not read resume."); }
  }

  async function search(event: FormEvent) {
    event.preventDefault(); setError(""); setBusy(true); setResult(null);
    try {
      const response = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: form.role, designation: form.designation, region: form.region, experience: form.desiredExperience || form.relevantExperience || form.totalExperience, keywords: form.keywords, resumeText, workMode: form.workMode, dateRange: "Last 15 days" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Search failed.");
      setResult(data); setActiveTab("Matches");
    } catch (e) { setError(e instanceof Error ? e.message : "Search failed."); }
    finally { setBusy(false); }
  }

  async function askAgent(event: FormEvent) {
    event.preventDefault(); setAgentBusy(true); setAgentError(""); setAgentAnswer("");
    try {
      const response = await fetch("/api/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: agentTask, role: form.role, resumeText, jobs: result?.jobs ?? [], saved: tracker }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "The career agent could not complete this request.");
      setAgentAnswer(data.answer);
    } catch (e) { setAgentError(e instanceof Error ? e.message : "The career agent could not complete this request."); }
    finally { setAgentBusy(false); }
  }

  function saveJob(job: Job) {
    if (savedIds.includes(job.id)) return;
    setSavedIds((ids) => [...ids, job.id]);
    setTracker((items) => [{ id: job.id, title: job.title, company: job.company, location: job.location, score: job.score, url: job.url, status: "Shortlisted" }, ...items]);
  }
  function updateStatus(id: string, status: string) { setTracker((items) => items.map((item) => item.id === id ? { ...item, status } : item)); }

  const activeCount = result?.jobs.length ?? 0;
  const tabNames = ["Matches", "Saved", "Coverage"];

  return <main className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#top"><span className="brand-mark">c</span><span>career<span className="brand-light">match</span><small>YOUR SEARCH, IN FOCUS</small></span></a>
      <div className="side-label">WORKSPACE</div>
      <button className={`side-link ${activeTab === "Matches" ? "selected" : ""}`} onClick={() => setActiveTab("Matches")}><span>⌕</span> Job matches <b>{activeCount || "—"}</b></button>
      <button className={`side-link ${activeTab === "Saved" ? "selected" : ""}`} onClick={() => setActiveTab("Saved")}><span>♡</span> Saved roles <b>{tracker.length || "—"}</b></button>
      <button className={`side-link ${activeTab === "Coverage" ? "selected" : ""}`} onClick={() => setActiveTab("Coverage")}><span>◉</span> Search coverage</button>
      <div className="side-label profile-label">YOUR PROFILE</div>
      <div className="side-profile"><div className="profile-avatar">{resumeName ? "✓" : "＋"}</div><div><strong>{resumeName ? "Resume added" : "Build your profile"}</strong><small>{resumeText ? `${profile.length} skills identified` : "Upload a resume to begin"}</small></div></div>
      <div className="sidebar-note"><span className="lock-icon">♧</span><strong>Your data stays yours.</strong><p>Your resume is processed for this search and is not stored or shared with employers.</p></div>
      <div className="sidebar-bottom"><span className="live-dot"/> Transparent search <span className="version">LOCAL</span></div>
    </aside>

    <section className="main-area" id="top">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> {activeTab}</div><div className="topbar-right"><span className="date-pill">◷ &nbsp;Last 15 days</span><button className="avatar">JS</button></div></header>
      <div className="content-wrap">
        <div className="welcome-row"><div><div className="eyebrow"><span/> YOUR NEXT CHAPTER STARTS HERE</div><h1>Find work that <em>fits.</em></h1><p className="intro">Discover relevant roles, understand your match, and move forward with clarity.</p></div><div className="hero-stamp"><span>✳</span><small>Thoughtful<br/>search. Better<br/>next steps.</small></div></div>

        <form className="search-panel" onSubmit={search}>
          <div className="panel-heading"><div className="panel-icon">⌕</div><div><h2>Let’s set your search up</h2><p>A little context helps us find roles that are genuinely relevant.</p></div><span className="step-tag">01 <i>/ 02</i></span></div>
          <div className="form-grid">
            <label className="field span-2"><span>JOB PROFILE <b>*</b></span><input required placeholder="e.g. Business Analyst, QA Engineer" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}/></label>
            <label className="field"><span>TARGET DESIGNATION</span><select value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })}><option value="">Any suitable level</option>{["Trainee", "Associate", "Executive", "Analyst", "Senior Analyst", "Consultant", "Assistant Manager", "Manager", "Lead", "Senior Lead"].map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="field"><span>PREFERRED REGION</span><select value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })}>{["Pan India", "Bengaluru", "Delhi NCR", "Hyderabad", "Mumbai", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Jaipur", "Chandigarh", "Kochi", "Remote — India", "Other (enter in keywords)"].map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="field"><span>TOTAL EXPERIENCE</span><input placeholder="e.g. 5 years" value={form.totalExperience} onChange={(e) => setForm({ ...form, totalExperience: e.target.value })}/></label>
            <label className="field"><span>RELEVANT EXPERIENCE</span><input placeholder="e.g. 3 years" value={form.relevantExperience} onChange={(e) => setForm({ ...form, relevantExperience: e.target.value })}/></label>
            <label className="field"><span>VACANCY EXPERIENCE RANGE <i>OPTIONAL</i></span><input placeholder="e.g. 2–5 years" value={form.desiredExperience} onChange={(e) => setForm({ ...form, desiredExperience: e.target.value })}/></label>
            <label className="field"><span>WORK ARRANGEMENT</span><select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })}>{["Any", "Remote", "Hybrid", "Onsite"].map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="field span-2"><span>SKILLS OR KEYWORDS <i>OPTIONAL</i></span><input placeholder="e.g. SQL, stakeholder management, fintech" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })}/></label>
            <label className="field"><span>MINIMUM SALARY <i>OPTIONAL</i></span><input placeholder="e.g. ₹12 LPA" value={form.minSalary} onChange={(e) => setForm({ ...form, minSalary: e.target.value })}/></label>
            <label className="field"><span>NOTICE PERIOD <i>OPTIONAL</i></span><input placeholder="e.g. 30 days" value={form.noticePeriod} onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })}/></label>
          </div>
          <div className="resume-zone"><div className="resume-symbol">↥</div><div className="resume-copy"><strong>{resumeName ? "Resume ready for your search" : "Add your latest resume"}<span className="optional-tag">OPTIONAL</span></strong><p>{resumeName ? resumeMessage : "We’ll identify skills, experience, projects and qualifications. PDF or DOCX, up to 5 MB."}</p></div><label className="upload-button">{resumeName ? "Replace file" : "Choose file"}<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={uploadResume}/></label></div>
          {resumeText && <div className="profile-confirm"><div className="profile-confirm-head"><span className="check-circle">✓</span><div><strong>Resume profile — please review</strong><small>Fields were auto-filled from the summary and latest experience where a clear signal was found. Please review the fields above.</small></div></div><div className="skill-list">{profile.length ? profile.map((skill) => <span key={skill}>{skill}</span>) : <span>No recognized sample keywords found. Resume text is still used for search matching.</span>}</div><label className="confirm-check"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}/> I’ve reviewed these signals. Use my resume text for an indicative match estimate.</label></div>}
          <div className="form-footer"><p><span>ⓘ</span> Match scores are estimates — not hiring probabilities or ATS scores.</p><button className="search-button" type="submit" disabled={busy || (!!resumeText && !confirmed)}>{busy ? <><span className="spinner"/> Searching…</> : <>Search opportunities <span>→</span></>}</button></div>
          {error && <div className="error-banner"><strong>Search couldn’t start</strong><span>{error}</span></div>}
        </form>

        {resumeAdvice && <section className="resume-advice" aria-live="polite">
          <div className="resume-advice-head"><span className="agent-mark">✎</span><div><div className="eyebrow muted">RESUME REVIEW</div><h2>Ideas to strengthen your resume{resumeAdvice.latestRole ? ` · ${resumeAdvice.latestRole}` : ""}</h2><p>Suggestions are based on your resume text and the current results shown below.</p></div></div>
          <ul>{resumeAdvice.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
          <div className="market-advice"><strong>Current market signals</strong>{resumeAdvice.listingCount ? <><p>Across {resumeAdvice.listingCount} unverified listings from your latest search, these skills appeared in job descriptions but weren’t found in your resume:</p>{resumeAdvice.marketSkills.length ? <div className="market-skill-list">{resumeAdvice.marketSkills.map(({ skill, count }) => <span key={skill}>{skill} · {count}/{resumeAdvice.listingCount} listings</span>)}</div> : <p>No missing skills from the tracked skill list stood out in this result set. Listing coverage is limited and is not a measure of the whole market.</p>}<small>Only add a skill if you can support it with real experience. These search results are unverified and may not represent the wider market.</small></> : <p>Run your job search to compare your experience with current listing descriptions. Uploading a resume alone does not contact job-search providers.</p>}</div>
        </section>}

        <section className="agent-panel">
          <div className="agent-heading"><span className="agent-mark">✳</span><div><div className="eyebrow muted">YOUR CAREER AGENT</div><h2>Turn your search into next steps.</h2><p>Ask about your resume, current matches, or saved roles. The agent can inspect these details before advising.</p></div><span className="agent-tag">AI · HUMAN REVIEW</span></div>
          <form className="agent-form" onSubmit={askAgent}><label className="sr-only" htmlFor="agent-task">What would you like help with?</label><textarea id="agent-task" rows={2} value={agentTask} onChange={(e) => setAgentTask(e.target.value)} placeholder="e.g. Which roles fit my SQL and analytics experience, and what should I improve?" required maxLength={600}/><button className="search-button" type="submit" disabled={agentBusy}>{agentBusy ? <><span className="spinner"/> Thinking…</> : <>Ask career agent <span>→</span></>}</button></form>
          <p className="agent-privacy">Your resume and current results are sent to OpenAI only when you ask. The agent can analyze and advise; it cannot apply to jobs or change your tracker.</p>
          {agentError && <div className="error-banner"><strong>Agent unavailable</strong><span>{agentError}</span></div>}
          {agentAnswer && <div className="agent-answer"><strong>Career agent</strong><p>{agentAnswer}</p></div>}
        </section>

        <section className="results-section">
          <div className="results-top"><div><div className="eyebrow muted">YOUR OPPORTUNITY BOARD</div><h2>{activeTab === "Matches" ? "A clearer view of what’s out there." : activeTab === "Saved" ? "Roles you’re keeping close." : "Where we looked — and what we know."}</h2></div><div className="result-count">{result ? `${result.jobs.length} RESULTS` : "READY WHEN YOU ARE"}</div></div>
          <div className="tabs">{tabNames.map((tab) => <button key={tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}>{tab}{tab === "Saved" && tracker.length > 0 && <span className="tab-count">{tracker.length}</span>}</button>)}</div>

          {activeTab === "Matches" && <>{result ? <><div className="search-meta"><span className="live-dot"/> Search completed · {new Date(result.searchedAt).toLocaleString()}<span className="query-chip">{result.query}</span></div>{result.jobs.length ? <div className="job-list">{result.jobs.map((job) => <article className="job-card" key={job.id}><div className="job-card-top"><div className="company-mark">{job.company.slice(0, 1).toUpperCase()}</div><div className="job-title-wrap"><h3>{job.title}</h3><p>{job.company} <span>·</span> {job.location}</p></div><div className="score"><strong>{job.score}</strong><span>MATCH</span></div></div><div className="job-facts"><span>◷ {job.posted}</span><span>⌂ {job.mode}</span><span>₹ {job.salary}</span></div><p className="job-description">{job.description}</p><div className="match-evidence"><strong>Estimate dimensions (heuristic)</strong><span>Skills {job.dimensions.requiredSkills}/30</span><span>Experience {job.dimensions.experience}/25</span><span>Qualifications {job.dimensions.qualifications}/15</span><span>Domain {job.dimensions.domain}/10</span><span>Tools {job.dimensions.tools}/10</span><span>Seniority {job.dimensions.seniority}/10</span></div><div className="match-evidence"><strong>Resume keyword overlap</strong>{job.matchedTerms.length ? job.matchedTerms.map((term) => <span key={term}>{term}</span>) : <small>No direct keyword overlap found. Score is a rough text-overlap estimate.</small>}</div><div className="verification"><span className="status-dot"/><div><strong>Potentially active · details unverified</strong><p>{job.verificationNote} {job.eligibility}</p></div></div><div className="job-actions"><span className="source-label">Found via {job.source}</span><button className="save-button" onClick={() => saveJob(job)} disabled={savedIds.includes(job.id)}>{savedIds.includes(job.id) ? "✓ Saved" : "♡ Save role"}</button>{job.url ? <a className="apply-link" href={job.url} target="_blank" rel="noreferrer">Review source ↗</a> : <span className="unavailable">Application link unavailable</span>}</div></article>)}</div> : <div className="empty-state"><span>⌕</span><strong>No vacancies returned for this query.</strong><p>Try a broader role or nearby location. This does not mean no relevant vacancies exist.</p></div>}</> : <div className="empty-state"><div className="empty-illustration"><span>✳</span><i>⌕</i></div><strong>Your search starts with a good question.</strong><p>Add your target role above. With a SerpAPI key configured, this app queries Google Jobs and shows sourced results with clear verification caveats.</p><button onClick={() => document.querySelector<HTMLInputElement>("input[placeholder='e.g. Business Analyst, QA Engineer']")?.focus()}>Set your target role <span>↑</span></button></div>}</>}

          {activeTab === "Saved" && <div className="tracker-list">{tracker.length ? tracker.map((item) => <article className="tracker-card" key={item.id}><div><h3>{item.title}</h3><p>{item.company} · {item.location} · {item.score} match</p></div><select value={item.status} onChange={(e) => updateStatus(item.id, e.target.value)} aria-label={`Application status for ${item.title}`}>{statusLabels.map((s) => <option key={s}>{s}</option>)}</select>{item.url && <a href={item.url} target="_blank" rel="noreferrer">View source ↗</a>}</article>) : <div className="empty-state compact"><span>♡</span><strong>Nothing saved just yet.</strong><p>Save a role from your results and track your next step here. Tracking is stored in memory only for this browser session.</p></div>}</div>}

          {activeTab === "Coverage" && <div className="coverage-card"><div className="coverage-head"><span className="coverage-icon">◉</span><div><strong>{result ? "Search provider coverage" : "Coverage will appear after a search"}</strong><p>{result ? result.coverage : "Run a search to see provider and source notes."}</p></div></div><div className="coverage-table"><div className="coverage-row header"><span>SOURCE</span><span>TYPE</span><span>OUTCOME</span></div><div className="coverage-row"><span>Google Jobs (via SerpAPI)</span><span>Job aggregator</span><span>{result ? `${result.jobs.length} results returned` : "Not checked"}</span></div><div className="coverage-row"><span>Employer career portals</span><span>Official sources</span><span>Not systematically checked</span></div><div className="coverage-row"><span>Employer ATS pages</span><span>ATS</span><span>Not checked</span></div><div className="coverage-row"><span>Other job portals</span><span>Aggregators</span><span>Not checked</span></div></div><p className="coverage-footnote">Google Jobs is one discovery channel, not an exhaustive search. Listings are not independently verified; check the employer’s official careers page, role requirements, status and application link before acting.</p></div>}
        </section>
        <footer className="page-footer"><span>Career Match <i>·</i> Private by design, honest by default.</span><span>Local workspace · No auto-apply</span></footer>
      </div>
    </section>
  </main>;
}
