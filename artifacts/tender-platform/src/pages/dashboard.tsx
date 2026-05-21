import { 
  useGetDashboardStats, 
  useGetRecentTenders, 
  useGetEvaluationSummary 
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from "recharts";
import { Link } from "wouter";
import { TenderStatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { FileText, Users, CheckCircle, AlertTriangle } from "lucide-react";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: recentTenders, isLoading: tendersLoading } = useGetRecentTenders();
  const { data: summary, isLoading: summaryLoading } = useGetEvaluationSummary();

  const chartData = summary?.byOutcome?.map(item => ({
    name: item.outcome.replace("_", " ").toUpperCase(),
    value: item.count,
    color: item.outcome === 'eligible' ? '#059669' : 
           item.outcome === 'not_eligible' ? '#dc2626' : 
           item.outcome === 'needs_review' ? '#d97706' : '#6b7280'
  })) || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Platform overview and high-level evaluation metrics.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Tenders" 
          value={stats?.totalTenders} 
          loading={statsLoading} 
          icon={<FileText className="h-4 w-4 text-muted-foreground" />} 
          description={`${stats?.activeTenders || 0} currently active`}
        />
        <StatCard 
          title="Total Bidders" 
          value={stats?.totalBidders} 
          loading={statsLoading} 
          icon={<Users className="h-4 w-4 text-muted-foreground" />} 
          description={`${stats?.completedEvaluations || 0} evaluations done`}
        />
        <StatCard 
          title="Eligible Bidders" 
          value={stats?.eligibleCount} 
          loading={statsLoading} 
          icon={<CheckCircle className="h-4 w-4 text-emerald-600" />} 
          description="Met all criteria"
        />
        <StatCard 
          title="Needs Review" 
          value={stats?.needsReviewCount} 
          loading={statsLoading} 
          icon={<AlertTriangle className="h-4 w-4 text-amber-500" />} 
          description="Manual check required"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="space-y-1">
              <CardTitle>Recent Tenders</CardTitle>
              <CardDescription>Latest procurement documents added to the system.</CardDescription>
            </div>
            <Link href="/tenders" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {tendersLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : recentTenders?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No tenders found</div>
            ) : (
              <div className="space-y-4">
                {recentTenders?.slice(0, 5).map(tender => (
                  <div key={tender.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div className="space-y-1">
                      <Link href={`/tenders/${tender.id}`} className="font-medium hover:underline text-foreground">
                        {tender.title}
                      </Link>
                      <div className="text-sm text-muted-foreground flex gap-2">
                        <span>Ref: {tender.referenceNumber}</span>
                        <span>&bull;</span>
                        <span>{format(new Date(tender.createdAt), 'MMM d, yyyy')}</span>
                      </div>
                    </div>
                    <TenderStatusBadge status={tender.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Evaluation Outcomes</CardTitle>
            <CardDescription>Global breakdown of bidder eligibility</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              {summaryLoading ? (
                <Skeleton className="h-full w-full rounded-full" />
              ) : chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      formatter={(value: number) => [value, "Bidders"]}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  No evaluation data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, loading, icon, description }: { title: string, value?: number, loading: boolean, icon: React.ReactNode, description: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-20" />
        ) : (
          <div className="text-3xl font-bold">{value?.toLocaleString() || "0"}</div>
        )}
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      </CardContent>
    </Card>
  );
}
