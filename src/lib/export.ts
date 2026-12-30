import { jsPDF } from "jspdf";
import type { SubjectResultsDTO } from "@/lib/results";

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsvReport(results: SubjectResultsDTO): string {
  const header = [
    "Priority",
    "Times Asked",
    "Score",
    "Max Marks",
    "Years",
    "Question",
    "Reason",
    "Source Occurrences",
  ].join(",");

  const activeGroups = results.groups.filter((g) => !g.isNotImportant);
  const rows = activeGroups.map((g) => {
    const proof = g.occurrences
      .map(
        (o) =>
          `${o.year ?? "?"} ${o.session ?? ""} p.${o.page} (${o.marks ?? "?"}m)`
      )
      .join(" | ");
    return [
      csvCell(g.priorityLabel),
      csvCell(g.timesAsked),
      csvCell(g.score.toFixed(2)),
      csvCell(g.maxMarks),
      csvCell(g.distinctYears.join(" ")),
      csvCell(g.displayText),
      csvCell(g.rankReason),
      csvCell(proof),
    ].join(",");
  });

  return [header, ...rows].join("\r\n");
}

function pdfSafeText(text: string): string {
  // Built-in jsPDF Helvetica supports WinAnsi/Latin. Replace smart punctuation cleanly.
  return text
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildPdfReportBuffer(
  results: SubjectResultsDTO,
  repeatedOnly = false
): Buffer {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const contentW = pageWidth - marginX * 2;
  const countColW = 54;
  const textColX = marginX + countColW + 12;
  const textColW = contentW - countColW - 12 - 58;

  const activeGroups = results.groups.filter(
    (g) => !g.isNotImportant && (!repeatedOnly || g.timesAsked >= 2)
  );

  // Header
  let y = 46;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(27, 31, 36); // #1B1F24
  const title = results.subject.code
    ? `${results.subject.name} (${results.subject.code})`
    : results.subject.name;
  doc.text(pdfSafeText(title), marginX, y);

  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(91, 99, 109); // #5B636D
  const yearRange =
    results.minYear && results.maxYear
      ? results.minYear === results.maxYear
        ? `${results.minYear}`
        : `${results.minYear} to ${results.maxYear}`
      : "Years pending";
  const subtitle = `${repeatedOnly ? "Repeated Questions Report" : "Ranked Question Paper Analysis"}  |  ${results.donePapers} papers (${yearRange})  |  ${activeGroups.length} questions`;
  doc.text(subtitle, marginX, y);

  y += 10;
  doc.setDrawColor(217, 221, 226); // #D9DDE2
  doc.setLineWidth(1);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 14;

  // Empty notice
  if (activeGroups.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(91, 99, 109);
    doc.text(
      repeatedOnly
        ? "No questions appeared in 2 or more distinct papers yet."
        : "No analyzed questions found yet.",
      marginX,
      y + 12
    );
  }

  for (const g of activeGroups) {
    doc.setFont("times", "normal");
    doc.setFontSize(11.5);
    const wrappedQuestion = doc.splitTextToSize(
      pdfSafeText(g.displayText),
      textColW
    ) as string[];

    const proofParts = g.occurrences.map(
      (o) =>
        `${o.year ?? "?"}${o.session ? " " + o.session : ""} (p.${o.page}${
          o.marks !== null ? ", " + o.marks + "m" : ""
        })`
    );
    const proofText = pdfSafeText(
      `${g.priorityLabel}  ·  ${proofParts.join("  |  ")}`
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const wrappedProof = doc.splitTextToSize(proofText, textColW + 58) as string[];

    const rowHeight =
      Math.max(28, wrappedQuestion.length * 15) + wrappedProof.length * 11 + 18;

    // New page if needed
    if (y + rowHeight > pageHeight - 52) {
      doc.addPage();
      y = 46;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(91, 99, 109);
      doc.text(pdfSafeText(title), marginX, y);
      doc.line(marginX, y + 6, pageWidth - marginX, y + 6);
      y += 20;
    }

    // Left margin repeat count (with #FFE566 highlighter strictly on "Must study")
    if (g.priorityLabel === "Must study") {
      doc.setFillColor(255, 229, 102); // #FFE566
      doc.rect(marginX, y - 10, 44, 24, "F");
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(27, 31, 36);
    doc.text(`${g.timesAsked}x`, marginX + 6, y + 8);

    // Question wording in serif reference style
    doc.setFont("times", "normal");
    doc.setFontSize(11.5);
    doc.setTextColor(27, 31, 36);
    doc.text(wrappedQuestion, textColX, y + 3);

    // Marks right margin
    if (g.maxMarks !== null) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(91, 99, 109);
      doc.text(`${g.maxMarks} marks`, pageWidth - marginX, y + 3, {
        align: "right",
      });
    }

    // Proof line below wording
    const proofY = y + Math.max(22, wrappedQuestion.length * 15) + 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(91, 99, 109);
    doc.text(wrappedProof, textColX, proofY);

    y += rowHeight;
    doc.setDrawColor(217, 221, 226);
    doc.setLineWidth(0.7);
    doc.line(marginX, y - 8, pageWidth - marginX, y - 8);
  }

  // Footers with page numbers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(91, 99, 109);
    doc.text(
      `Generated from uploaded previous year papers  ·  Counts reflect distinct papers only`,
      marginX,
      pageHeight - 24
    );
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 24, {
      align: "right",
    });
  }

  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}
