import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import Tenders from "@/pages/tenders";
import TenderNew from "@/pages/tender-new";
import TenderDetail from "@/pages/tender-detail";
import BidderNew from "@/pages/bidder-new";
import TenderReport from "@/pages/tender-report";
import BidderDetail from "@/pages/bidder-detail";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/tenders" component={Tenders} />
      <Route path="/tenders/new" component={TenderNew} />
      <Route path="/tenders/:id" component={TenderDetail} />
      <Route path="/tenders/:id/bidders/new" component={BidderNew} />
      <Route path="/tenders/:id/report" component={TenderReport} />
      <Route path="/bidders/:id" component={BidderDetail} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Layout>
            <Router />
          </Layout>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
