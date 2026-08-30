import { GraduationCap } from "lucide-react";
import { authConfig } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in | Makoons ERP" };
export const dynamic = "force-dynamic";

export default function LoginPage({
  searchParams,
}: {
  searchParams: { from?: string };
}) {
  const { configured, missing } = authConfig();

  return (
    /* Fixed overlay so the app's sidebar from the root layout is covered. */
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-600 text-white">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Makoons</h1>
            <p className="text-sm text-muted-foreground">School Management</p>
          </div>
        </div>

        {configured ? (
          <LoginForm from={searchParams.from ?? "/"} />
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
            <p className="font-medium">Sign-in is not configured yet.</p>
            <p>
              Set {missing.map((m) => <code key={m} className="font-mono">{m}</code>)
                .reduce((a, b) => <>{a} and {b}</>)}{" "}
              in the Vercel project&apos;s environment variables, then redeploy.
            </p>
            <p className="text-amber-800">
              Until then the app stays locked — it will not serve student records
              without a working password check.
            </p>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground">
          Shared staff password. Ask the school office if you don&apos;t have it.
        </p>
      </div>
    </div>
  );
}
