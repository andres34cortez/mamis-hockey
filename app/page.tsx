"use client";
import { useRef, useState, useEffect, useMemo } from "react";
import { loadLedger, updateLedger } from "./ledger";
import { profile, rosterCounts } from "./commission";
import { Logo, Pitch } from "./Marks";
import {
  account,
  transfers,
  transferReview,
  initial,
  validate,
  type Entry,
  type Account,
  fixtures,
  money,
  periods,
  states,
  totals,
  type Team,
} from "./data";
function download(list: (Account & { concept: string })[]) {
  const lines = list.map((t) =>
    [
      t.id,
      t.name,
      t.delegate,
      t.concept,
      states[t.status],
      t.due,
      t.paid,
      t.balance,
      t.deadline + "/03/2027",
      t.time,
      ...Object.values(rosterCounts(t.members)),
    ].join(";"),
  );
  saveCSV(
    "Orden;Equipo;Delegada;Concepto;Estado;Liquidado;Cobrado;Saldo;Vencimiento;Movimiento;Lista de buena fe;Activas;Pagaron;Licencia",
    lines,
  );
}
function saveCSV(header: string, lines: string[]) {
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + [header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "cobranzas-demo.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Page() {
  const [period, setPeriod] = useState(0),
    [screen, setScreen] = useState("Inicio"),
    [term, setTerm] = useState(""),
    [status, setStatus] = useState(-1),
    [kind, setKind] = useState(""),
    [tx, setTx] = useState(false),
    [limit, setLimit] = useState(50);
  const [entries, setEntries] = useState<Entry[]>([]),
    [selected, select] = useState(""),
    [member, choose] = useState<number>(),
    [read, mark] = useState<string[]>([]),
    [error, warn] = useState(""),
    [notice, notify] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const key = "mamis-demo-v1";
  const [ready, readySet] = useState(false);
  useEffect(() => {
    let alive = true;
    async function init() {
      try {
        let saved = await loadLedger();
        if (!alive) return;
        const legacy = JSON.parse(localStorage.getItem(key) || "[]");
        if (legacy.length) {
          if (!saved.length) saved = await updateLedger(0, legacy);
          if (
            legacy.every(
              (e: Entry, i: number) =>
                saved[i]?.ref === e.ref &&
                saved[i]?.kind === e.kind &&
                saved[i]?.amount === e.amount,
            )
          )
            localStorage.removeItem(key);
          else
            warn(
              "Hay movimientos anteriores en este navegador sin importar. Se muestra el historial del servidor.",
            );
        }
        if (alive) {
          setEntries(saved);
          readySet(true);
        }
      } catch {
        if (alive) warn("No se pudo abrir el historial. Recargá la página.");
      }
    }
    init();
    return () => {
      alive = false;
    };
  }, []);
  const accounts = useMemo(
    () =>
      periods.flatMap((concept, i) =>
        fixtures(i).map((t) => ({
          ...account(t, entries),
          concept,
          period: i,
        })),
      ),
    [entries],
  );
  const home = screen === "Inicio",
    people = screen === "Socias",
    teams = screen === "Equipos",
    billing = screen === "Cobranzas";
  const all = accounts.filter((a) => period === -1 || a.period === period),
    sum = totals(all),
    parts = [sum.paid, sum.pending, sum.late, sum.review];
  const active = accounts.find((t) => t.id === selected);
  const log = useMemo(() => {
    const byOrder = new Map(accounts.map((a) => [a.id, a]));
    const seed = periods
      .flatMap((_, i) => fixtures(i).flatMap(initial))
      .sort((a, b) => a.time.localeCompare(b.time, "es", { numeric: true }));
    return [...seed, ...entries]
      .reverse()
      .map((e) => ({ e, a: byOrder.get(e.order)! }));
  }, [accounts, entries]);
  const alerts = log.slice(0, 6);
  function open(t?: Account, id?: number) {
    select(t?.id || "");
    choose(id);
    notify("");
    dialog.current?.showModal();
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  function clear() {
    setTerm("");
    setStatus(-1);
    setKind("");
    setLimit(50);
  }
  function go(name: string, n = -1) {
    clear();
    setScreen(name);
    setStatus(n);
    setTx(false);
    setPeriod(name === "Cobranzas" ? period : Math.max(period, 0));
  }
  async function record(e: Entry) {
    if (!active || !ready) return;
    try {
      const issue = validate(active, e, entries);
      if (issue) {
        notify(issue);
        return;
      }
      const next = await updateLedger(entries.length, [e]);
      setEntries(next);
      notify(e.kind + " · " + money(e.amount) + " · " + e.ref);
    } catch {
      notify("No se pudo guardar. Recargá para actualizar el historial.");
    }
  }
  const clean = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const matches = (a: Account, extra = "") =>
    clean([a.name, a.delegate, a.id, extra].join(" ")).includes(
      clean(term.trim()),
    );
  const list = all.filter(
    (a) => matches(a) && (status < 0 || status === a.status),
  );
  const rows = people
    ? all
        .flatMap((a) =>
          a.members.map((m) => ({
            a,
            m,
            status: !m.balance
              ? 0
              : a.pending && (!a.pending.member || a.pending.member === m.id)
                ? 3
                : m.balance < a.due / a.players
                  ? 1
                  : a.deadline < 12
                    ? 2
                    : 4,
          })),
        )
        .filter(
          (r) =>
            matches(r.a, r.m.name + " " + r.m.id) &&
            (status < 0 || status === r.status) &&
            (!kind ||
              (kind === "Lista de buena fe"
                ? profile(r.m.id).listed
                : kind === "Fuera de lista"
                  ? !profile(r.m.id).listed
                  : kind === profile(r.m.id).state)),
        )
    : [];
  const movements = home || tx;
  const events = log.filter(
    ({ a, e }) =>
      (period < 0 || a.period === period) &&
      matches(a, e.ref + " " + (e.member || "")) &&
      (!kind || e.kind === kind),
  );
  const count = movements ? events.length : people ? rows.length : list.length;
  return (
    <>
      <header>
        <nav>
          <Logo />
          <strong>Mamis Hockey</strong>
          <small style={{ color: "#bed4c9" }}>/ San Juan</small>
          <div className="links">
            {["Inicio", "Equipos", "Socias", "Cobranzas"].map((name) => (
              <button
                key={name}
                aria-current={screen === name ? "page" : undefined}
                onClick={() => go(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <button className="push" onClick={() => open()}>
            Avisos{" "}
            <b>
              {alerts.filter(({ e }) => !read.includes(e.ref + e.kind)).length}
            </b>
          </button>
          <em className="avatar">S</em>
        </nav>
      </header>
      <main>
        <div className="row">
          <div>
            <h1>{screen}</h1>
            <p className="muted">
              Viernes 12 de marzo de 2027 · Datos de demostración
            </p>
          </div>
          <select
            className="push"
            aria-label="Liquidación"
            value={period}
            onChange={(e) => {
              setPeriod(+e.target.value);
              clear();
            }}
          >
            {billing && <option value={-1}>Todas las liquidaciones</option>}
            {periods.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </div>
        {error && <p role="alert">{error}</p>}
        {(home || billing) && (
          <>
            {" "}
            <section>
              <article>
                <Pitch />
                Recaudado<div id="total">{money(sum.paid)}</div>
                <small>
                  {((100 * sum.paid) / sum.due).toFixed(1).replace(".", ",")} %
                  de {money(sum.due)} previstos
                </small>
                <div id="bar">
                  {parts.map((v, i) => (
                    <i key={i} style={{ flex: v }} />
                  ))}
                </div>
                <div id="legend">
                  {parts.map((v, i) => (
                    <div key={i}>
                      <small>
                        {["Cobrado", "Por vencer", "Vencido", "En revisión"][i]}
                      </small>
                      <b>{money(v)}</b>
                    </div>
                  ))}
                </div>
              </article>
              <aside>
                <h2>Para resolver</h2>
                {[3, 1, 2].map((s, i) => (
                  <button key={s} onClick={() => go("Cobranzas", s)}>
                    <em className={"s" + s}>
                      {all.filter((t) => t.status === s).length}
                    </em>
                    {
                      [
                        "Transferencias a revisar",
                        "Pagos parciales",
                        "Vencidos sin pago",
                      ][i]
                    }
                    <b className="push">→</b>
                  </button>
                ))}
              </aside>
            </section>
          </>
        )}
        {billing && (
          <div className="tabs">
            {["Liquidaciones", "Movimientos"].map((s, i) => (
              <button
                key={s}
                aria-pressed={tx === !!i}
                onClick={() => {
                  clear();
                  setTx(!!i);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="tools">
          <h2>
            {home
              ? "Últimos movimientos"
              : count +
                " " +
                (movements
                  ? "movimientos"
                  : people
                    ? "socias"
                    : teams
                      ? "equipos"
                      : "liquidaciones")}
          </h2>
          {home ? (
            <button
              className="push"
              onClick={() => {
                go("Cobranzas");
                setTx(true);
              }}
            >
              Ver movimientos →
            </button>
          ) : (
            <>
              <input
                type="search"
                className="push"
                aria-label="Buscar"
                placeholder={
                  people
                    ? "Nombre, número o equipo"
                    : movements
                      ? "Equipo, orden o referencia"
                      : "Equipo, delegada u orden"
                }
                value={term}
                onChange={(e) => {
                  setTerm(e.target.value);
                  setLimit(50);
                }}
              />
              {people && (
                <select
                  aria-label="Situación de la socia"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  <option value="">Todo el padrón</option>
                  {[
                    "Alta vigente",
                    "Licencia",
                    "Baja",
                    "Lista de buena fe",
                    "Fuera de lista",
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              )}
              {movements ? (
                <select
                  aria-label="Movimiento"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  <option value="">Todos los movimientos</option>
                  {["Pago", "En revisión", "Conciliado", "Rechazado"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              ) : (
                <select
                  aria-label="Estado"
                  value={status}
                  onChange={(e) => setStatus(+e.target.value)}
                >
                  <option value={-1}>Todos los estados</option>
                  {states.map((s, i) => (
                    <option key={s} value={i}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
              {!people && (
                <button
                  disabled={!count}
                  onClick={() =>
                    movements
                      ? saveCSV(
                          "Orden;Equipo;Concepto;Fecha;Movimiento;Referencia;Socia;Importe",
                          events.map(({ a, e }) =>
                            [
                              a.id,
                              a.name,
                              a.concept,
                              e.time,
                              e.kind,
                              '"' +
                                e.ref
                                  .replace(/"/g, '""')
                                  .replace(/^[=+@-]/, "'$&") +
                                '"',
                              e.member || "",
                              e.amount,
                            ].join(";"),
                          ),
                        )
                      : download(list)
                  }
                >
                  ↓ CSV
                </button>
              )}
            </>
          )}
        </div>
        {teams && (
          <p className="muted">
            Pagaron incluye a quienes completaron la cuota seleccionada. Los
            grupos pueden superponerse.
          </p>
        )}
        <div className="list">
          {teams ? (
            <>
              <div className="squad head">
                <span>Equipo / Delegada</span>
                <span>Lista de buena fe</span>
                <span>Activas</span>
                <span>Pagaron</span>
                <span>De licencia</span>
                <span>Saldo</span>
              </div>
              {list.map((a) => (
                <button className="squad" key={a.id} onClick={() => open(a)}>
                  <span>
                    <b>{a.name}</b>
                    <small>
                      {a.delegate} · {a.players} socias
                    </small>
                  </span>
                  <Counts a={a} />
                  <span>
                    <b>{money(a.balance)}</b>
                    <small>{states[a.status]}</small>
                  </span>
                </button>
              ))}
            </>
          ) : movements ? (
            <>
              <div className="line head">
                <span>Equipo / Referencia</span>
                <span>Concepto</span>
                <span>Fecha</span>
                <span>Importe</span>
                <span>Movimiento</span>
              </div>
              {events.slice(0, home ? 6 : limit).map(({ a, e }) => (
                <button
                  className="line event"
                  key={e.ref + e.kind}
                  onClick={() => open(a, e.member)}
                >
                  <span>
                    <b>{a.name}</b>
                    <small>
                      {e.ref} {e.member && "· #" + e.member}
                    </small>
                  </span>
                  <span>{a.concept}</span>
                  <span>{e.time}</span>
                  <span>
                    <b>{money(e.amount)}</b>
                  </span>
                  <span
                    className={
                      "tag s" +
                      (e.kind === "En revisión"
                        ? 3
                        : e.kind === "Rechazado"
                          ? 2
                          : 0)
                    }
                  >
                    {e.kind}
                  </span>
                  <span>›</span>
                </button>
              ))}
            </>
          ) : (
            <>
              <div className="line head">
                <span>{people ? "Socia / Equipo" : "Equipo / Orden"}</span>
                <span>{people ? "Situación" : "Último movimiento"}</span>
                <span>Cobrado</span>
                <span>Saldo</span>
                <span>Estado</span>
              </div>
              {people
                ? rows.slice(0, limit).map(({ a, m, status }) => (
                    <button
                      className="line"
                      key={m.id}
                      onClick={() => open(a, m.id)}
                    >
                      <span>
                        <b>{m.name}</b>
                        <small>
                          #{m.id} · {a.name}
                        </small>
                        <small className="mobileState">
                          {memberText(m.id)}
                        </small>
                      </span>
                      <span>
                        <Membership id={m.id} />
                      </span>
                      <span>{money(a.due / a.players - m.balance)}</span>
                      <span>
                        <b>{money(m.balance)}</b>
                      </span>
                      <span className={"tag s" + status}>{states[status]}</span>
                      <span>›</span>
                    </button>
                  ))
                : list.map((a) => (
                    <button className="line" key={a.id} onClick={() => open(a)}>
                      <span>
                        <b>{a.name}</b>
                        <small>
                          {a.id + (period < 0 ? " · " + a.concept : "")}
                        </small>
                      </span>
                      <span>{a.time}</span>
                      <span>{money(a.paid)}</span>
                      <span>
                        <b>{money(a.balance)}</b>
                      </span>
                      <span className={"tag s" + a.status}>
                        {states[a.status]}
                      </span>
                      <span>›</span>
                    </button>
                  ))}
            </>
          )}
          {!count && (
            <button onClick={clear}>Sin coincidencias · Limpiar filtros</button>
          )}
          {!home && (people || movements) && count > limit && (
            <button onClick={() => setLimit(limit + 50)}>Mostrar más</button>
          )}
        </div>
        <footer>
          Simulación local · Pesos argentinos · Sin conexión bancaria{" "}
          <button
            disabled={!ready}
            onClick={async () => {
              if (
                confirm(
                  "¿Restablecer la demo para todos los navegadores de este servidor?",
                )
              ) {
                try {
                  setEntries(await updateLedger(entries.length, [], true));
                } catch {
                  warn("Recargá antes de restablecer.");
                  return;
                }
                mark([]);
                clear();
              }
            }}
          >
            Restablecer demo
          </button>
        </footer>
      </main>
      <dialog ref={dialog} aria-label="Detalle" onClose={() => select("")}>
        <div className="row">
          <b>{active?.id || "Últimos avisos"}</b>
          <button onClick={() => dialog.current?.close()}>Cerrar ×</button>
        </div>
        {active ? (
          <Detail
            key={active.id + "-" + member + "-" + active.history.length}
            a={active}
            member={member}
            open={open}
            record={record}
            notice={notice}
            roster={teams}
          />
        ) : (
          <div id="alerts">
            {alerts.map(({ a, e }) => (
              <button
                key={e.ref + e.kind}
                onClick={() => {
                  mark([...read, e.ref + e.kind]);
                  open(a, e.member);
                }}
              >
                {read.includes(e.ref + e.kind) ? "Leído" : "● Nuevo"} · {e.time}
                <br />
                <b>{a.name}</b> · {e.kind} · {money(e.amount)}
              </button>
            ))}
          </div>
        )}
      </dialog>
    </>
  );
}
const labels = ["Lista de buena fe", "Activas", "Pagaron", "De licencia"];
function Counts({ a }: { a: Account }) {
  return (
    <>
      {Object.values(rosterCounts(a.members)).map((value, i) => (
        <span key={labels[i]}>
          <b>{value}</b>
          <small>{labels[i]}</small>
        </span>
      ))}
    </>
  );
}
function memberText(id: number) {
  const { state, listed } = profile(id);
  return (
    (state === "Alta vigente" ? "Activa" : state) +
    " · " +
    (listed ? "En lista de buena fe" : "Fuera de lista")
  );
}
function Membership({ id }: { id: number }) {
  const { state, listed } = profile(id);
  return (
    <>
      {state === "Alta vigente" ? "Activa" : state}
      <small>{listed ? "En lista de buena fe" : "Fuera de lista"}</small>
    </>
  );
}
function Passes({ id, team }: { id: number; team: string }) {
  const history = transfers(id, team);
  return (
    <div className="passes">
      <h3>Historial de pases · {history.length}</h3>
      {history.length === 0 && <small>Sin pases registrados</small>}
      {history.map((p, i) => (
        <div key={p.date} className="row">
          <span>
            {i + 1}. {p.from} → {p.to}
          </span>
          <small>{p.date}</small>
        </div>
      ))}
      <p className={history.length >= 3 ? "s1" : "s0"}>
        {transferReview(history.length)}
      </p>
    </div>
  );
}
function Detail({
  a,
  member,
  open,
  record,
  notice,
  roster,
}: {
  a: Account & { concept: string };
  member?: number;
  open: (a: Account, id?: number) => void;
  record: (e: Entry) => void;
  notice: string;
  roster: boolean;
}) {
  const m = a.members.find((x) => x.id === member),
    due = m ? a.due / a.players : a.due,
    balance = m ? m.balance : a.balance;
  const [amount, setAmount] = useState(String(balance)),
    [copied, copy] = useState(false);
  const msg =
    "Hola, " +
    a.delegate +
    ". El saldo de " +
    a.name +
    " por " +
    a.concept +
    " es de " +
    money(a.balance) +
    ". Vencimiento " +
    a.deadline +
    "/03/2027. Referencia " +
    a.id +
    ". Gracias.";
  const time = () => "12 mar · " + new Date().toTimeString().slice(0, 8);
  const pending = a.pending;
  return (
    <>
      <h2>{m ? m.name : a.name}</h2>
      {m ? (
        <>
          <button onClick={() => open(a)}>← {a.name} · Ver equipo</button>
          <p>{memberText(m.id)}</p>
          <Passes id={m.id} team={a.name} />
        </>
      ) : (
        <div className="counts">
          <Counts a={a} />
        </div>
      )}
      <p>
        {m ? "Socia #" + m.id + " · " : ""}
        {a.delegate} · {a.concept}
      </p>
      <p>
        Vence el {a.deadline}/03/2027 ·{" "}
        {pending &&
        balance > 0 &&
        (!m || !pending.member || pending.member === m.id)
          ? "En revisión"
          : balance === 0
            ? "Al día"
            : balance < due
              ? "Parcial"
              : a.deadline < 12
                ? "Vencido"
                : "Pendiente"}
      </p>
      {[due, due - balance, balance].map((v, i) => (
        <div className="row" key={i}>
          {["Liquidado", "Cobrado", "Saldo"][i]}
          <b>{money(v)}</b>
        </div>
      ))}
      {!m && a.credit > 0 && (
        <p className="s1">Excedente sin aplicar · {money(a.credit)}</p>
      )}
      {notice && (
        <p role="status" className="s4">
          {notice}
        </p>
      )}
      {!m && (
        <details open={roster && !notice}>
          <summary>Plantel · {a.players} socias ↓</summary>
          {a.members.map((x) => (
            <button
              className="row person"
              key={x.id}
              onClick={() => open(a, x.id)}
            >
              <span>
                {x.name} · #{x.id}
                <small>{memberText(x.id)}</small>
                <small>
                  {!x.balance
                    ? "Pagó la cuota"
                    : a.pending &&
                        (!a.pending.member || a.pending.member === x.id)
                      ? "En revisión"
                      : x.balance < a.due / a.players
                        ? "Pago parcial"
                        : "Sin pago"}
                </small>
              </span>
              <b>{money(x.balance)} ›</b>
            </button>
          ))}
        </details>
      )}
      {pending ? (
        <aside>
          <h3>Transferencia en revisión</h3>
          <p>
            {pending.ref} · {money(pending.amount)} ·{" "}
            {pending.member ? "Socia #" + pending.member : "Equipo"}
          </p>
          <p>Recordatorios suspendidos hasta resolver la transferencia.</p>
          {(["Conciliado", "Rechazado"] as const).map((kind) => (
            <button
              key={kind}
              onClick={() => record({ ...pending, kind, time: time() })}
            >
              {kind === "Conciliado"
                ? "Confirmar acreditación"
                : "Rechazar transferencia"}{" "}
              →
            </button>
          ))}
        </aside>
      ) : (
        balance > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              record({
                order: a.id,
                amount: Number(amount),
                member,
                ref: String(data.get("ref")).trim(),
                time: time(),
                kind: data.get("review") ? "En revisión" : "Pago",
              });
            }}
          >
            <h3>Registrar pago</h3>
            <small>
              {m
                ? "Se aplica solo a esta socia."
                : "Reparto en partes iguales entre socias con saldo, hasta cubrir cada deuda."}
            </small>
            <label>
              Importe en pesos
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="1"
                max="999999999"
                required
              />
            </label>
            {Number(amount) > balance && (
              <p className="s1">
                Quedarán {money(Number(amount) - balance)} sin aplicar.
              </p>
            )}
            <label>
              Referencia
              <input
                name="ref"
                required
                maxLength={45}
                placeholder="Ej. TR-001"
              />
            </label>
            <label>
              <input type="checkbox" name="review" /> Dejar transferencia en
              revisión
            </label>
            <button className="primary">Guardar pago simulado</button>
          </form>
        )
      )}
      <h3>Movimientos del equipo</h3>
      {!a.history.length && <p>Sin movimientos</p>}
      {a.history
        .slice()
        .reverse()
        .map((e) => (
          <div className="row" key={e.ref + e.kind}>
            <span>
              {e.kind} · {e.ref}
              <br />
              <small>
                {e.time} · {e.member ? "Socia #" + e.member : "Equipo"}
              </small>
            </span>
            <b>{money(e.amount)}</b>
          </div>
        ))}
      {!m && balance > 0 && !pending && (
        <>
          <h3>Recordatorio</h3>
          <textarea rows={5} readOnly value={msg} />
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(msg);
                copy(true);
              } catch {
                alert("Seleccioná el texto para copiarlo manualmente.");
              }
            }}
          >
            {copied ? "Copiado" : "Copiar mensaje"}
          </button>
        </>
      )}
    </>
  );
}
