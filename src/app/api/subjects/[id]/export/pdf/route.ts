import { NextResponse } from "next/server";
import { buildPdfReportBuffer } from "@/lib/export";
import { getSubjectResults } from "@/lib/results";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const repeatedOnly = searchParams.get("repeated") === "true";

  const results = await getSubjectResults(id);
  if (!results) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const pdfBuffer = buildPdfReportBuffer(results, repeatedOnly);
  const safeName = results.subject.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const suffix = repeatedOnly ? "repeated-questions" : "ranked-questions";
  const fileName = `${safeName || "subject"}-${suffix}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
