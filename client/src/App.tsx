import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import { Suspense, lazy } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ScanProvider } from "./components/ScanProvider";
import { AppStateProvider } from "./state/AppState";
import Home from "./pages/Home";

const Speak = lazy(() => import("./pages/Speak"));
const Show = lazy(() => import("./pages/Show"));
const Respond = lazy(() => import("./pages/Respond"));
const Learn = lazy(() => import("./pages/Learn"));
const Settings = lazy(() => import("./pages/Settings"));
const Studio = lazy(() => import("./pages/Studio"));

function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-live="polite">
      <span className="h-3 w-3 animate-pulse rounded-full bg-primary" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<Loading />}>
      <Switch>
        <Route path={"/"} component={Home} />
        <Route path={"/speak"} component={Speak} />
        <Route path={"/show"} component={Show} />
        <Route path={"/respond"} component={Respond} />
        <Route path={"/learn"} component={Learn} />
        <Route path={"/settings"} component={Settings} />
        <Route path={"/studio"} component={Studio} />
        <Route path={"/404"} component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <AppStateProvider>
            <ScanProvider>
              <Toaster />
              <Router />
            </ScanProvider>
          </AppStateProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
