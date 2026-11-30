import { changePassword, setTheme } from "../actions/session";
import { Field, Flash, Hero, Panel, type PageQuery } from "@/components/ui";
import { departmentName } from "@/lib/engine/catalog";
import { requireUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { LEVEL_LABEL, PERMISSIONS, has } from "@/lib/server/permissions";
import { MIN_PASSWORD } from "@/lib/server/services/users";

const THEMES = [
  { id: "system", label: "Match my device" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireUser();
  const query = await searchParams;
  const { permissions } = loadModel();

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Personal" title="My settings" description={`${user.name} · ${user.title}`} />

      <Panel title="Appearance">
        <form key={user.theme} action={setTheme} className="space-y-4">
          <input type="hidden" name="back" value="/settings" />
          <fieldset className="flex flex-wrap gap-4">
            <legend className="sr-only">Theme</legend>
            {THEMES.map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-ui text-body">
                <input type="radio" name="theme" value={t.id} defaultChecked={user.theme === t.id} className="h-4 w-4 accent-primary" />
                {t.label}
              </label>
            ))}
          </fieldset>
          <button type="submit" className="btn-primary">
            Save theme
          </button>
        </form>
      </Panel>

      <Panel title="Password">
        <form action={changePassword} className="grid max-w-md gap-4">
          <input type="hidden" name="back" value="/settings" />
          <Field label="Current password">
            <input type="password" name="current" required autoComplete="current-password" className="field" />
          </Field>
          <Field label="New password" hint={`At least ${MIN_PASSWORD} characters. You will be signed out.`}>
            <input type="password" name="next" required minLength={MIN_PASSWORD} autoComplete="new-password" className="field" />
          </Field>
          <Field label="Repeat the new password">
            <input type="password" name="confirm" required minLength={MIN_PASSWORD} autoComplete="new-password" className="field" />
          </Field>
          <button type="submit" className="btn-primary justify-self-start">
            Change password
          </button>
        </form>
      </Panel>

      <Panel title="My access">
        <p className="text-ui text-body">
          {departmentName(user.departmentId)} · {LEVEL_LABEL[user.level]}. Ask an administrator to change it.
        </p>
        <ul className="mt-4 space-y-2">
          {PERMISSIONS.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-caption text-body">
              <span className={has(user, permissions, p.id) ? "text-success" : "text-faint"}>{has(user, permissions, p.id) ? "✓ Allowed" : "— Not allowed"}</span>
              <span className="font-semibold text-ink">{p.label}</span>
              <span className="text-muted">{p.help}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
