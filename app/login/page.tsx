import { login } from "../actions";
import { Flash, PageHeader } from "@/components/ui";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;

  return (
    <div className="mx-auto mt-16 w-full max-w-md">
      <div className="card p-8">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-control bg-action font-display text-ui font-semibold text-on-action">OC</span>
          <span className="font-display text-title font-semibold text-ink">Ops Console</span>
        </div>
        <PageHeader eyebrow="Ground stop · MCI" title="Ingresar" description="Decisiones, avisos y reportes del ejercicio." />

        <div className="mt-6">
          <Flash msg={msg} />
        </div>

        <form action={login} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-ui font-medium text-ink">Usuario</span>
            <input name="username" required autoComplete="username" className="field" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-ui font-medium text-ink">Contraseña</span>
            <input name="password" type="password" required autoComplete="current-password" className="field" />
          </label>
          <button type="submit" className="btn-primary h-11 w-full">
            Entrar
          </button>
        </form>
      </div>
      <p className="mt-4 text-center text-caption text-muted">Datos sintéticos del ejercicio. Sin conexión a sistemas reales.</p>
    </div>
  );
}
