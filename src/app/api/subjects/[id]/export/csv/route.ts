import { NextResponse } from "next/server";
import { buildCsvReport } from "@/lib/export";
import { getSubjectResults } from "@/lib/results";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const results = await getSubjectResults(id);
  if (!results) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const csv = buildCsvReport(results);
  const safeName = results.subject.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName || "subject"}-analysis.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
