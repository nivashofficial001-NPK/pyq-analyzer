import { NextResponse } from "next/server";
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
  return NextResponse.json(results);
}
