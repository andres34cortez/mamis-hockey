"use server";
import { read, write } from "./storage";
import { type Entry, validate, account, fixtures, periods } from "./data";
const teams = periods.flatMap((_, i) => fixtures(i));
export async function loadLedger() {
  return read<Entry[]>("demo", []);
}
export async function updateLedger(
  version: number,
  changes: Entry[],
  reset = false,
) {
  const list = read<Entry[]>("demo", []);
  if (
    version !== list.length ||
    !Array.isArray(changes) ||
    changes.length > 5000
  )
    throw Error("Historial desactualizado");
  if (reset) {
    write("demo", []);
    return [];
  }
  for (const input of changes) {
    const { order, kind, ref, member, time, amount } = input;
    const team = teams.find((t) => t.id === order);
    const e = { order, kind, ref, member, time, amount };
    if (
      !team ||
      typeof ref !== "string" ||
      ref.length > 45 ||
      ref.trim() !== ref ||
      typeof time !== "string" ||
      time.length > 40 ||
      !["Pago", "En revisión", "Conciliado", "Rechazado"].includes(kind) ||
      (member !== undefined &&
        (!Number.isInteger(member) ||
          member < team.firstMember ||
          member >= team.firstMember + team.players)) ||
      validate(account(team, list), e, list)
    )
      throw Error("Movimiento inválido");
    list.push(e);
  }
  write("demo", list);
  return list;
}
