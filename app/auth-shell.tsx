import Link from "next/link";

type Props = {
  title: string;
  subtitle: string;
  altText: string;
  altLinkText: string;
  altHref: string;
  children: React.ReactNode;
};

export default function AuthShell({
  title,
  subtitle,
  altText,
  altLinkText,
  altHref,
  children,
}: Props) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--muted-2)] text-[var(--foreground)]">
      <header className="h-14 flex items-center gap-3 px-4 md:px-6 border-b border-[var(--border)] bg-white/70 backdrop-blur">
        <div className="w-8 h-8 rounded-lg bg-[var(--primary)] text-white grid place-items-center font-bold text-sm">
          W
        </div>
        <div className="leading-tight">
          <div className="font-semibold text-[15px]">Werkflows</div>
          <div className="text-xs text-[var(--muted-foreground)]">
            Knowledge Base
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--primary)] text-white grid place-items-center shadow-lg shadow-[var(--primary)]/20 mb-5">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
              {title}
            </h1>
            <p className="mt-2 text-[var(--muted-foreground)]">{subtitle}</p>
          </div>

          <div className="flex justify-center">{children}</div>

          <p className="mt-6 text-center text-sm text-[var(--muted-foreground)]">
            {altText}{" "}
            <Link
              href={altHref}
              className="text-[var(--primary)] hover:text-[var(--primary-hover)] font-medium"
            >
              {altLinkText}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
