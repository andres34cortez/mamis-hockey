"use server";
import { redirect } from "next/navigation";
import { signIn, signOut, authorized } from "./session";
import { validMonth, statuses } from "../commission";
import { fixtures } from "../data";
import { read, write } from "../storage";
export async function login(form: FormData) {
  if (await signIn(form)) redirect("/privado");
  redirect("/privado?error=1");
}
export async function logout() {
  await signOut();
  redirect("/privado");
}
export async function saveRate(form: FormData) {
  if (!(await authorized())) redirect("/privado");
  const month = form.get("month");
  if (!validMonth(month)) redirect("/privado");
  const amount = String(form.get("rate") || "");
  if (!/^\d{1,8}([.]\d{1,2})?$/.test(amount)) redirect("/privado?error=1");
  write("rate-" + month, Math.round(Number(amount) * 100));
  redirect("/privado?month=" + month);
}
export async function saveRoster(form: FormData) {
  if (!(await authorized())) redirect("/privado");
  const team = fixtures(0).find((t) => t.id === form.get("team"));
  if (!team) redirect("/privado");
  const month = form.get("month");
  if (!validMonth(month)) redirect("/privado");
  const changes = read<Record<number, string>>("roster-" + month, {});
  for (let i = team.firstMember; i < team.firstMember + team.players; i++) {
    const state = String(form.get("member-" + i));
    if (!statuses.includes(state)) redirect("/privado");
    changes[i] = state;
  }
  write("roster-" + month, changes);
  redirect(
    "/privado?view=padron&month=" + month + "&team=" + team.id + "&saved=1",
  );
}
