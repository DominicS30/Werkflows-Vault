import { SignUp } from "@clerk/nextjs";
import AuthShell from "../../auth-shell";
import { authAppearance } from "../../auth-appearance";

export default function Page() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Sign up to start chatting with the Werkflows vault."
      altText="Already have an account?"
      altLinkText="Sign in"
      altHref="/sign-in"
    >
      <SignUp
        appearance={authAppearance}
        signInUrl="/sign-in"
        forceRedirectUrl="/"
        fallbackRedirectUrl="/"
      />
    </AuthShell>
  );
}
