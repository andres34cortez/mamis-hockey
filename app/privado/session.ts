import { cookies } from "next/headers";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { accessKey, read, write } from "../storage";
const digest = (s: string) => createHash("sha256").update(s).digest();
const cookie = "mh_owner";
export async function authorized() {
  const token = (await cookies()).get(cookie)?.value;
  const session = read("session", { expires: 0, id: "" });
  return (
    !!token &&
    session.expires > Date.now() &&
    session.id === digest(token + accessKey()).toString("hex")
  );
}
export async function signIn(form: FormData) {
  const key = accessKey();
  if (
    key.length < 24 ||
    !timingSafeEqual(digest(key), digest(String(form.get("key") || "").trim()))
  )
    return false;
  const token = randomBytes(32).toString("hex");
  write("session", {
    id: digest(token + key).toString("hex"),
    expires: Date.now() + 3600000,
  });
  (await cookies()).set(cookie, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 3600,
    path: "/privado",
  });
  return true;
}
export async function signOut() {
  if (await authorized()) write("session", { id: "", expires: 0 });
  (await cookies()).set(cookie, "", { maxAge: 0, path: "/privado" });
}
