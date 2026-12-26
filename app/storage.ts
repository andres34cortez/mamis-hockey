import { homedir } from "node:os";
import { join } from "node:path";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
} from "node:fs";
const dir = join(homedir(), ".mamis-hockey");
export function read<T>(name: string, fallback: T): T {
  const path = join(dir, name + ".json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback;
}
export function write(name: string, value: unknown) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, name + ".json");
  writeFileSync(path + ".tmp", JSON.stringify(value), { mode: 0o600 });
  renameSync(path + ".tmp", path);
}
export function accessKey() {
  const path = join(dir, "acceso.txt");
  return existsSync(path) ? readFileSync(path, "utf8").trim() : "";
}
