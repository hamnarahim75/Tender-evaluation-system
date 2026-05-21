import { useParams, Link } from "wouter";
import { 
  useGetTender, 
  useListTenderCriteria, 
  useListBidders, 
  useProcessTender,
  useEvaluateAllBidders,
  getGetTenderQueryKey,
  getListTenderCriteriaQueryKey,
  getListBiddersQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TenderStatusBadge, BidderStatusBadge, CriterionCategoryBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Play, Users, FileBarChart, Loader2, CheckCircle2, Clock, CheckCircle } from "lucide-react";
import { format } from "date-fns";

export default function TenderDetail() {
  const { id } = useParams<{ id: string }>();
  const tenderId = Number(id);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tender, isLoading: tenderLoading } = useGetTender(tenderId, { query: { enabled: !!tenderId, queryKey: getGetTenderQueryKey(tenderId) } });
  const { data: criteria, isLoading: criteriaLoading } = useListTenderCriteria(tenderId, { query: { enabled: !!tenderId, queryKey: getListTenderCriteriaQueryKey(tenderId) } });
  const { data: bidders, isLoading: biddersLoading } = useListBidders(tenderId, { query: { enabled: !!tenderId, queryKey: getListBiddersQueryKey(tenderId) } });

  const processTender = useProcessTender();
  const evaluateAll = useEvaluateAllBidders();

  const handleProcessTender = () => {
    processTender.mutate({ id: tenderId }, {
      onSuccess: () => {
        toast({ title: "Processing started", description: "AI is extracting criteria from the document." });
        queryClient.invalidateQueries({ queryKey: getGetTenderQueryKey(tenderId) });
        queryClient.invalidateQueries({ queryKey: getListTenderCriteriaQueryKey(tenderId) });
      },
      onError: () => toast({ title: "Error", description: "Failed to start processing", variant: "destructive" })
    });
  };

  const handleEvaluateAll = () => {
    evaluateAll.mutate({ id: tenderId }, {
      onSuccess: () => {
        toast({ title: "Evaluation started", description: "AI is evaluating all pending bidders." });
        queryClient.invalidateQueries({ queryKey: getGetTenderQueryKey(tenderId) });
        queryClient.invalidateQueries({ queryKey: getListBiddersQueryKey(tenderId) });
      },
      onError: () => toast({ title: "Error", description: "Failed to start evaluation", variant: "destructive" })
    });
  };

  if (tenderLoading) {
    return <div className="space-y-6"><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>;
  }

  if (!tender) return <div>Tender not found</div>;

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <Link href="/tenders">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">{tender.title}</h1>
            <TenderStatusBadge status={tender.status} />
          </div>
          <p className="text-muted-foreground mt-1">Ref: <span className="font-mono text-foreground">{tender.referenceNumber}</span> • {tender.department || "No department"}</p>
        </div>
        <div className="flex items-center gap-2">
          {tender.status === 'completed' && (
            <Link href={`/tenders/${tender.id}/report`}>
              <Button variant="secondary" className="gap-2">
                <FileBarChart className="h-4 w-4" />
                View Report
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Extracted Criteria</CardTitle>
                <CardDescription>Rules extracted by AI from the tender document.</CardDescription>
              </div>
              {tender.status === 'pending' && (
                <Button size="sm" onClick={handleProcessTender} disabled={processTender.isPending} className="gap-2">
                  {processTender.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  Extract Criteria
                </Button>
              )}
              {tender.status === 'processing' && (
                <Button size="sm" disabled variant="outline" className="gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Processing...
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {criteriaLoading ? (
              <div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
            ) : !criteria || criteria.length === 0 ? (
              <div className="text-center py-10 border rounded-md border-dashed bg-muted/30">
                <p className="text-muted-foreground text-sm">No criteria found. Click "Extract Criteria" to process the document.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {criteria.map((c) => (
                  <div key={c.id} className="p-4 border rounded-md bg-card shadow-sm space-y-2">
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm font-medium leading-relaxed">{c.description}</p>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {c.isMandatory && <span className="text-[10px] font-bold uppercase tracking-wider text-destructive bg-destructive/10 px-2 py-0.5 rounded">Mandatory</span>}
                        <CriterionCategoryBadge category={c.category} />
                      </div>
                    </div>
                    {c.extractedValue && (
                      <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded border font-mono">
                        Target Value: <span className="font-semibold text-foreground">{c.extractedValue}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Tender Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <p className="text-muted-foreground mb-1">Created</p>
                <p className="font-medium">{format(new Date(tender.createdAt), 'PPpp')}</p>
              </div>
              {tender.description && (
                <div>
                  <p className="text-muted-foreground mb-1">Description</p>
                  <p className="text-foreground">{tender.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                <div>
                  <p className="text-3xl font-bold">{tender.criteriaCount || 0}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Rules</p>
                </div>
                <div>
                  <p className="text-3xl font-bold">{tender.bidderCount || 0}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Bidders</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Bidders
              </CardTitle>
              <CardDescription>Companies that have submitted documents for this tender.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleEvaluateAll}
                disabled={evaluateAll.isPending || !bidders?.some(b => b.status === 'pending')}
                className="gap-2"
              >
                {evaluateAll.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Evaluate Pending
              </Button>
              <Link href={`/tenders/${tender.id}/bidders/new`}>
                <Button size="sm">Add Bidder</Button>
              </Link>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company Name</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {biddersLoading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
                ) : !bidders || bidders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                      No bidders added yet. Click "Add Bidder" to start.
                    </TableCell>
                  </TableRow>
                ) : (
                  bidders.map((bidder) => (
                    <TableRow key={bidder.id}>
                      <TableCell className="font-semibold">{bidder.companyName}</TableCell>
                      <TableCell className="text-muted-foreground">{bidder.contactEmail || "-"}</TableCell>
                      <TableCell><BidderStatusBadge status={bidder.status} /></TableCell>
                      <TableCell>
                        {bidder.overallScore !== undefined && bidder.overallScore !== null ? (
                          <span className="font-mono bg-muted px-2 py-1 rounded text-xs">{bidder.overallScore}%</span>
                        ) : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/bidders/${bidder.id}`}>
                          <Button variant="ghost" size="sm">View Details</Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
