import { Suspense } from "react";
import { cookies } from "next/headers";

import HomeNavbar from "@/components/home/HomeNavbar";
import HomeSplashScreen from "@/components/home/HomeSplashScreen";
import InvoiceAiHero from "@/components/home/sections/InvoiceAiHero";
import AiRecommendationsSection from "@/components/home/sections/AiRecommendationsSection";
import ProductExamplesSection from "@/components/home/sections/ProductExamplesSection";
import PricingSection from "@/components/home/sections/PricingSection";
import GlobalFaqSection from "@/components/home/sections/GlobalFaqSection";
import FinalSignupSection from "@/components/home/sections/FinalSignupSection";
import HomeFooter from "@/components/home/HomeFooter";

import { AiInsightsProvider } from "@/components/aiInsights/AiInsightsProvider";
import AiInsightsSection from "@/components/home/sections/AiInsightsSection";
import { hasSavedAiKey } from "@/lib/ai-insights/hasSavedAiKey.server";

async function HomePageContent() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const APIKeyActive = await hasSavedAiKey();

  return (
    <div className="scrollbar-hide h-dvh overflow-y-auto bg-white dark:bg-[#0f1420]">
      <HomeNavbar token={token} />
      <InvoiceAiHero token={token} />

      <AiInsightsProvider>
        <AiInsightsSection isAPIKeySet={APIKeyActive} />
      </AiInsightsProvider>

      <AiRecommendationsSection token={token} />
      <ProductExamplesSection token={token} />
      <PricingSection />
      <GlobalFaqSection />
      <FinalSignupSection token={token} />
      <HomeFooter token={token} />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<HomeSplashScreen />}>
      <HomePageContent />
    </Suspense>
  );
}
