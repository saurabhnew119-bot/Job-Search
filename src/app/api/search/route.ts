import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type SearchRequest = { role?: string; designation?: string; region?: string; experience?: string; keywords?: string; resumeText?: string };
type SerpJob = { title?: string; company_name?: string; location?: string; via?: string; description?: string; detected_extensions?: { posted_at?: string; schedule_type?: string; work_from_home?: boolean; salary?: string }; related_links?: { link?: string; text?: string }[]; share_link?: string; apply_options?: { link?: string; title?: string }[] };

function scoreJob(job: SerpJob, resume: string, role: string) {
  const resumeWords = new Set(resume.toLowerCase().match(/[a-z0-9+#.]+/g) ?? []);
  const jobText = `${job.title ?? ""} ${job.description ?? ""}`.toLowerCase();
  const terms = [...new Set(jobText.match(/[a-z0-9+#.]{3,}/g) ?? [])].filter((word) => resumeWords.has(word));
  const roleHit = !!role && jobText.includes(role.toLowerCase());
  const overlap = Math.min(1, terms.length / 12);
  const dimensions = {
    requiredSkills: Math.round(30 * overlap), experience: Math.round(25 * overlap),
    qualifications: Math.round(15 * overlap), domain: Math.round(10 * (roleHit ? 1 : overlap * 0.5)),
    tools: Math.round(10 * overlap), seniority: Math.round(10 * (roleHit ? 1 : overlap * 0.5)),
  };
  return { score: Object.values(dimensions).reduce((sum, value) => sum + value, 0), dimensions, matchedTerms: terms.slice(0, 12) };
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as SearchRequest;
  if (!body.role?.trim()) return NextResponse.json({ error: "Add a target role to start searching." }, { status: 400 });
  const key = process.env.SERPAPI_API_KEY;
  if (!key) return NextResponse.json({ error: "Live search is not configured yet. Add SERPAPI_API_KEY to .env.local, then restart the development server. No demo listings are presented as live jobs." }, { status: 503 });

  const query = [body.role, body.designation, body.experience && `${body.experience} experience`, body.keywords, body.region && body.region !== "Pan India" ? body.region : "India"].filter(Boolean).join(" ");
  const params = new URLSearchParams({ engine: "google_jobs", q: query, location: body.region && body.region !== "Pan India" ? body.region : "India", hl: "en", gl: "in", api_key: key });
  try {
    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, { cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (!response.ok) return NextResponse.json({ error: `Search provider returned ${response.status}. Check your API plan/key and try again.` }, { status: 502 });
    const data = await response.json() as { jobs_results?: SerpJob[]; search_metadata?: { created_at?: string } };
    const resume = body.resumeText ?? "";
    const seen = new Set<string>();
    const jobs = (data.jobs_results ?? []).flatMap((job, index) => {
      const dedupeKey = [job.company_name, job.title, job.location].map((part) => (part ?? "").trim().toLowerCase()).join("|");
      if (seen.has(dedupeKey)) return [];
      seen.add(dedupeKey);
      const { score, dimensions, matchedTerms } = scoreJob(job, resume, body.role!);
      const url = job.apply_options?.[0]?.link ?? job.related_links?.[0]?.link ?? job.share_link ?? "";
      const official = !!url && (job.apply_options?.[0]?.title ?? "").toLowerCase().includes("company");
      return [{
        id: `${job.company_name ?? "company"}-${job.title ?? "role"}-${job.location ?? index}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        title: job.title ?? "Title not disclosed", company: job.company_name ?? "Company not disclosed", location: job.location ?? "Location not disclosed",
        mode: job.detected_extensions?.work_from_home ? "Remote" : job.detected_extensions?.schedule_type ?? "Not verified",
        posted: job.detected_extensions?.posted_at ?? "Not available", salary: job.detected_extensions?.salary ?? "Not disclosed",
        description: (job.description ?? "Details not supplied by search provider.").slice(0, 900), source: job.via ?? "Google Jobs", url,
        score, dimensions, matchedTerms, status: "unverified" as const,
        verificationNote: official ? "Search result links to a company application option, but current status and eligibility still need confirmation on the employer page." : "Aggregator/search result only. Employer status and direct application route have not been independently verified.",
        eligibility: "Not established — review mandatory requirements on the employer page.",
      }];
    });
    return NextResponse.json({ jobs, searchedAt: data.search_metadata?.created_at ?? new Date().toISOString(), query, coverage: "Google Jobs search via SerpAPI only. Official employer portals were not systematically searched or independently verified." });
  } catch {
    return NextResponse.json({ error: "The live search request timed out or could not reach the provider. Please try again." }, { status: 504 });
  }
}
