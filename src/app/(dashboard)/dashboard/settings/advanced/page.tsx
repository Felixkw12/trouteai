"use client";

import { useTranslations } from "next-intl";
import { Rows, GroupHead } from "@/shared/components/easy";
import DebugModeCard from "../components/DebugModeCard";
import LogToolSourcesCard from "../components/LogToolSourcesCard";
import PayloadRulesTab from "../components/PayloadRulesTab";
import RequestLimitsTab from "../components/RequestLimitsTab";

export default function SettingsAdvancedPage() {
  const t = useTranslations("settings");
  return (
    <div className="flex flex-col">
      <section>
        <GroupHead title={t("expertLoggingGroup")} />
        <Rows>
          <DebugModeCard />
          <LogToolSourcesCard />
        </Rows>
      </section>
      <RequestLimitsTab />
      <PayloadRulesTab />
    </div>
  );
}
