export function breakdown(
  teams: { name: string; members: { id: number; active: boolean }[] }[],
  cents: number | null,
) {
  const seen = new Set<number>();
  return teams
    .map((t) => {
      let active = 0,
        total = 0;
      for (const m of t.members) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        total++;
        if (m.active) active++;
      }
      return {
        name: t.name,
        total,
        active,
        fee: cents === null ? null : cents * active,
      };
    })
    .filter((t) => t.total);
}
export const statuses = ["Alta vigente", "Baja", "Licencia"];
export function membership(id: number, changes: Record<number, string>) {
  return (
    changes[id] ??
    (id % 41 === 0 ? "Baja" : id % 29 === 0 ? "Licencia" : "Alta vigente")
  );
}
export function validMonth(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[012])$/.test(v);
}

export function profile(id: number) {
  const state = membership(id, {});
  return { state, listed: state !== "Baja" && id % 17 !== 0 };
}
export function rosterCounts(members: { id: number; balance: number }[]) {
  const result = { listed: 0, active: 0, paid: 0, leave: 0 };
  for (const m of members) {
    const { state, listed } = profile(m.id);
    if (listed) result.listed++;
    if (state === "Alta vigente") result.active++;
    if (state === "Licencia") result.leave++;
    if (m.balance === 0) result.paid++;
  }
  return result;
}
