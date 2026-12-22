import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { RateLimitBar } from "@/components/RateLimitBar";
import { BuddyDonationNotifier } from "@/components/BuddyDonationNotifier";

import { CookieConsent } from "@/components/CookieConsent";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SiteSettingsBridge } from "@/components/SiteSettingsBridge";
import { lazy, Suspense, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import { SubscriptionProvider } from "@/hooks/useSubscription";

import Index from "./pages/Index";

import { useTimeTracker } from "@/hooks/useAchievements";
import { useVisitHeartbeat } from "@/hooks/useVisitHeartbeat";
import { FeatureRoute } from "@/hooks/useFeature";

const queryClient = new QueryClient();

const Auth = lazy(() => import("./pages/Auth"));
const Admin = lazy(() => import("./pages/Admin"));
const ManageUsers = lazy(() => import("./pages/ManageUsers"));
const SupportAdmin = lazy(() => import("./pages/SupportAdmin"));
const FeedbackAdmin = lazy(() => import("./pages/FeedbackAdmin"));
const Install = lazy(() => import("./pages/Install"));
const EngineNoticesAdmin = lazy(() => import("./pages/EngineNoticesAdmin"));
const Settings = lazy(() => import("./pages/Settings"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const UpdateNoticesAdmin = lazy(() => import("./pages/UpdateNoticesAdmin"));
const AIConfigAdmin = lazy(() => import("./pages/AIConfigAdmin"));
const Downloads = lazy(() => import("./pages/Downloads"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const About = lazy(() => import("./pages/About"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Community = lazy(() => import("./pages/Community"));
const ChatBuddy = lazy(() => import("./pages/ChatBuddy"));
const RewardShop = lazy(() => import("./pages/RewardShop"));
const CarouselBannersAdmin = lazy(() => import("./pages/CarouselBannersAdmin"));
const SectionFlagsAdmin = lazy(() => import("./pages/SectionFlagsAdmin"));
const Buddy = lazy(() => import("./pages/Buddy"));
const ClassroomPage = lazy(() => import("./pages/Classroom"));
const ClassroomJoin = lazy(() => import("./pages/ClassroomJoin"));
const StudySession = lazy(() => import("./pages/StudySession"));
const ProPage = lazy(() => import("./pages/ProPage"));
const ExamCalendar = lazy(() => import("./pages/ExamCalendar"));
const Buddys = lazy(() => import("./pages/Buddys"));


/** Uma tela com erro mostra um aviso, e trocar de página volta ao normal. */
const PageBoundary = ({ children }: { children: React.ReactNode }) => (
  <ErrorBoundary scope="page" resetKey={useLocation().pathname}>{children}</ErrorBoundary>
);

const AppContent = () => {
  // As telas são montadas de novo ao trocar de idioma, para os textos tx() acompanharem.
  const { i18n } = useTranslation();
  useTimeTracker();
  useVisitHeartbeat();

  // Prefetch the heaviest routes once the browser is idle, so opening them is instant.
  useEffect(() => {
    const prefetch = () => {
      import("./pages/ChatBuddy");
      import("./pages/Community");
      import("./pages/Buddy");
      import("./pages/Settings");
      import("./pages/Classroom");

    };
    const idle = (window as any).requestIdleCallback as undefined | ((cb: () => void, o?: any) => number);
    if (idle) {
      const id = idle(prefetch, { timeout: 3000 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 2000);
    return () => window.clearTimeout(timer);
  }, []);


  return (
    <>
      <Toaster />
      <Sonner />
      <RateLimitBar />
      <BuddyDonationNotifier />

      
      <BrowserRouter>
        <SiteSettingsBridge />
        <Suspense
          fallback={
            <div className="min-h-[40vh] flex items-center justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            </div>
          }
        >
          <PageBoundary>
          <Routes key={i18n.language}>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/manage-users" element={<ManageUsers />} />
            <Route path="/support-admin" element={<SupportAdmin />} />
            <Route path="/feedback-admin" element={<FeedbackAdmin />} />
            <Route path="/install" element={<Install />} />
            <Route path="/engine-notices" element={<EngineNoticesAdmin />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/forgot-password" element={<FeatureRoute name="passwordRecovery"><ForgotPassword /></FeatureRoute>} />
            <Route path="/update-notices" element={<UpdateNoticesAdmin />} />
            <Route path="/platform-control" element={<Navigate to="/admin?tab=features" replace />} />
            <Route path="/ai-config" element={<AIConfigAdmin />} />
            <Route path="/downloads" element={<Downloads />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/about" element={<About />} />
            <Route path="/community" element={<FeatureRoute name="community"><Community /></FeatureRoute>} />
            <Route path="/chat-buddy" element={<FeatureRoute name="chat"><ChatBuddy /></FeatureRoute>} />
            <Route path="/reward-shop" element={<FeatureRoute name="shop"><RewardShop /></FeatureRoute>} />
            <Route path="/carousel-banners" element={<CarouselBannersAdmin />} />
            <Route path="/section-flags" element={<SectionFlagsAdmin />} />
            <Route path="/buddy" element={<Buddy />} />
            <Route path="/rotina" element={<FeatureRoute name="routine"><StudySession /></FeatureRoute>} />
            <Route path="/calendario" element={<ExamCalendar />} />
            <Route path="/pro" element={<ProPage />} />
              <Route path="/buddys" element={<Buddys />} />
            <Route path="/classroom" element={<ClassroomPage />} />
            <Route path="/sala" element={<ClassroomJoin />} />
            <Route path="/sala/:key" element={<ClassroomJoin />} />


            <Route path="*" element={<NotFound />} />
          </Routes>
          </PageBoundary>
        </Suspense>
        <CookieConsent />
      </BrowserRouter>
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <SubscriptionProvider>
          <TooltipProvider>
            <AppContent />
          </TooltipProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);


export default App;
