import type { DatabaseSync } from "node:sqlite";
import type { DepartmentId } from "../engine/types";
import type { Level } from "./permissions";
import { hashPassword } from "./password";

export const DEMO_PASSWORD = "1234";

/** Demo accounts. Every account uses the password `1234`. Classroom use only. */
export const DEMO_USERS: { username: string; name: string; title: string; departmentId: DepartmentId; level: Level }[] = [
  { username: "admin", name: "Laura Mendez", title: "COO / Operations duty executive", departmentId: "coo", level: "admin" },
  { username: "operations", name: "Alex Morgan", title: "OCC duty manager", departmentId: "operations", level: "manager" },
  { username: "crew", name: "Priya Shah", title: "Crew scheduling duty manager", departmentId: "crew", level: "manager" },
  { username: "maintenance", name: "Dana Ruiz", title: "Maintenance control", departmentId: "maintenance", level: "manager" },
  { username: "safety", name: "Marcus Bell", title: "Safety duty officer", departmentId: "safety", level: "manager" },
  { username: "legal", name: "Nora Klein", title: "Regulatory compliance officer", departmentId: "legal", level: "manager" },
  { username: "customer", name: "Sam Okafor", title: "Customer service director on duty", departmentId: "customer", level: "manager" },
  { username: "finance", name: "Elena Petrova", title: "Finance director on duty", departmentId: "finance", level: "manager" },
  { username: "weather", name: "Kenji Sato", title: "OCC meteorology desk", departmentId: "weather", level: "manager" },
  { username: "logistics", name: "Rosa Delgado", title: "Station liaison manager", departmentId: "logistics", level: "manager" },
  { username: "network", name: "Omar Haddad", title: "Network planning duty manager", departmentId: "network", level: "manager" },
  { username: "comms", name: "Grace Lin", title: "Communications duty lead", departmentId: "comms", level: "manager" },
  { username: "viewer", name: "Jordan Reyes", title: "Operations analyst", departmentId: "operations", level: "viewer" },
];

/** Creates the demo users on an empty database. Does nothing otherwise. */
export function seed(connection: DatabaseSync): void {
  const row = connection.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (row.n > 0) return;
  const insert = connection.prepare(
    "INSERT INTO users (id, username, name, title, department_id, level, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  for (const u of DEMO_USERS) {
    insert.run(`u-${u.username}`, u.username, u.name, u.title, u.departmentId, u.level, hashPassword(DEMO_PASSWORD));
  }
  const now = new Date().toISOString();
  connection
    .prepare("INSERT OR IGNORE INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)")
    .run("scenario.startedAt", JSON.stringify(now), now, "system");
}
