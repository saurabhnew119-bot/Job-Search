import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
const MAX_SIZE = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a PDF or DOCX resume." }, { status: 400 });
  const ext = file.name.toLowerCase().split(".").pop();
  if (!(["pdf", "docx"].includes(ext ?? ""))) return NextResponse.json({ error: "Only PDF and DOCX files are supported." }, { status: 415 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "Resume must be 5 MB or smaller." }, { status: 413 });
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    let text = "";
    if (ext === "pdf") {
      const pdfParse = (await import("pdf-parse")).default;
      text = (await pdfParse(buffer)).text;
    } else {
      const mammoth = await import("mammoth");
      text = (await mammoth.extractRawText({ buffer })).value;
    }
    if (!text.trim()) return NextResponse.json({ error: "No readable text was extracted. If this is a scanned PDF, use an OCR-enabled text PDF or enter profile details manually." }, { status: 422 });
    return NextResponse.json({ text: text.slice(0, 40000), fileName: file.name, message: "Extracted for this search request only; the file is not saved." });
  } catch {
    return NextResponse.json({ error: "Could not read this resume. Try another PDF or DOCX file." }, { status: 422 });
  }
}
