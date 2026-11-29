"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { UsageAnalytics, CardSkeleton } from "@/shared/components";
import RouteExplainabilityTab from "./RouteExplainabilityTab";
import DiversityScoreCard from "./components/DiversityScoreCard";

// The old views of this page that are pages of their own now: the address that asked for one lands on its tab.
const MOVED_TABS: Record<string, string> = {
  utilization: "/dashboard/analytics/utilization",
  "combo-health": "/dashboard/analytics/combo-health",
  "cache-health": "/dashboard/cache",
};

function AnalyticsPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tab = searchParams.get("tab");
  const moved = tab ? MOVED_TABS[tab] : undefined;
  const routeTrace = tab === "route-trace" || tab === "route-explain";
  const [initialRequestId] = useState(searchParams.get("id") || "");

  useEffect(() => {
    if (moved) router.replace(moved);
  }, [moved, router]);

  if (moved) return <CardSkeleton />;
  return (
    <div className="flex flex-col gap-4">
      {routeTrace ? (
        <RouteExplainabilityTab initialRequestId={initialRequestId} />
      ) : (
        <>
          <UsageAnalytics />
          <DiversityScoreCard />
        </>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<CardSkeleton />}>
      <AnalyticsPageContent />
    </Suspense>
  );
}
