import { ReviewPaperClient } from "./ReviewPaperClient";

export default async function ReviewPaperPage({
  params,
}: {
  params: Promise<{ id: string; paperId: string }>;
}) {
  const { id, paperId } = await params;
  return <ReviewPaperClient subjectId={id} paperId={paperId} />;
}
