"use client";

import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { SwitchRow } from "@/shared/components/easy";
import useEmailPrivacyStore from "@/store/emailPrivacyStore";

export default function AccountEmailVisibilitySetting() {
  const t = useTranslations("settings");
  const { emailsVisible, setEmailsVisible } = useEmailPrivacyStore(
    useShallow((state) => ({
      emailsVisible: state.emailsVisible,
      setEmailsVisible: state.setEmailsVisible,
    }))
  );

  const label = (key: string, fallback: string) =>
    typeof t.has === "function" && t.has(key) ? t(key) : fallback;

  return (
    <SwitchRow
      title={label("accountEmailVisibility", "Account email visibility")}
      sub={label(
        "accountEmailVisibilityDesc",
        "Show full account emails across providers, combos, logs, quota, and playground screens. Turn this off to mask them by default."
      )}
      checked={emailsVisible}
      onChange={setEmailsVisible}
    />
  );
}
