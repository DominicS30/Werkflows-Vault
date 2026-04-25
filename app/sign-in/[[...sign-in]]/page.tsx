import { SignIn } from "@clerk/nextjs";
import AuthShell from "../../auth-shell";
import { authAppearance } from "../../auth-appearance";

export default function Page() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to keep chatting with the Werkflows vault."
      altText="New here?"
      altLinkText="Create an account"
      altHref="/sign-up"
    >
      <SignIn
        appearance={authAppearance}
        signUpUrl="/sign-up"
        forceRedirectUrl="/"
        fallbackRedirectUrl="/"
      />
    </AuthShell>
  );
}
