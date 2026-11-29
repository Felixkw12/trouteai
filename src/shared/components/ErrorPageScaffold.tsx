import Link from "next/link";
import { useTranslations } from "next-intl";

interface PageAction {
  href: string;
  label: string;
}

interface ErrorPageScaffoldProps {
  code: string;
  title: string;
  description: string;
  icon?: string;
  suggestions?: string[];
  primaryAction?: PageAction | null;
  /** Kept so old calls compile; a page has one way out. */
  secondaryAction?: PageAction | null;
}

export default function ErrorPageScaffold({
  code,
  title,
  description,
  icon = "error",
  suggestions = [],
  primaryAction,
}: ErrorPageScaffoldProps) {
  const t = useTranslations("common");
  // One way out, always: the page's own action, else Home.
  const resolvedPrimary = primaryAction ?? { href: "/home", label: t("goToDashboard") };

  return (
    <main
      className="min-h-screen bg-bg text-text-main flex items-center justify-center px-6 py-12"
      role="main"
      aria-labelledby="error-page-title"
    >
      <section className="w-full max-w-2xl rounded-modal bg-surface p-6 sm:p-10 shadow-[var(--shadow-2)]">
        <header className="text-center">
          <span className="material-symbols-outlined text-4xl text-primary mb-3" aria-hidden="true">
            {icon}
          </span>
          <p
            className="text-6xl sm:text-7xl font-bold leading-none text-primary-text"
            aria-hidden="true"
          >
            {code}
          </p>
          <h1 id="error-page-title" className="mt-4 text-2xl sm:text-3xl font-semibold">
            {title}
          </h1>
          <p className="mt-3 text-text-muted leading-relaxed">{description}</p>
        </header>

        {suggestions.length > 0 && (
          <ul
            className="mt-8 rounded-[12px] bg-bg-alt p-5 space-y-2 text-sm text-text-muted"
            aria-label="Recommended actions"
          >
            {suggestions.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span
                  className="material-symbols-outlined text-base text-primary mt-0.5"
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8 flex justify-center">
          <Link
            href={resolvedPrimary.href}
            className="btn-lift btn-lift-primary inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-6 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            {resolvedPrimary.label}
          </Link>
        </div>
      </section>
    </main>
  );
}
