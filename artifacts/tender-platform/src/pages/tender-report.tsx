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
import { ArrowLeft, Download, CheckCircle2, XCircle, AlertTriangle, FileBarChart } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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

export default function TenderReport() {
  const { id } = useParams<{ id: string }>();
  const tenderId = Number(id);

  const { data: report, isLoading } = useGetTenderReport(tenderId, {
    query: { enabled: !!tenderId, queryKey: getGetTenderReportQueryKey(tenderId) },
  });

  const handleExport = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push(`TENDER EVALUATION REPORT`);
    lines.push(`========================`);
    lines.push(`Title: ${report.tender.title}`);
    lines.push(`Reference: ${report.tender.referenceNumber}`);
    lines.push(`Department: ${report.tender.department || "N/A"}`);
    lines.push(`Generated: ${format(new Date(), "PPpp")}`);
    lines.push(``);
    lines.push(`CRITERIA (${report.criteria.length} total)`);
    lines.push(`------------------------`);
    report.criteria.forEach((c, i) => {
      lines.push(`${i + 1}. [${c.category.toUpperCase()}] ${c.description}`);
      if (c.extractedValue) lines.push(`   Required: ${c.extractedValue}`);
      lines.push(`   Mandatory: ${c.isMandatory ? "Yes" : "No"}`);
    });
    lines.push(``);
    lines.push(`BIDDER EVALUATIONS`);
    lines.push(`------------------------`);
    report.bidders.forEach(({ bidder, evaluations }) => {
      lines.push(`\nCompany: ${bidder.companyName}`);
      lines.push(`Status: ${bidder.status.replace("_", " ").toUpperCase()}`);
      lines.push(`Score: ${bidder.overallScore != null ? Math.round(bidder.overallScore) + "%" : "N/A"}`);
      if (bidder.summary) lines.push(`Summary: ${bidder.summary}`);
      evaluations.forEach((ev) => {
        lines.push(`  - [${ev.outcome.toUpperCase()}] ${ev.criterionDescription}`);
        if (ev.extractedValue) lines.push(`    Bidder Value: ${ev.extractedValue}`);
        if (ev.expectedValue) lines.push(`    Required: ${ev.expectedValue}`);
        if (ev.reasoning) lines.push(`    Reasoning: ${ev.reasoning}`);
      });
    });
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tender-report-${report.tender.referenceNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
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
        <Button onClick={handleExport} variant="outline" className="gap-2" data-testid="button-export-report">
          <Download className="h-4 w-4" />
          Export Report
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
              data-testid={`bidder-report-card-${bidder.id}`}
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
