import Link from "next/link";

export default function MaintenancePage() {
  return (
    <main className="min-h-screen text-text-main flex items-center justify-center p-6">
      <section className="w-full max-w-xl rounded-card border border-border bg-surface p-8 shadow-soft text-center">
        <span className="material-symbols-outlined text-5xl text-primary mb-3" aria-hidden="true">
          construction
        </span>
        <h1 className="text-2xl font-semibold">Scheduled Maintenance</h1>
        <p className="mt-3 text-text-muted leading-relaxed">
          Some services are temporarily unavailable while maintenance is in progress. Core routing
          usually remains online, but management features may be degraded.
        </p>

        <ul className="mt-6 text-sm text-text-muted text-left rounded-xl border border-border bg-bg-alt p-4 space-y-2">
          <li className="flex items-start gap-2">
            <span
              className="material-symbols-outlined text-base text-primary mt-0.5"
              aria-hidden="true"
            >
              info
            </span>
            Retry after a few minutes.
          </li>
          <li className="flex items-start gap-2">
            <span
              className="material-symbols-outlined text-base text-primary mt-0.5"
              aria-hidden="true"
            >
              info
            </span>
            Check current health indicators and provider status before retrying.
          </li>
        </ul>

        <div className="mt-8 flex justify-center">
          <Link
            href="/home"
            className="btn-lift btn-lift-primary inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-6 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            Try again
          </Link>
        </div>
      </section>
    </main>
  );
}
