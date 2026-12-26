import { membership, statuses, validMonth } from "../commission";
import { Logo, Pitch } from "../Marks";
import { account, fixtures, periods, money, type Entry, totals } from "../data";
import { breakdown } from "../commission";
import { read } from "../storage";
import { authorized } from "./session";
import { login, logout, saveRate, saveRoster } from "./actions";
import "./private.css";
export const metadata = {
  title: "Panel privado",
  robots: { index: false, follow: false },
};
const price = (n: number | null) =>
  n === null
    ? "Sin configurar"
    : (n / 100).toLocaleString("es-AR", { style: "currency", currency: "ARS" });
export default async function Private({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams;
  if (!(await authorized()))
    return (
      <main className="owner">
        <aside className="gate">
          <Logo />
          <h1>Acceso privado</h1>
          <p className="muted">Ingresá tu clave personal para continuar.</p>
          <form action={login}>
            <label>
              Clave de acceso
              <input
                required
                autoComplete="current-password"
                type="password"
                name="key"
              />
            </label>
            {q.error && <p role="alert">Clave incorrecta.</p>}
            <button className="primary">Ingresar</button>
          </form>
        </aside>
      </main>
    );
  const entries = read<Entry[]>("demo", []);
  const month = validMonth(q.month) ? q.month : "2027-03";
  const hidden = <input type="hidden" name="month" value={month} />;
  const rate = read<number | null>("rate-" + month, null);
  const accounts = periods.flatMap((concept, i) =>
    fixtures(i).map((t) => ({ ...account(t, entries), concept })),
  );
  const changes = read<Record<number, string>>("roster-" + month, {});
  const roster = q.view === "padron";
  const current =
    accounts.find((a) => a.id === q.team && a.concept === periods[0]) ||
    accounts[0];
  const teams = breakdown(
    accounts.map((a) => ({
      name: a.name,
      members: a.members.map((m) => ({
        id: m.id,
        active: membership(m.id, changes) === "Alta vigente",
      })),
    })),
    rate,
  );
  const active = teams.reduce((n, t) => n + t.active, 0);
  const sum = totals(accounts);
  const moves = q.view === "movimientos";
  const events = accounts
    .flatMap((a) => a.history.map((e) => ({ a, e })))
    .sort(
      (x, y) =>
        entries.indexOf(y.e) - entries.indexOf(x.e) ||
        y.e.time.localeCompare(x.e.time, "es", { numeric: true }),
    );
  const filtered = events.filter(
    ({ a, e }) =>
      (!q.team || q.team === a.name) &&
      (!q.kind || e.kind === q.kind) &&
      (!q.concept || a.concept === q.concept),
  );
  return (
    <>
      <header>
        <nav>
          <Logo />
          <strong>Mi panel</strong>
          <small style={{ color: "#bed4c9" }}>Acceso privado</small>
          <form
            className="push"
            style={{ padding: 0, margin: 0, background: "none" }}
            action={logout}
          >
            <button>Cerrar sesión</button>
          </form>
        </nav>
      </header>
      <main className="owner">
        <h1>Mi comisión mensual</h1>
        <form className="controls" method="get">
          <input
            aria-label="Mes de comisión"
            type="month"
            name="month"
            defaultValue={month}
            required
          />
          <button>Ver mes</button>
        </form>
        <section>
          <article>
            <Pitch />
            <h2>Comisión estimada · {month.split("-").reverse().join("/")}</h2>
            <div id="total">{price(rate === null ? null : rate * active)}</div>
            <p>
              {active.toLocaleString("es-AR")} jugadoras activas{" "}
              {rate !== null && " × " + price(rate)}
            </p>
            <small>
              Se cuenta cada número de socia una vez, independientemente de los
              pagos.
            </small>
          </article>
          <aside>
            <h2>Tarifa por jugadora activa</h2>
            <form className="controls" action={saveRate} key={month}>
              {hidden}
              <input
                aria-label="Tarifa en pesos"
                name="rate"
                type="number"
                min="0"
                max="99999999.99"
                step="0.01"
                placeholder="Importe en pesos"
                defaultValue={rate === null ? "" : rate / 100}
                required
              />
              <button className="primary">Guardar tarifa</button>
            </form>
            {q.error && <p role="alert">Revisá el importe.</p>}
            <small>
              La tarifa es privada. Se aplica al padrón actual de la demo. Podés
              ajustar el padrón de cada mes. Solo cuentan las altas vigentes,
              sin baja ni licencia.
            </small>
          </aside>
        </section>
        <h2>Institución · Movimientos de marzo de 2027</h2>
        <div className="metrics">
          {[
            ["Recaudado", money(sum.paid)],
            ["Saldo total", money(sum.due - sum.paid)],
            [
              "Transferencias en revisión",
              money(accounts.reduce((n, a) => n + (a.pending?.amount || 0), 0)),
            ],
            ["Excedentes", money(accounts.reduce((n, a) => n + a.credit, 0))],
          ].map(([title, value]) => (
            <aside key={title}>
              <small>{title}</small>
              <h2>{value}</h2>
            </aside>
          ))}
        </div>
        <div className="tabs">
          <a
            aria-current={!moves && !roster ? "page" : undefined}
            href={"/privado?month=" + month}
          >
            Por equipo
          </a>
          <a
            aria-current={roster ? "page" : undefined}
            href={"/privado?view=padron&month=" + month}
          >
            Padrón
          </a>
          <a
            aria-current={moves ? "page" : undefined}
            href={"/privado?view=movimientos&month=" + month}
          >
            Movimientos
          </a>
        </div>
        {roster ? (
          <aside>
            <h2>Jugadoras activas</h2>
            <p>
              Indicá el estado de cada socia en el mes seleccionado. Este ajuste
              privado no modifica las deudas ni la habilitación deportiva.
            </p>
            <form className="controls" method="get">
              {hidden}
              <input type="hidden" name="view" value="padron" />
              <select name="team" aria-label="Equipo" defaultValue={current.id}>
                {fixtures(0).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button>Ver plantel</button>
            </form>
            <form action={saveRoster} key={month + current.id}>
              {hidden}
              <input type="hidden" name="team" value={current.id} />
              <h3>{current.name}</h3>
              {q.saved && <p role="status">Padrón actualizado</p>}
              {current.members.map((m) => (
                <label className="row" key={m.id}>
                  <span>
                    {m.name} · #{m.id}
                  </span>
                  <select
                    className="push"
                    name={"member-" + m.id}
                    defaultValue={membership(m.id, changes)}
                  >
                    {statuses.map((state) => (
                      <option key={state}>{state}</option>
                    ))}
                  </select>
                </label>
              ))}
              <button className="primary">Guardar plantel</button>
            </form>
          </aside>
        ) : moves ? (
          <>
            <form method="get" className="controls">
              {hidden}
              <input type="hidden" name="view" value="movimientos" />
              {[
                ["team", "Todos los equipos", teams.map((t) => t.name)],
                ["concept", "Todos los conceptos", periods],
                [
                  "kind",
                  "Todos los movimientos",
                  ["Pago", "En revisión", "Conciliado", "Rechazado"],
                ],
              ].map(([name, label, options]: [string, string, string[]]) => (
                <select
                  aria-label={label}
                  key={name}
                  name={name}
                  defaultValue={q[name] || ""}
                >
                  <option value="">{label}</option>
                  {options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ))}
              <button className="primary">Filtrar</button>
            </form>
            <p>
              {filtered.length} movimientos · Los pagos no generan comisiones
              adicionales.
            </p>
            <div className="list">
              {filtered.map(({ a, e }) => (
                <div className="line" key={e.ref + e.kind}>
                  <span>
                    <b>{a.name}</b>
                    <small>
                      {e.ref} {e.member && "· #" + e.member}
                    </small>
                  </span>
                  <span>
                    {a.concept}
                    <small>{e.time}</small>
                  </span>
                  <span>{e.kind}</span>
                  <span>
                    <b>{money(e.amount)}</b>
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="list">
            <div className="line head">
              <span>Equipo</span>
              <span>Jugadoras activas</span>
              <span>Por jugadora</span>
              <span>Comisión estimada</span>
            </div>
            {teams.map((t) => (
              <div key={t.name} className="line">
                <span>
                  <b>{t.name}</b>
                </span>
                <span>{t.active} activas</span>
                <span>
                  {price(rate)}
                  <small>Por jugadora</small>
                </span>
                <span>
                  <b>{price(t.fee)}</b>
                  <small>Comisión</small>
                </span>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
