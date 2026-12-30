import { SubjectDetailClient } from "./SubjectDetailClient";

export default async function SubjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SubjectDetailClient subjectId={id} />;
}
