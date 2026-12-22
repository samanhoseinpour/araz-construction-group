"use client";

import { ArrowRight, KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/admin/password-input";
import { adminLogin } from "@/content/admin";
import { authClient } from "@/lib/auth-client";
import { takePlace } from "@/lib/cms/return-to";
import { emailSchema } from "@/lib/validation";

// No length floor at sign-in: the server rejects wrong passwords regardless,
// so anything beyond presence would only nag.
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

type LoginError = "email" | "password" | "credentials" | "passkey";

const FEEDBACK: Record<LoginError, string> = {
  email: adminLogin.errorEmail,
  password: adminLogin.errorPassword,
  credentials: adminLogin.error,
  passkey: adminLogin.passkeyError,
};

export function LoginForm() {
  const router = useRouter();
  // Which surface failed, not a message: the slot maps it to copy, and the
  // generic credentials error flags both fields (no user enumeration).
  const [error, setError] = useState<LoginError | null>(null);
  const [pending, setPending] = useState(false);

  // Conditional UI: the browser offers saved passkeys inside the email
  // field's autofill (autoComplete="username webauthn"). Fire and forget;
  // unsupported browsers skip it.
  useEffect(() => {
    if (!window.PublicKeyCredential?.isConditionalMediationAvailable) return;
    let cancelled = false;
    void window.PublicKeyCredential.isConditionalMediationAvailable().then(
      (available) => {
        if (!available || cancelled) return;
        void authClient.signIn.passkey(
          { autoFill: true },
          { onSuccess: () => router.push(takePlace("/admin/submissions")) },
        );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (!parsed.success) {
      setError(parsed.error.flatten().fieldErrors.email ? "email" : "password");
      return;
    }
    setError(null);
    setPending(true);
    // parsed.data carries the trimmed email.
    const { error: signInError } = await authClient.signIn.email(parsed.data);
    setPending(false);
    if (signInError) {
      setError("credentials");
      return;
    }
    router.push(takePlace("/admin/submissions"));
  }

  async function handlePasskey() {
    setError(null);
    const result = await authClient.signIn.passkey();
    if (result?.error) {
      setError("passkey");
      return;
    }
    router.push(takePlace("/admin/submissions"));
  }

  return (
    <div>
      <h1 className="text-h2">{adminLogin.title}</h1>
      <p className="mt-4 text-muted-foreground">{adminLogin.lead}</p>
      {/* noValidate: this form is inert without JS anyway, so the native
          bubble is not a fallback, just a second voice competing with the
          reserved error slot. The attributes stay for semantics. */}
      <form onSubmit={handleSubmit} noValidate>
        <div className="mt-10 grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="login-email">{adminLogin.emailLabel}</Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              required
              autoFocus
              autoComplete="username webauthn"
              className="h-11"
              aria-invalid={
                error === "email" || error === "credentials" || undefined
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="login-password">{adminLogin.passwordLabel}</Label>
            <PasswordInput
              id="login-password"
              name="password"
              required
              autoComplete="current-password"
              className="h-11"
              aria-invalid={
                error === "password" || error === "credentials" || undefined
              }
            />
          </div>
        </div>
        <div className="mt-8 grid gap-4">
          {/* min-h reserves the line so an appearing error shifts nothing,
              the strength meter's trick. */}
          <p aria-live="polite" className="min-h-5 text-sm text-destructive">
            {error ? FEEDBACK[error] : null}
          </p>
          <Button
            type="submit"
            variant="brand"
            size="xl"
            className="w-full"
            disabled={pending}
          >
            {pending ? adminLogin.submitting : adminLogin.submit}
            <ArrowRight data-icon="inline-end" />
          </Button>
          <div aria-hidden className="flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">
              {adminLogin.or}
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full"
            onClick={handlePasskey}
          >
            <KeyRound data-icon="inline-start" />
            {adminLogin.passkey}
          </Button>
        </div>
      </form>
      <Link
        href="/admin/reset-password"
        className="mt-8 block text-center text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
      >
        {adminLogin.forgot}
      </Link>
    </div>
  );
}
