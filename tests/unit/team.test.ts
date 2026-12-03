import { describe, expect, it } from "vitest";
import { can } from "@/lib/domain/team";

describe("permisos del equipo", () => {
  it("el dueño puede todo", () => {
    for (const p of ["menu", "stats", "page", "account", "team"] as const) expect(can("owner", false, p)).toBe(true);
  });
  it("el gerente lleva la carta y ve estadísticas", () => {
    expect(can("manager", false, "menu")).toBe(true);
    expect(can("manager", false, "stats")).toBe(true);
  });
  it("la página solo si el dueño la activa", () => {
    expect(can("manager", false, "page")).toBe(false);
    expect(can("manager", true, "page")).toBe(true);
  });
  it("cuenta y equipo nunca para el gerente", () => {
    expect(can("manager", true, "account")).toBe(false);
    expect(can("manager", true, "team")).toBe(false);
  });
});
