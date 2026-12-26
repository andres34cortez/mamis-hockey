import test from "node:test";
import assert from "node:assert/strict";
import { fixtures, totals, search } from "../app/data.ts";
for (const period of [0, 1])
  test("Conciliación y filtros " + period, () => {
    const list = fixtures(period),
      sum = totals(list);
    assert.equal(new Set(list.map((t) => t.id)).size, 60);
    assert.equal(sum.due, sum.paid + sum.pending + sum.review + sum.late);
    assert.equal(search(list, "fenix", -1).length, 5);
    assert.equal(
      search(list, "", 3).reduce((a, t) => a + t.balance, 0),
      sum.review,
    );
    assert.ok(
      list.every(
        (t) => t.balance >= 0 && Number.isInteger(t.balance / t.players),
      ),
    );
  });

import { account, validate } from "../app/data.ts";
const team = fixtures(0)[3];
const payment = {
  order: team.id,
  ref: "TEST",
  amount: 5000,
  kind: "Pago",
  time: "12 mar",
};
test("Pago individual, reparto posterior y excedente", () => {
  const individual = { ...payment, member: team.firstMember };
  const a = account(team, [individual]);
  assert.equal(a.members[0].balance, 13000);
  assert.equal(a.members[1].balance, 18000);
  const b = account(team, [individual, { ...payment, amount: a.balance - 1 }]);
  assert.equal(b.balance, 1);
  assert.equal(
    b.members.reduce((n, m) => n + m.balance, 0),
    1,
  );
  const c = account(team, [{ ...individual, amount: 20000 }]);
  assert.equal(c.credit, 2000);
  assert.equal(c.paid, 18000);
  assert.equal(c.members[1].balance, 18000);
});
test("Revisión, rechazo y conciliación única", () => {
  const e = { ...payment, kind: "En revisión" };
  const a = account(team, [e]);
  assert.equal(a.paid, 0);
  assert.equal(totals([a]).review, team.due);
  const ok = { ...e, kind: "Conciliado" };
  assert.equal(validate(a, ok, [e]), "");
  const b = account(team, [e, ok]);
  assert.equal(b.paid, 5000);
  assert.ok(validate(b, ok, [e, ok]));
  assert.equal(account(team, [e, { ...e, kind: "Rechazado" }]).status, 2);
});
test("Referencias únicas entre órdenes e importes válidos", () => {
  const a = account(team, []);
  assert.ok(
    validate(a, { ...payment, ref: "test" }, [{ ...payment, order: "otra" }]),
  );
  for (const amount of [0, -1, 0.5, NaN])
    assert.ok(validate(a, { ...payment, amount }, []));
});
test("Una transferencia por vencer en revisión no se cuenta dos veces", () => {
  const t = fixtures(0)[4],
    a = account(t, [{ ...payment, order: t.id, kind: "En revisión" }]);
  assert.equal(totals([a]).pending, 0);
  assert.equal(totals([a]).review, t.due);
});

import { breakdown } from "../app/commission.ts";
test("Una comisión por socia activa, independiente de pagos y órdenes", () => {
  const team = {
    name: "Demo",
    members: [
      { id: 1, active: true },
      { id: 2, active: false },
      { id: 3, active: true },
    ],
  };
  assert.deepEqual(breakdown([team, team], 12550), [
    { name: "Demo", total: 3, active: 2, fee: 25100 },
  ]);
  assert.equal(breakdown([team], null)[0].fee, null);
});
import { membership, validMonth } from "../app/commission.ts";
test("El padrón mensual distingue altas, bajas y licencias", () => {
  const changes = { 1: "Baja", 2: "Licencia", 3: "Alta vigente" };
  assert.deepEqual(
    [1, 2, 3].filter((id) => membership(id, changes) === "Alta vigente"),
    [3],
  );
  assert.equal(membership(1, {}), "Alta vigente");
  assert.ok(validMonth("2027-03"));
  assert.ok(!validMonth("2027-13"));
});

import { profile, rosterCounts } from "../app/commission.ts";
import { transfers, transferReview } from "../app/data.ts";
test("La lista, la actividad y los pagos son independientes", () => {
  const members = [
    { id: 29, balance: 0 },
    { id: 41, balance: 90 },
    { id: 17, balance: 75 },
    { id: 1, balance: 0 },
  ];
  assert.deepEqual(rosterCounts(members), {
    listed: 2,
    active: 2,
    paid: 2,
    leave: 1,
  });
  assert.equal(profile(29).state, "Licencia");
  const before = account(team, []);
  const part = account(team, [{ ...payment, member: team.firstMember }]);
  const full = account(team, [
    { ...payment, member: team.firstMember, amount: team.due / team.players },
  ]);
  assert.deepEqual(rosterCounts(before.members), rosterCounts(part.members));
  assert.deepEqual(rosterCounts(full.members), {
    ...rosterCounts(before.members),
    paid: 1,
  });
});
test("El historial de pases es continuo y termina en el equipo actual", () => {
  for (const t of fixtures(0)) {
    for (const m of account(t, []).members) {
      const log = transfers(m.id, t.name);
      if (log.length) assert.equal(log.at(-1).to, t.name);
      for (let i = 1; i < log.length; i++)
        assert.equal(log[i - 1].to, log[i].from);
    }
  }
  assert.match(transferReview(2), /Puede solicitar/);
  assert.match(transferReview(3), /próximo sería el cuarto/);
  assert.match(transferReview(4), /año sin jugar/);
});
