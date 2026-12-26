export const periods = ["Preparación · Cuota 1", "Societaria · Cuota 1"];
export const states = [
  "Al día",
  "Parcial",
  "Vencido",
  "En revisión",
  "Pendiente",
];
export const money = (n: number) => "$ " + n.toLocaleString("es-AR");
export function fixtures(period: number) {
  return Array.from({ length: 60 }, (_, i) => {
    const j = (i + period * 7) % 60;
    const status =
      j < 6
        ? [0, 3, 1, 2, 4, 0][j]
        : j < 46
          ? 0
          : j < 49
            ? 3
            : j < 53
              ? 1
              : j < 57
                ? 2
                : 4;
    const players = 18 + (i % 5),
      due = players * (period ? 12000 : 18000);
    const paid = status === 0 ? due : status === 1 ? due / 2 : 0;
    return {
      id: "MH-27-" + (1000 + period * 60 + i),
      name:
        [
          "Alameda",
          "Bardas",
          "Castaños",
          "Dunas",
          "Estrellas",
          "Fénix",
          "Girasoles",
          "Horizonte",
          "Islas",
          "Jazmines",
          "Lunas",
          "Mirador",
        ][i % 12] +
        ["", " Norte", " Sur", " Este", " Oeste"][Math.floor(i / 12)],
      delegate: "Delegada " + (i + 1),
      players,
      status,
      due,
      paid,
      balance: due - paid,
      deadline: status === 4 ? 15 : 10,
      time: [2, 4].includes(status)
        ? "Sin movimientos"
        : 12 - Math.floor(i / 6) + " mar · " + (14 - (i % 6)) + ":25",
      firstMember: 10000 + i * 30,
    };
  });
}
export type Team = ReturnType<typeof fixtures>[number];
export function totals(list: Team[]) {
  const sum = (fn: (t: Team) => number) =>
    list.reduce((acc, t) => acc + fn(t), 0);
  return {
    paid: sum((t) => t.paid),
    due: sum((t) => t.due),
    late: sum((t) => (t.deadline < 12 && t.status !== 3 ? t.balance : 0)),
    pending: sum((t) => (t.deadline >= 12 && t.status !== 3 ? t.balance : 0)),
    review: sum((t) => (t.status === 3 ? t.balance : 0)),
  };
}
export function search(list: Team[], term: string, status: number) {
  const clean = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return list.filter(
    (t) =>
      (status === -1 || t.status === status) &&
      clean([t.name, t.delegate, t.id].join(" ")).includes(clean(term.trim())),
  );
}

export type Entry = {
  order: string;
  ref: string;
  amount: number;
  member?: number;
  kind: "Pago" | "En revisión" | "Conciliado" | "Rechazado";
  time: string;
};
export function initial(t: Team): Entry[] {
  return t.paid || t.status === 3
    ? [
        {
          order: t.id,
          ref: "DEMO-" + t.id,
          amount: t.paid || t.due,
          kind: t.paid ? "Pago" : "En revisión",
          time: t.time,
        },
      ]
    : [];
}
export function account(t: Team, entries: Entry[]) {
  const history = [...initial(t), ...entries.filter((e) => e.order === t.id)];
  const members = Array.from({ length: t.players }, (_, i) => {
    const id = t.firstMember + i;
    const name =
      [
        "Alma",
        "Julia",
        "Sol",
        "Paula",
        "Clara",
        "Mora",
        "Luz",
        "Eva",
        "Inés",
        "Vera",
        "Ana",
      ][id % 11] +
      " " +
      [
        "Ríos",
        "Prado",
        "Luna",
        "Gil",
        "Vega",
        "Sosa",
        "Vidal",
        "Paz",
        "Torres",
        "Díaz",
        "Ruiz",
        "Costa",
        "Silva",
      ][Math.floor(id / 11) % 13];
    return { id, name, balance: t.due / t.players };
  });
  let credit = 0,
    pending: Entry | undefined;
  for (const e of history) {
    if (e.kind === "En revisión") {
      pending = e;
      continue;
    }
    if (e.kind !== "Pago") pending = undefined;
    if (e.kind === "Rechazado") continue;
    let remaining = e.amount;
    const recipients = members
      .filter((m) => !e.member || m.id === e.member)
      .sort((a, b) => a.balance - b.balance);
    recipients.forEach((m, i) => {
      const amount = Math.min(
        m.balance,
        Math.ceil(remaining / (recipients.length - i)),
      );
      m.balance -= amount;
      remaining -= amount;
    });
    credit += remaining;
  }
  const balance = members.reduce((a, m) => a + m.balance, 0),
    paid = t.due - balance;
  const status = pending
    ? 3
    : !balance
      ? 0
      : paid
        ? 1
        : t.deadline < 12
          ? 2
          : 4;
  return {
    ...t,
    members,
    history,
    credit,
    pending,
    balance,
    paid,
    status,
    time: history.at(-1)?.time ?? t.time,
  };
}
export type Account = ReturnType<typeof account>;
export function validate(a: Account, e: Entry, entries: Entry[]) {
  if (
    e.order !== a.id ||
    !Number.isSafeInteger(e.amount) ||
    e.amount <= 0 ||
    e.amount > 999999999
  )
    return "Ingresá un importe válido en pesos enteros.";
  if (e.kind === "Conciliado" || e.kind === "Rechazado") {
    return a.pending?.ref === e.ref &&
      a.pending.amount === e.amount &&
      a.pending.member === e.member
      ? ""
      : "Transferencia no disponible.";
  }
  if (a.pending) return "Resolvé la transferencia pendiente primero.";
  if (
    !(e.member ? a.members.find((m) => m.id === e.member)?.balance : a.balance)
  )
    return "No hay saldo pendiente.";
  if (
    !e.ref.trim() ||
    e.ref.toUpperCase().startsWith("DEMO-") ||
    entries.some((x) => x.ref.toUpperCase() === e.ref.trim().toUpperCase())
  )
    return "Usá una referencia única. El prefijo DEMO- está reservado.";
  return "";
}

const clubs = fixtures(0).map((t) => t.name);
export function transfers(id: number, team: string) {
  const count = id % 5;
  const index = clubs.indexOf(team);
  const club = (step: number) =>
    clubs[(index + clubs.length - count + step) % clubs.length];
  return Array.from({ length: count }, (_, i) => ({
    from: club(i),
    to: club(i + 1),
    date: "01/03/" + (2027 - count + i + 1),
  }));
}
export function transferReview(count: number) {
  if (count >= 4)
    return "Revisión obligatoria · Verificar el año sin jugar desde el cuarto pase antes de habilitar.";
  if (count === 3)
    return "Revisión obligatoria · El próximo sería el cuarto pase y supondría un año sin jugar.";
  return "Puede solicitar el pase según la cantidad registrada. Falta validar el período de pases.";
}
