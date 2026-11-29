import { Stat } from "@/shared/components/easy";

export function MetricCard({
  label,
  value,
  subValue,
  loading = false,
}: {
  label: string;
  value: string;
  subValue?: string;
  color?: string;
  loading?: boolean;
}) {
  return <Stat label={label} value={loading ? "…" : value} sub={subValue} />;
}
