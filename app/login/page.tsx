import { login } from "../actions/session";
import { Field, Flash, type PageQuery } from "@/components/ui";

export default async function LoginPage({ searchParams }: { searchParams: PageQuery }) {
  const query = await searchParams;

  return (
    <div className="mx-auto mt-12 w-full max-w-md">
      <div className="card p-8">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-control bg-action font-display text-ui font-semibold text-on-action">OC</span>
          <span className="font-display text-title font-semibold text-ink">Ops Console</span>
        </div>
        <div className="eyebrow">MCI ground stop</div>
        <h1 className="h1 mt-2">Sign in</h1>
        <p className="lede mt-2">Suggestions, agent status and alerts for your department.</p>

        <div className="mt-6">
          <Flash query={query} />
        </div>

        <form action={login} className="mt-6 space-y-4">
          <Field label="Username">
            <input name="username" required autoComplete="username" className="field" />
          </Field>
          <Field label="Password">
            <input name="password" type="password" required autoComplete="current-password" className="field" />
          </Field>
          <button type="submit" className="btn-primary h-11 w-full">
            Sign in
          </button>
        </form>
      </div>
      <p className="mt-4 text-center text-caption text-muted">Synthetic exercise data. No connection to real systems.</p>
    </div>
  );
}
