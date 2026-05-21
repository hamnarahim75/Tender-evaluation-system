import { useParams, Link } from "wouter";
import {
  useGetTenderReport,
  getGetTenderReportQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BidderStatusBadge, CriterionCategoryBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Download, CheckCircle2, XCircle, AlertTriangle, FileBarChart, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useState } from "react";

function OutcomeIcon({ outcome }: { outcome?: string }) {
  if (outcome === "eligible") return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  if (outcome === "not_eligible") return <XCircle className="h-4 w-4 text-red-500" />;
  return <AlertTriangle className="h-4 w-4 text-amber-500" />;
}

function outcomeCardColor(outcome?: string) {
  if (outcome === "eligible") return "border-l-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20";
  if (outcome === "not_eligible") return "border-l-red-500 bg-red-50/50 dark:bg-red-950/20";
  return "border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/20";
}

function bidderStatusColor(status?: string) {
  if (status === "eligible") return "bg-emerald-100 border-emerald-300 dark:bg-emerald-900/30";
  if (status === "not_eligible") return "bg-red-100 border-red-300 dark:bg-red-900/30";
  if (status === "needs_review") return "bg-amber-100 border-amber-300 dark:bg-amber-900/30";
  return "bg-muted";
}

type ReportData = NonNullable<ReturnType<typeof useGetTenderReport>["data"]>;

async function generatePdf(report: ReportData) {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const { tender, criteria, bidders } = report;
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentW = pageW - margin * 2;

  // ─── Colour palette ──────────────────────────────────────────────────────
  const emerald: [number, number, number] = [5, 150, 105];
  const darkSlate: [number, number, number] = [15, 23, 42];
  const slate600: [number, number, number] = [71, 85, 105];
  const slate100: [number, number, number] = [241, 245, 249];
  const white: [number, number, number] = [255, 255, 255];
  const red: [number, number, number] = [220, 38, 38];
  const amber: [number, number, number] = [217, 119, 6];

  // ─── Header band ─────────────────────────────────────────────────────────
  doc.setFillColor(...emerald);
  doc.rect(0, 0, pageW, 30, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...white);
  doc.text("TENDER EVALUATION REPORT", margin, 13);

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("Government of Karnataka  |  AI-Powered Procurement Platform", margin, 20);
  doc.text(`Generated: ${format(new Date(), "dd MMM yyyy, hh:mm a")}`, margin, 26);

  // ─── Tender metadata ─────────────────────────────────────────────────────
  let y = 38;
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...darkSlate);
  doc.text(tender.title, margin, y);

  y += 7;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...slate600);
  doc.text(`Reference: ${tender.referenceNumber}   |   Department: ${tender.department || "N/A"}`, margin, y);

  // ─── Summary cards (inline table) ────────────────────────────────────────
  y += 8;
  const eligibleCount = bidders.filter((b) => b.bidder.status === "eligible").length;
  const notEligibleCount = bidders.filter((b) => b.bidder.status === "not_eligible").length;
  const reviewCount = bidders.filter((b) => b.bidder.status === "needs_review").length;

  const cardW = contentW / 4;
  const summaryCards = [
    { label: "Total Bidders", value: String(bidders.length), color: darkSlate },
    { label: "Eligible", value: String(eligibleCount), color: emerald },
    { label: "Not Eligible", value: String(notEligibleCount), color: red },
    { label: "Needs Review", value: String(reviewCount), color: amber },
  ];
  summaryCards.forEach((card, i) => {
    const x = margin + i * cardW;
    doc.setFillColor(...slate100);
    doc.roundedRect(x, y, cardW - 2, 18, 2, 2, "F");
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...card.color);
    doc.text(card.value, x + cardW / 2 - 1, y + 10, { align: "center" });
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...slate600);
    doc.text(card.label.toUpperCase(), x + cardW / 2 - 1, y + 15, { align: "center" });
  });

  // ─── Criteria table ───────────────────────────────────────────────────────
  y += 26;
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...darkSlate);
  doc.text(`Eligibility Criteria (${criteria.length})`, margin, y);

  y += 4;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["#", "Description", "Category", "Required Value", "Mandatory"]],
    body: criteria.map((c, i) => [
      String(i + 1),
      c.description,
      c.category.charAt(0).toUpperCase() + c.category.slice(1),
      c.extractedValue || "—",
      c.isMandatory ? "Yes" : "No",
    ]),
    headStyles: { fillColor: emerald, textColor: white, fontStyle: "bold", fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: darkSlate },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 75 },
      2: { cellWidth: 24 },
      3: { cellWidth: 40 },
      4: { cellWidth: 18 },
    },
    alternateRowStyles: { fillColor: slate100 },
    styles: { overflow: "linebreak", cellPadding: 2.5 },
  });

  // ─── Bidder evaluations ───────────────────────────────────────────────────
  bidders.forEach(({ bidder, evaluations }) => {
    const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    let by = finalY + 10;

    if (by > 260) { doc.addPage(); by = 15; }

    // Bidder header
    const statusColor = bidder.status === "eligible" ? emerald : bidder.status === "not_eligible" ? red : amber;
    doc.setFillColor(...statusColor);
    doc.roundedRect(margin, by - 4, contentW, 14, 2, 2, "F");

    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...white);
    doc.text(bidder.companyName, margin + 3, by + 4);

    const statusLabel = bidder.status.replace(/_/g, " ").toUpperCase();
    const score = bidder.overallScore != null ? `  Score: ${Math.round(bidder.overallScore)}%` : "";
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(`${statusLabel}${score}`, pageW - margin - 3, by + 4, { align: "right" });

    if (bidder.summary) {
      by += 12;
      doc.setFontSize(8);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(...slate600);
      const lines = doc.splitTextToSize(bidder.summary, contentW);
      doc.text(lines, margin, by);
      by += lines.length * 4;
    } else {
      by += 10;
    }

    if (evaluations.length > 0) {
      autoTable(doc, {
        startY: by,
        margin: { left: margin, right: margin },
        head: [["Criterion", "Outcome", "Required", "Provided", "Confidence"]],
        body: evaluations.map((ev) => [
          ev.criterionDescription,
          ev.outcome?.replace(/_/g, " ").toUpperCase() || "—",
          ev.expectedValue || "—",
          ev.extractedValue || "—",
          ev.confidenceScore != null ? `${Math.round(ev.confidenceScore * 100)}%` : "—",
        ]),
        headStyles: { fillColor: [51, 65, 85] as [number, number, number], textColor: white, fontStyle: "bold", fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5, textColor: darkSlate },
        columnStyles: {
          0: { cellWidth: 65 },
          1: { cellWidth: 28 },
          2: { cellWidth: 32 },
          3: { cellWidth: 32 },
          4: { cellWidth: 18 },
        },
        alternateRowStyles: { fillColor: slate100 },
        styles: { overflow: "linebreak", cellPadding: 2 },
        didParseCell(data) {
          if (data.column.index === 1 && data.section === "body") {
            const val = String(data.cell.raw);
            if (val.includes("ELIGIBLE") && !val.includes("NOT")) data.cell.styles.textColor = emerald;
            else if (val.includes("NOT")) data.cell.styles.textColor = red;
            else data.cell.styles.textColor = amber;
          }
        },
      });
    }
  });

  // ─── Footer on every page ─────────────────────────────────────────────────
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(...slate600);
    doc.text(
      `K-TenderEval  |  Government of Karnataka  |  Page ${i} of ${pageCount}`,
      pageW / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" }
    );
  }

  doc.save(`tender-report-${tender.referenceNumber}-${format(new Date(), "yyyyMMdd")}.pdf`);
}

export default function TenderReport() {
  const { id } = useParams<{ id: string }>();
  const tenderId = Number(id);
  const [exporting, setExporting] = useState(false);

  const { data: report, isLoading } = useGetTenderReport(tenderId, {
    query: { enabled: !!tenderId, queryKey: getGetTenderReportQueryKey(tenderId) },
  });

  const handleExportPdf = async () => {
    if (!report) return;
    setExporting(true);
    try {
      await generatePdf(report);
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!report) return <div className="text-center py-20 text-muted-foreground">Report not found.</div>;

  const { tender, criteria, bidders } = report;
  const eligibleBidders = bidders.filter((b) => b.bidder.status === "eligible");
  const notEligibleBidders = bidders.filter((b) => b.bidder.status === "not_eligible");
  const reviewBidders = bidders.filter((b) => b.bidder.status === "needs_review");

  return (
    <div className="space-y-8 pb-20">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link href={`/tenders/${tenderId}`}>
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <FileBarChart className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Evaluation Report</h1>
          </div>
          <p className="text-muted-foreground">
            <span className="font-semibold text-foreground">{tender.title}</span> &bull; Ref:{" "}
            <span className="font-mono">{tender.referenceNumber}</span>
          </p>
          <p className="text-xs text-muted-foreground mt-1">Generated {format(new Date(), "PPpp")}</p>
        </div>
        <Button onClick={handleExportPdf} disabled={exporting} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {exporting ? "Generating PDF..." : "Download PDF"}
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold">{bidders.length}</p>
            <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Total Bidders</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold text-emerald-600">{eligibleBidders.length}</p>
            <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Eligible</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold text-red-600">{notEligibleBidders.length}</p>
            <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Not Eligible</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold text-amber-600">{reviewBidders.length}</p>
            <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Needs Review</p>
          </CardContent>
        </Card>
      </div>

      {/* Criteria section */}
      <Card>
        <CardHeader>
          <CardTitle>Eligibility Criteria</CardTitle>
          <CardDescription>{criteria.length} criteria extracted from the tender document.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {criteria.map((c, i) => (
              <div key={c.id} className="py-3 flex items-start gap-3">
                <span className="text-sm font-mono text-muted-foreground w-6 flex-shrink-0">{i + 1}.</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <p className="text-sm font-medium">{c.description}</p>
                    <CriterionCategoryBadge category={c.category} />
                    {c.isMandatory && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-destructive bg-destructive/10 px-2 py-0.5 rounded">
                        Mandatory
                      </span>
                    )}
                  </div>
                  {c.extractedValue && (
                    <p className="text-xs text-muted-foreground font-mono">Required: {c.extractedValue}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Bidder evaluations */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold tracking-tight">Bidder-wise Evaluation</h2>
        {bidders.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              No bidders have been evaluated yet.
            </CardContent>
          </Card>
        ) : (
          bidders.map(({ bidder, evaluations }) => (
            <Card
              key={bidder.id}
              className={cn("border-l-4", bidderStatusColor(bidder.status))}
            >
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-lg">{bidder.companyName}</CardTitle>
                      <BidderStatusBadge status={bidder.status} />
                      {bidder.overallScore != null && (
                        <span className="text-sm font-mono bg-muted px-2 py-1 rounded">
                          {Math.round(bidder.overallScore)}%
                        </span>
                      )}
                    </div>
                    {bidder.summary && (
                      <p className="text-sm text-muted-foreground mt-1">{bidder.summary}</p>
                    )}
                  </div>
                  <Link href={`/bidders/${bidder.id}`}>
                    <Button variant="ghost" size="sm">Full Details</Button>
                  </Link>
                </div>
              </CardHeader>
              {evaluations.length > 0 && (
                <CardContent>
                  <div className="space-y-3">
                    {evaluations.map((ev) => (
                      <div
                        key={ev.id}
                        className={cn("flex items-start gap-3 p-3 rounded-lg border-l-4", outcomeCardColor(ev.outcome))}
                      >
                        <OutcomeIcon outcome={ev.outcome} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-semibold">{ev.criterionDescription}</p>
                            {ev.criterionCategory && <CriterionCategoryBadge category={ev.criterionCategory} />}
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] uppercase font-bold tracking-widest",
                                ev.outcome === "eligible" && "border-emerald-400 text-emerald-700",
                                ev.outcome === "not_eligible" && "border-red-400 text-red-700",
                                ev.outcome === "needs_review" && "border-amber-400 text-amber-700"
                              )}
                            >
                              {ev.outcome?.replace("_", " ")}
                            </Badge>
                          </div>
                          {ev.reasoning && (
                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{ev.reasoning}</p>
                          )}
                          {(ev.extractedValue || ev.expectedValue) && (
                            <div className="flex gap-4 mt-1.5">
                              {ev.expectedValue && (
                                <span className="text-[10px] text-muted-foreground">
                                  Required: <span className="font-mono font-semibold">{ev.expectedValue}</span>
                                </span>
                              )}
                              {ev.extractedValue && (
                                <span className="text-[10px] text-muted-foreground">
                                  Provided: <span className="font-mono font-semibold">{ev.extractedValue}</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        {ev.confidenceScore != null && (
                          <span className="text-[10px] text-muted-foreground flex-shrink-0">
                            {Math.round(ev.confidenceScore * 100)}%
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
