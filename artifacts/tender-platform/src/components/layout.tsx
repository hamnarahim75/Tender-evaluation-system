import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { FileText, LayoutDashboard, Settings, LogOut, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Tenders", href: "/tenders", icon: FileText },
];

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-sidebar flex-shrink-0 flex flex-col hidden md:flex">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
          <ShieldCheck className="h-6 w-6 text-sidebar-primary mr-3" />
          <span className="font-semibold text-sidebar-foreground tracking-tight">K-TenderEval</span>
        </div>
        <nav className="flex-1 px-4 py-6 space-y-1">
          <div className="text-xs font-medium text-sidebar-foreground/50 mb-4 px-2 uppercase tracking-wider">Menu</div>
          {navigation.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link key={item.name} href={item.href} className={cn(
                "flex items-center px-2 py-2 text-sm font-medium rounded-md group transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}>
                <item.icon className={cn("mr-3 h-5 w-5 flex-shrink-0", isActive ? "text-sidebar-accent-foreground" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/70")} aria-hidden="true" />
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="h-8 w-8 rounded-full bg-sidebar-primary flex items-center justify-center text-sidebar-primary-foreground font-bold text-sm">
              AO
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-medium text-sidebar-foreground">Audit Officer</span>
              <span className="text-xs text-sidebar-foreground/50">Govt. of Karnataka</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 flex items-center justify-between px-6 lg:px-8 border-b border-border bg-card md:hidden">
            <div className="flex items-center">
              <ShieldCheck className="h-6 w-6 text-primary mr-3" />
              <span className="font-semibold text-foreground tracking-tight">K-TenderEval</span>
            </div>
        </header>
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
