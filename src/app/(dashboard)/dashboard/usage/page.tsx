import { redirect } from "next/navigation";

// The old Usage address opens the page called Usage in the menu; its "limits" tab is the Limits page.
export default async function UsageRedirectPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string | string[] }>;
}) {
  const tab = (await searchParams)?.tab;
  redirect(tab === "limits" ? "/dashboard/quota" : "/dashboard/analytics");
}
