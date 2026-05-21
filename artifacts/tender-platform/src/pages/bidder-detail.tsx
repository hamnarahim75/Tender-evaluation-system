import { useParams, Link } from "wouter";
import {
  useGetBidder,
  useGetBidderEvaluations,
  useEvaluateBidder,
  useGetTender,
  getGetBidderQueryKey,
  getGetBidderEvaluationsQueryKey,
  getListBiddersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BidderStatusBadge, CriterionCategoryBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2, CheckCircle2, XCircle, AlertTriangle, Building2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

function OutcomeIcon({ outcome }: { outcome?: string }) {
  if (outcome === "eligible") return <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />;
  if (outcome === "not_eligible") return <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />;
  return <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />;
}

function outcomeColor(outcome?: string) {
  if (outcome === "eligible") return "border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800";
  if (outcome === "not_eligible") return "border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-800";
  return "border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800";
}

export default function BidderDetail() {
  const { id } = useParams<{ id: string }>();
  const bidderId = Number(id);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: bidder, isLoading: bidderLoading } = useGetBidder(bidderId, {
    query: { enabled: !!bidderId, queryKey: getGetBidderQueryKey(bidderId) },
  });
  const { data: evaluations, isLoading: evalLoading } = useGetBidderEvaluations(bidderId, {
    query: { enabled: !!bidderId, queryKey: getGetBidderEvaluationsQueryKey(bidderId) },
  });
  const { data: tender } = useGetTender(bidder?.tenderId ?? 0, {
    query: { enabled: !!bidder?.tenderId, queryKey: ["tender", bidder?.tenderId] },
  });

  const evaluateBidder = useEvaluateBidder();

  const handleEvaluate = () => {
    evaluateBidder.mutate(
      { id: bidderId },
      {
        onSuccess: () => {
          toast({ title: "Evaluation started", description: "AI is evaluating this bidder against tender criteria." });
          queryClient.invalidateQueries({ queryKey: getGetBidderQueryKey(bidderId) });
          queryClient.invalidateQueries({ queryKey: getGetBidderEvaluationsQueryKey(bidderId) });
          queryClient.invalidateQueries({ queryKey: getListBiddersQueryKey(bidder?.tenderId ?? 0) });
        },
        onError: () => toast({ title: "Error", description: "Evaluation failed.", variant: "destructive" }),
      }
    );
  };

  if (bidderLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!bidder) return <div className="text-center py-20 text-muted-foreground">Bidder not found.</div>;

  const eligibleCount = evaluations?.filter((e) => e.outcome === "eligible").length ?? 0;
  const notEligibleCount = evaluations?.filter((e) => e.outcome === "not_eligible").length ?? 0;
  const reviewCount = evaluations?.filter((e) => e.outcome === "needs_review").length ?? 0;

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <Link href={`/tenders/${bidder.tenderId}`}>
          <Button variant="outline" size="icon" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Building2 className="h-7 w-7 text-muted-foreground" />
              {bidder.companyName}
            </h1>
            <BidderStatusBadge status={bidder.status} />
          </div>
          <p className="text-muted-foreground mt-1">
            {bidder.contactEmail && <span className="mr-3">{bidder.contactEmail}</span>}
            {tender && (
              <Link href={`/tenders/${bidder.tenderId}`} className="hover:underline text-primary">
                {tender.title}
              </Link>
            )}
          </p>
        </div>
        {(bidder.status === "pending") && (
          <Button onClick={handleEvaluate} disabled={evaluateBidder.isPending} className="gap-2" data-testid="button-evaluate">
            {evaluateBidder.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Evaluate Bidder
          </Button>
        )}
      </div>

      {/* Summary cards */}
      {bidder.status !== "pending" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5">
              <p className="text-3xl font-bold text-emerald-600">{eligibleCount}</p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Eligible Criteria</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-3xl font-bold text-red-600">{notEligibleCount}</p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Not Eligible</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-3xl font-bold text-amber-600">{reviewCount}</p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Needs Review</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-3xl font-bold">
                {bidder.overallScore != null ? `${Math.round(bidder.overallScore)}%` : "—"}
              </p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Overall Score</p>
            </CardContent>
          </Card>
        </div>
      )}

      {bidder.summary && (
        <Card>
          <CardHeader>
            <CardTitle>Evaluation Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed">{bidder.summary}</p>
          </CardContent>
        </Card>
      )}

      {/* Criterion evaluations */}
      <Card>
        <CardHeader>
          <CardTitle>Criterion-Level Evaluation</CardTitle>
          <CardDescription>Evidence-backed decision for each eligibility criterion with source tracing.</CardDescription>
        </CardHeader>
        <CardContent>
          {evalLoading ? (
            <div className="space-y-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
          ) : !evaluations || evaluations.length === 0 ? (
            <div className="text-center py-14 border border-dashed rounded-lg text-muted-foreground">
              <AlertTriangle className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm font-medium">No evaluations yet</p>
              <p className="text-xs mt-1">
                {bidder.status === "pending"
                  ? "Click \"Evaluate Bidder\" above to run AI analysis."
                  : "Evaluation in progress or no criteria available."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {evaluations.map((ev) => (
                <div
                  key={ev.id}
                  className={cn("p-4 rounded-lg border", outcomeColor(ev.outcome))}
                  data-testid={`evaluation-card-${ev.id}`}
                >
                  <div className="flex items-start gap-3">
                    <OutcomeIcon outcome={ev.outcome} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <p className="text-sm font-semibold">{ev.criterionDescription || "Criterion"}</p>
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
                        {ev.confidenceScore != null && (
                          <span className="text-xs text-muted-foreground ml-auto">
                            Confidence: <span className="font-semibold">{Math.round(ev.confidenceScore * 100)}%</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                        {ev.expectedValue && (
                          <div className="bg-background/60 rounded p-2 border">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Required</p>
                            <p className="text-xs font-mono">{ev.expectedValue}</p>
                          </div>
                        )}
                        {ev.extractedValue && (
                          <div className="bg-background/60 rounded p-2 border">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Bidder Value</p>
                            <p className="text-xs font-mono">{ev.extractedValue}</p>
                          </div>
                        )}
                      </div>

                      {ev.reasoning && (
                        <div className="bg-background/50 rounded p-3 border-l-2 border-muted">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Reasoning</p>
                          <p className="text-xs leading-relaxed">{ev.reasoning}</p>
                        </div>
                      )}

                      {ev.sourceDocument && (
                        <p className="text-[10px] text-muted-foreground mt-2">
                          Source: <span className="italic">{ev.sourceDocument}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground text-right">
        Added {format(new Date(bidder.createdAt), "PPpp")} • Last updated {format(new Date(bidder.updatedAt), "PPpp")}
      </div>
    </div>
  );
}
