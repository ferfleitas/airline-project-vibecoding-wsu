import { restoreGlobal, savePermissions } from "@/app/actions/settings";
import { createUser, resetPassword, updateUser } from "@/app/actions/users";
import { Check, Field, Flash, Hero, Panel, Tag, type PageQuery } from "@/components/ui";
import { DEPARTMENTS, departmentName } from "@/lib/engine/catalog";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { LEVEL_LABEL, PERMISSIONS, type Level } from "@/lib/server/permissions";
import { listUsers, type User } from "@/lib/server/repo";
import { MIN_PASSWORD } from "@/lib/server/services/users";

function ProfileFields({ user }: { user?: User }) {
  return (
    <>
      <Field label="Name">
        <input name="name" required maxLength={80} defaultValue={user?.name} className="field" />
      </Field>
      <Field label="Job title">
        <input name="title" maxLength={80} defaultValue={user?.title} className="field" />
      </Field>
      <Field label="Department">
        <select name="departmentId" defaultValue={user?.departmentId ?? "operations"} className="field">
          {DEPARTMENTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Access level">
        <select name="level" defaultValue={user?.level ?? "viewer"} className="field">
          {(Object.keys(LEVEL_LABEL) as Level[]).map((l) => (
            <option key={l} value={l}>
              {LEVEL_LABEL[l]}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}

export default async function UsersPage({ searchParams }: { searchParams: PageQuery }) {
  await requireAdmin();
  const query = await searchParams;
  const { permissions } = loadModel();
  const users = listUsers();
  const back = <input type="hidden" name="back" value="/admin/users" />;

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Administration" title="Users and access" description="Accounts, departments and what each access level may do." />

      <Panel title={`${users.length} users`}>
        <ul className="space-y-3">
          {users.map((u) => (
            <li key={u.id}>
              <details className="rounded-control border border-hairline p-4">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                  <span className="text-ui font-semibold text-ink">{u.name}</span>
                  <span className="text-caption text-muted">{u.username}</span>
                  <Tag tone="primary">{departmentName(u.departmentId)}</Tag>
                  <Tag>{LEVEL_LABEL[u.level]}</Tag>
                  {u.active ? <Tag tone="success">Active</Tag> : <Tag tone="critical">Disabled</Tag>}
                </summary>
                <form key={`${u.name}${u.title}${u.departmentId}${u.level}${u.active}`} action={updateUser} className="mt-4 grid items-end gap-4 sm:grid-cols-2">
                  {back}
                  <input type="hidden" name="userId" value={u.id} />
                  <ProfileFields user={u} />
                  <Check name="active" label="Account active" defaultChecked={u.active} />
                  <button type="submit" className="btn-primary justify-self-start">
                    Save user
                  </button>
                </form>
                <form action={resetPassword} className="mt-4 flex flex-wrap items-end gap-3 border-t border-hairline pt-4">
                  {back}
                  <input type="hidden" name="userId" value={u.id} />
                  <div className="w-full max-w-xs">
                    <Field label={`New password for ${u.username}`}>
                      <input type="password" name="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className="field" />
                    </Field>
                  </div>
                  <button type="submit" className="btn-secondary">
                    Reset password
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Create a user">
        <form key={users.length} action={createUser} className="grid items-end gap-4 sm:grid-cols-2">
          {back}
          <Field label="Username" hint="3–32 lowercase letters, numbers, dots, dashes or underscores.">
            <input name="username" required pattern="[a-z0-9._\-]{3,32}" autoComplete="off" className="field" />
          </Field>
          <Field label="Temporary password" hint={`At least ${MIN_PASSWORD} characters.`}>
            <input type="password" name="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className="field" />
          </Field>
          <ProfileFields />
          <button type="submit" className="btn-primary justify-self-start">
            Create user
          </button>
        </form>
      </Panel>

      <Panel title="Permissions by access level">
        <form key={JSON.stringify(permissions)} action={savePermissions} className="space-y-4">
          {back}
          <div className="relative overflow-x-auto">
            <table className="data-table min-w-[560px]">
              <thead>
                <tr><th>Permission</th><th>Administrator</th><th>Manager</th><th>Viewer</th></tr>
              </thead>
              <tbody>
                {PERMISSIONS.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="text-ui font-semibold text-ink">{p.label}</div>
                      <div className="mt-1 text-caption text-muted">{p.help}</div>
                    </td>
                    <td>Always</td>
                    {(["manager", "viewer"] as const).map((level) => (
                      <td key={level}>
                        <input
                          type="checkbox"
                          name={`permission:${level}:${p.id}`}
                          aria-label={`${LEVEL_LABEL[level]}: ${p.label}`}
                          defaultChecked={permissions[level].includes(p.id)}
                          disabled={level === "viewer" && !p.viewer}
                          className="h-4 w-4 accent-primary"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-caption text-muted">Releasing blocks, managing users and alert rules are always administrator only.</p>
          <button type="submit" className="btn-primary">
            Save permissions
          </button>
        </form>
        <form action={restoreGlobal} className="mt-3">
          {back}
          <input type="hidden" name="key" value="permissions" />
          <button type="submit" className="btn-secondary">
            Restore default permissions
          </button>
        </form>
      </Panel>
    </>
  );
}
