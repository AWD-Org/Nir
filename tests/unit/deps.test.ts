import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Dos copias de @firebase/app rompen el acceso ("Component auth has not been registered yet"):
// el acceso se registra en una y la app se inicia con la otra.
describe("dependencias", () => {
  it("hay una sola copia de @firebase/app", () => {
    const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as { packages: Record<string, unknown> };
    const copies = Object.keys(lock.packages).filter((k) => k.endsWith("node_modules/@firebase/app"));
    expect(copies).toEqual(["node_modules/@firebase/app"]);
  });
});
