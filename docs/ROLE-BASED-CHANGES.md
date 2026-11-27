# Role-based backoffice: change log, state, and plan

Status: **in progress (checkpoint)**. The backend foundation compiles and the
production build passes. The role-based pages and the admin UI are not built
yet. Nothing in this document describes a real airline integration, a real
identity provider, or a real AI model. All of it is deterministic mock logic.

## 1. Earlier work (control-center redesign)

Committed before this checkpoint in the same branch.

- Grouped sidebar: Operations / AI control / Governance. "Approvals" renamed to "Decision Room" (same route `/desk`).
- `/agents` is a filterable list built from `lib/agent-registry.ts`. `/agents/[id]` has Overview, Configuration, Dependencies, and Executions tabs.
- `/orchestration`: fixed flow explanation plus the existing graph, with relationship types (Executed, Runtime dependency, Declared, Planned).
- `/executions` and `/executions/[id]`: live evaluation from real state; example runs are labelled simulated; tracing is marked not available.
- `/audit`: real local settings log merged with simulated events, each labelled by source.
- `/configuration`: profile vs runtime vs scenario vs governance, with "Not configured in current runtime" where applicable.
- Pause is enforced server-side: `PUT /api/runtime` returns 409 when a decision is written while paused.
- Mock scenario data for the MCI ground stop: `data/mockups/mci-ground-stop.json`, loaded by `lib/mockups.ts`.
- Shared status vocabulary: `components/backoffice/status-chip.tsx` (Runtime, Declared, Planned, Simulated, Unavailable, Declared on console).

## 2. Current checkpoint (role-based foundation)

### Data (editable defaults)

| File | Purpose |
|---|---|
| `data/mock/defaults.ts` | Mock users (5), departments (4), agents (4), role→permission map, flights (3), baseline scenario |
| `data/mock/scenarios.ts` | Four scenario presets: Normal, MCI ground stop, Crew shortage, Aircraft swap |

Users: Alex Morgan (operations), Sarah Johnson (crew), Michael Brown (passenger), Dana Ruiz (maintenance), System Administrator (admin, all departments).

Roles: `operations`, `crew`, `passenger`, `maintenance`, `admin`. Admin holds every permission.

### Types

`lib/mock/types.ts`: roles, permissions, `MockUser`, `Department`, `MockAgent`, `AgentConfig`, `Scenario`, `DecisionRecord`, `ActivityEvent`, `MockState`.

### State store

`lib/mock/store.ts` keeps the whole mock state as one JSON value under the key `mock_backoffice_state` in the existing SQLite `runtime_state` table. Edits survive restarts and take effect without rebuilding. Missing or corrupt values fall back to defaults.

`lib/agent-store.ts` gained two generic helpers: `readRuntimeValue` and `writeRuntimeValue`.

### Auth (demo, replaceable)

| File | Purpose |
|---|---|
| `lib/auth/session.ts` | Demo session: user id in an httpOnly cookie `wsu_demo_user`. No password. `getSession`, `resolveSession`, `toSessionView`. |
| `lib/auth/permissions.ts` | `permissionsFor`, `hasPermission`, `inDepartmentScope`. The single place that decides access. |
| `lib/auth/guard.ts` | `guardApi(permission, departmentId?)` for API routes and `pageAccess(...)` for pages. Checks permission and department scope on the server. |

Department scope: a department user passes only for its own department. Admin (`agent:manage-all`) passes everywhere.

### Recommendation engine

`lib/mock/recommendations.ts`: deterministic rules over the scenario. Each rule has an id, a trigger (`when`), and a builder. Examples: `OPS-DIVERT`, `OPS-REPLACE-AIRCRAFT`, `CREW-UNAVAILABLE`, `PAX-REBOOK`, `MX-DEFERRED`.

Configuration that changes output:

- `status` (disabled agents produce nothing)
- `maxPriority` (caps the priority of recommendations)
- `alertSensitivity` and `notifications` (decide whether a recommendation raises an alert)
- `autoEscalateCritical` (Critical recommendations are routed to admin as `escalated`)

`aggressiveness` is **simulation only**. It is stored and shown, but no rule reads it.

Recommendation status: `pending`, `approved`, `rejected`, `escalated`, `delegated`, or `expired` (deadline passed without a decision). Decisions are kept in `state.decisions`, keyed by recommendation id. A new scenario clears them.

### Provider seam

`lib/mock/provider.ts` defines the `AgentProvider` interface (`listAgents`, `getAgent`, `getRecommendations`, `getDecisions`, `updateConfiguration`, `setAgentStatus`, `decide`) and `MockAgentProvider`. The UI should depend only on the interface. A real provider would implement the same methods against the runtime.

`updateConfiguration` always forces `requireHumanApproval: true`. It is a policy value, not a setting.

### API routes (new)

| Route | Method | Guard |
|---|---|---|
| `/api/session` | GET | current session view (user, role, department, permissions, user list) |
| `/api/session` | POST `{userId}` | sets the demo cookie; no password |
| `/api/mock/scenario` | PUT | `scenario:manage`; 409 when agents are paused; preset or explicit fields; clears decisions |
| `/api/mock/scenario` | DELETE | `scenario:manage`; resets to baseline |
| `/api/mock/users` | GET | `users:manage` |
| `/api/mock/users` | POST | `users:manage` |
| `/api/mock/users/[id]` | PUT | `users:manage`; keeps at least one active admin; cannot disable yourself |
| `/api/mock/departments/[id]` | PUT | `departments:manage` |

Helpers: `lib/mock/api.ts` (`fail`, `readObject`, `errorText`).

Note on Next.js: segment config (`dynamic`, `runtime`) must be literal in each route file. Re-exporting it from a module fails the build. This was found and fixed in this checkpoint.

### Fixes made in this checkpoint

- `Draft` type in `recommendations.ts` wrongly required `ruleId`. Fixed with `Omit`.
- Route segment config made literal in all `app/api/mock/**` and `app/api/session` routes.

### Verification at this checkpoint

- `npx tsc --noEmit`: clean.
- `npm run build`: passes. All API routes listed as dynamic.
- Not yet verified: runtime behaviour of the new API routes (no requests sent yet), and every new UI page (none exist yet).

## 3. Known gaps and risks

1. No UI yet for role switching, role navigation, department dashboards, decisions, admin screens, or scenario manager.
2. The existing pages (`/agents`, `/desk`, `/airport`, `/settings`, `/orchestration`, `/executions`, `/audit`, `/configuration`) are not gated by permission yet.
3. The existing `/desk` decision recording writes to `execution.decision` (single global decision). It is not yet connected to per-recommendation decisions in `state.decisions`. These two decision models must be reconciled or one must be labelled legacy.
4. `app/api/mock/agents/[id]`, `app/api/mock/decisions/[id]`, and `app/api/mock/roles/[role]` do not exist yet. Empty directories `app/api/mock/reset` and similar were created and carry no code.
5. Mutating API routes have no CSRF protection beyond `sameSite: lax` on the cookie. Acceptable for a demo; not for production.
6. The demo session is not authentication. Anyone who can reach the server can switch to any user, including admin.
7. `data/runtime/console.sqlite` is git-ignored and holds live state. It is not part of the commit.

## 4. Plan (remaining work)

- [ ] **A. Mock agent/decision API**: `app/api/mock/agents/[id]` (GET, PUT config, PUT status), `app/api/mock/decisions/[id]` (POST approve/reject/escalate/delegate, guarded by `decision:*` and department scope), `app/api/mock/roles/[role]` (PUT permissions, `roles:manage`, admin cannot lose `users:manage`).
- [ ] **B. Role switcher and navigation**: `ConsoleShell` reads the session view; header shows the current user and department; a switcher calls `POST /api/session` and reloads. Navigation items come from role.
- [ ] **C. Department dashboard** (`/` for department users): department header, agent status, counters (open issues, pending decisions, recommendations, alerts), recommendation cards with Review / Accept / Reject.
- [ ] **D. My Decisions** (`/decisions`): Pending / Approved / Rejected / Expired / Escalated / Delegated tabs; decision detail with situation, recommendation, reason, confidence, constraints, alternatives, impact, deadline, status.
- [ ] **E. My Agent** (`/my-agent`): status, description, the configurable settings. Only consumed settings are real controls. `aggressiveness` is labelled "Simulation only"; `requireHumanApproval` is shown locked.
- [ ] **F. Recommendations / Incidents / Activity** pages scoped to the department.
- [ ] **G. Admin**: global overview (agents, departments, pending decisions, critical alerts, system status, department status with click-through); `/admin/departments`; `/admin/users` (create, edit, disable, role, department); `/admin/roles` (permission matrix); `/admin/agents` (table with Manage / Enable / Disable); `/admin/agents/[id]` (sections listed in the brief); mock scenario manager (apply preset, edit fields, reset).
- [ ] **H. Gate existing pages** by permission and scope: `/agents`, `/desk`, `/airport`, `/orchestration`, `/executions`, `/audit`, `/configuration` (admin or specific roles). `/settings` UI prefs remain for everyone.
- [ ] **I. Reconcile decision models**: connect `/desk` recording to per-recommendation decisions, or label the old one as the legacy scenario decision.
- [ ] **J. Verification**: `npx tsc --noEmit`, `npm run build`, start `npm run dev` on port 3847, and smoke-test each role by calling `POST /api/session` then each page. Test that a department user gets 403 on another department's agent config and on `/api/mock/users`.
- [ ] **K. Document** the final state here and update the status line.

## 5. How to demo (once B–G are done)

1. Open the app. Use the role switcher to choose Alex Morgan (Operations).
2. Open `/` (department dashboard) and review a recommendation.
3. Switch to Admin. Open Mock Scenario Manager, choose "MCI ground stop", apply.
4. Switch back to Operations. The recommendations and decision queue have changed.
5. Approve or reject one. Switch to Admin and check Activity.
