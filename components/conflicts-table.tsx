import type { ConflictRow } from "@/lib/engine/types";

export function ConflictsTable({ conflicts }: { conflicts: ConflictRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left">
        <thead>
          <tr className="border-b border-hairline text-caption text-muted">
            <th className="pb-3 pr-4 font-medium">Tema</th>
            <th className="pb-3 font-medium">Lecturas por fuente</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {conflicts.map((c) => (
            <tr key={c.topic} className="align-top">
              <td className="py-3 pr-4 text-ui font-semibold text-ink">{c.topic}</td>
              <td className="py-3 text-caption text-body">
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
