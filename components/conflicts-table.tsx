import type { ConflictRow } from "@/lib/engine/types";

export function ConflictsTable({ conflicts }: { conflicts: ConflictRow[] }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="data-table min-w-[560px]">
        <thead>
          <tr>
            <th>Topic</th>
            <th>Readings by source</th>
          </tr>
        </thead>
        <tbody>
          {conflicts.map((c) => (
            <tr key={c.topic}>
              <td className="text-ui font-semibold text-ink">{c.topic}</td>
              <td>
                {c.readings.map((r) => (
                  <div key={r.source} className="py-0.5">
                    <span className="text-muted">{r.source}:</span> {r.value}
                  </div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
