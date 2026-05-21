import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, Redirect, useLocation, Router as WouterRouter, Link } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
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
import { Button } from "@/components/ui/button";
import { ShieldCheck, ArrowRight, CheckCircle2, FileText, Users, BarChart3, Lock, Zap, Globe } from "lucide-react";

const queryClient = new QueryClient();

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#059669",
    colorForeground: "#0f172a",
    colorMutedForeground: "#64748b",
    colorDanger: "#ef4444",
    colorBackground: "#ffffff",
    colorInput: "#f8fafc",
    colorInputForeground: "#0f172a",
    colorNeutral: "#e2e8f0",
    fontFamily: "'Inter', sans-serif",
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-2xl shadow-emerald-900/10 border border-slate-200",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-slate-900 font-bold text-2xl",
    headerSubtitle: "text-slate-500 text-sm",
    socialButtonsBlockButtonText: "text-slate-700 font-medium",
    formFieldLabel: "text-slate-700 font-medium text-sm",
    footerActionLink: "text-emerald-600 font-semibold hover:text-emerald-700",
    footerActionText: "text-slate-500",
    dividerText: "text-slate-400 text-xs",
    identityPreviewEditButton: "text-emerald-600",
    formFieldSuccessText: "text-emerald-600",
    alertText: "text-slate-700",
    logoBox: "flex justify-center mb-2",
    logoImage: "h-10 w-10",
    socialButtonsBlockButton: "border-slate-200 hover:bg-slate-50 text-slate-700",
    formButtonPrimary: "bg-emerald-600 hover:bg-emerald-700 text-white font-semibold",
    formFieldInput: "border-slate-200 bg-slate-50 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500",
    footerAction: "bg-slate-50 border-t border-slate-100",
    dividerLine: "bg-slate-200",
    alert: "bg-red-50 border-red-200",
    otpCodeFieldInput: "border-slate-200 bg-slate-50",
    formFieldRow: "gap-3",
    main: "gap-5",
  },
};

// ─── Landing Page ──────────────────────────────────────────────────────────────
function LandingPage() {
  const features = [
    { icon: FileText, title: "Smart Document Parsing", desc: "Paste tender documents and our AI extracts all eligibility criteria automatically — financial, technical, and compliance." },
    { icon: Zap, title: "Instant AI Evaluation", desc: "Evaluate all bidders against extracted criteria in seconds. Each decision is explainable with evidence from source documents." },
    { icon: BarChart3, title: "Audit-Ready Reports", desc: "Generate comprehensive reports showing criterion-by-criterion bidder evaluations with confidence scores and reasoning." },
    { icon: Lock, title: "Secure & Compliant", desc: "Built for Karnataka Government procurement workflows. Role-based access control with full audit trail." },
  ];

  const stats = [
    { value: "10x", label: "Faster Evaluation" },
    { value: "99%", label: "Accuracy Rate" },
    { value: "100%", label: "Audit Trail" },
    { value: "0", label: "Manual Errors" },
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="border-b border-slate-100 bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 bg-emerald-600 rounded-lg flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <span className="font-bold text-slate-900 text-lg tracking-tight">K-TenderEval</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/sign-in">
              <Button variant="ghost" className="text-slate-600 hover:text-slate-900">Sign In</Button>
            </Link>
            <Link href="/sign-up">
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5">
                Get Started <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 text-white py-24 lg:py-36">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(5,150,105,0.2)_0%,_transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_rgba(5,150,105,0.15)_0%,_transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-500/30 rounded-full px-4 py-1.5 text-emerald-300 text-sm font-medium mb-6">
            <Globe className="h-3.5 w-3.5" />
            Government of Karnataka Procurement System
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-6 leading-tight">
            AI-Powered Tender<br />
            <span className="text-emerald-400">Evaluation Platform</span>
          </h1>
          <p className="text-slate-300 text-lg sm:text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
            Automate bidder eligibility analysis for Karnataka Government tenders.
            Extract criteria, evaluate submissions, and generate audit-ready reports — in minutes, not days.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/sign-up">
              <Button size="lg" className="bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-base px-8 h-12 gap-2 shadow-lg shadow-emerald-900/30">
                Start Evaluating Tenders <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/sign-in">
              <Button size="lg" variant="outline" className="border-slate-600 text-slate-200 hover:bg-slate-800 hover:text-white h-12 px-8 font-semibold text-base">
                Sign In to Platform
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="bg-emerald-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {stats.map((s) => (
              <div key={s.label}>
                <div className="text-4xl font-extrabold mb-1">{s.value}</div>
                <div className="text-emerald-100 text-sm font-medium uppercase tracking-wider">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-4">Everything you need for procurement evaluation</h2>
            <p className="text-slate-500 text-lg max-w-xl mx-auto">Purpose-built for Karnataka Government procurement officers. Reduce evaluation time while maintaining full transparency.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((f) => (
              <div key={f.title} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-emerald-200 transition-all">
                <div className="h-12 w-12 bg-emerald-100 rounded-xl flex items-center justify-center mb-4">
                  <f.icon className="h-6 w-6 text-emerald-600" />
                </div>
                <h3 className="font-bold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-4">How it works</h2>
            <p className="text-slate-500 text-lg max-w-xl mx-auto">Three steps from tender document to final evaluation report.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-10">
            {[
              { step: "01", title: "Upload Tender Document", desc: "Paste the tender text. AI automatically extracts all eligibility criteria — turnover requirements, certifications, experience, compliance documents." },
              { step: "02", title: "Add Bidder Submissions", desc: "Add each bidder's submission document. The system evaluates them against every extracted criterion with detailed reasoning." },
              { step: "03", title: "Review & Export Report", desc: "View criterion-by-criterion verdicts with confidence scores. Export a complete audit-ready report for procurement files." },
            ].map((item) => (
              <div key={item.step} className="relative">
                <div className="text-7xl font-black text-slate-100 mb-4 leading-none">{item.step}</div>
                <h3 className="font-bold text-slate-900 text-xl mb-3">{item.title}</h3>
                <p className="text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-br from-slate-900 to-emerald-900 text-white py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">Ready to modernize procurement evaluation?</h2>
          <p className="text-slate-300 text-lg mb-8">Join procurement officers across Karnataka using AI to ensure fair, transparent, and auditable bid evaluations.</p>
          <Link href="/sign-up">
            <Button size="lg" className="bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-base px-10 h-12 gap-2">
              Create Your Account <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 bg-emerald-600 rounded flex items-center justify-center">
              <ShieldCheck className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-slate-300 text-sm">K-TenderEval</span>
          </div>
          <p className="text-xs text-center">Government of Karnataka &bull; Department of e-Governance &bull; AI-Powered Procurement Platform</p>
          <div className="flex gap-4 text-xs">
            <span>Secure</span>
            <span>Transparent</span>
            <span>Auditable</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ─── Sign-in / sign-up pages ──────────────────────────────────────────────────
function SignInPage() {
  return (
    <div className="min-h-screen flex items-stretch">
      <div className="hidden lg:flex flex-col justify-between w-[480px] bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 p-12 text-white">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-500 rounded-lg flex items-center justify-center">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-white text-lg">K-TenderEval</span>
        </Link>
        <div>
          <blockquote className="text-slate-300 text-lg leading-relaxed mb-6 italic">
            "Transparent, evidence-based procurement evaluation for a more accountable government."
          </blockquote>
          <div className="space-y-3">
            {["AI criteria extraction", "Criterion-level audit trail", "Explainable decisions", "Export-ready reports"].map((f) => (
              <div key={f} className="flex items-center gap-2 text-sm text-slate-300">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                {f}
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500">Government of Karnataka &bull; Secure Platform</p>
      </div>
      <div className="flex-1 flex items-center justify-center bg-slate-50 px-6 py-12">
        <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
      </div>
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="min-h-screen flex items-stretch">
      <div className="hidden lg:flex flex-col justify-between w-[480px] bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 p-12 text-white">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-500 rounded-lg flex items-center justify-center">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-white text-lg">K-TenderEval</span>
        </Link>
        <div>
          <h2 className="text-3xl font-extrabold mb-3">Start evaluating tenders smarter</h2>
          <p className="text-slate-300 mb-8 leading-relaxed">Create your account to access AI-powered tender evaluation tools for Karnataka Government procurement.</p>
          <div className="space-y-3">
            {["Free to get started", "No technical setup required", "Instant AI evaluation", "Full audit trail included"].map((f) => (
              <div key={f} className="flex items-center gap-2 text-sm text-slate-300">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                {f}
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500">Government of Karnataka &bull; Secure Platform</p>
      </div>
      <div className="flex-1 flex items-center justify-center bg-slate-50 px-6 py-12">
        <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
      </div>
    </div>
  );
}

// ─── Cache invalidation on auth changes ───────────────────────────────────────
function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsub = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsub;
  }, [addListener, qc]);
  return null;
}

// ─── Protected app router ─────────────────────────────────────────────────────
function ProtectedRouter() {
  return (
    <Show when="signed-in">
      <Layout>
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
      </Layout>
    </Show>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  );
}

function DashboardRoute() {
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <Dashboard />
        </Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <Component />
        </Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/sign-in" />
      </Show>
    </>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: "Welcome back", subtitle: "Sign in to K-TenderEval" } },
        signUp: { start: { title: "Create your account", subtitle: "Join the Karnataka procurement platform" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ClerkQueryClientCacheInvalidator />
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/dashboard" component={DashboardRoute} />
            <Route path="/tenders" component={() => <ProtectedRoute component={Tenders} />} />
            <Route path="/tenders/new" component={() => <ProtectedRoute component={TenderNew} />} />
            <Route path="/tenders/:id" component={() => <ProtectedRoute component={TenderDetail} />} />
            <Route path="/tenders/:id/bidders/new" component={() => <ProtectedRoute component={BidderNew} />} />
            <Route path="/tenders/:id/report" component={() => <ProtectedRoute component={TenderReport} />} />
            <Route path="/bidders/:id" component={() => <ProtectedRoute component={BidderDetail} />} />
            <Route component={NotFound} />
          </Switch>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
