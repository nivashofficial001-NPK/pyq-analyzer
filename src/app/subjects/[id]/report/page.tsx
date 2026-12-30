import { notFound } from "next/navigation";
import { getSubjectResults } from "@/lib/results";
import { PrintReportClient } from "./PrintReportClient";

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const results = await getSubjectResults(id);
  if (!results) notFound();
  return <PrintReportClient results={results} />;
}
