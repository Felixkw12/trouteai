"use client";

import { useTranslations } from "next-intl";
import RoutingStrategyCard from "../components/RoutingStrategyCard";
import RoutingTab from "../components/RoutingTab";
import ModelRoutingSection from "@/shared/components/ModelRoutingSection";
import ComboDefaultsTab from "../components/ComboDefaultsTab";
import FallbackChainsEditor from "../components/FallbackChainsEditor";
import ModelAliasesUnified from "../components/ModelAliasesUnified";
import BackgroundDegradationTab from "../components/BackgroundDegradationTab";
import ReasoningRoutingRules from "@/shared/components/ReasoningRoutingRules";
import { Fold } from "@/shared/components/easy";

export default function SettingsRoutingPage() {
  const t = useTranslations("settings");
  return (
    <div className="flex flex-col gap-0">
      <RoutingStrategyCard />
      <ComboDefaultsTab />
      <FallbackChainsEditor />
      <ModelAliasesUnified />
      <Fold title={t("advanced")} count={4} keepMounted>
        <RoutingTab />
        <ModelRoutingSection />
        <BackgroundDegradationTab />
        <ReasoningRoutingRules />
      </Fold>
    </div>
  );
}
