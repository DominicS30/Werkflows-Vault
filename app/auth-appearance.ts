export const authAppearance = {
  variables: {
    colorPrimary: "#2563eb",
    colorText: "#0f172a",
    colorTextSecondary: "#64748b",
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#0f172a",
    colorDanger: "#dc2626",
    borderRadius: "0.75rem",
    fontFamily:
      'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
  elements: {
    rootBox: "w-full",
    cardBox:
      "w-full shadow-sm border border-[var(--border)] rounded-2xl bg-white",
    card: "shadow-none border-0 rounded-2xl bg-white",
    headerTitle: "hidden",
    headerSubtitle: "hidden",
    socialButtonsBlockButton:
      "border border-[var(--border)] rounded-xl hover:border-[var(--primary)] hover:bg-[var(--muted)]",
    formFieldInput:
      "rounded-xl border border-[var(--border)] focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary-soft)]",
    formButtonPrimary:
      "rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-medium shadow-sm normal-case",
    footerActionLink:
      "text-[var(--primary)] hover:text-[var(--primary-hover)] font-medium",
    formFieldLabel: "font-medium text-[var(--foreground)]",
    dividerLine: "bg-[var(--border)]",
    dividerText: "text-[var(--muted-foreground)]",
  },
};
