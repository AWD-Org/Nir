import { describe, expect, it } from "vitest";
import { nameKey, similarNames } from "@/lib/domain/similar";

describe("nombres parecidos", () => {
  it("ignora acentos, mayúsculas, signos y palabras de relleno", () => {
    expect(nameKey("La Penka del Haragán")).toBe("penkaharagan");
    expect(similarNames("La Penka del Haragán", "Penka Haragan")).toBe(true);
    expect(similarNames("Cantina La Penka del Haragán", "la penka del haragan")).toBe(true);
  });
  it("detecta errores de dedo y nombres contenidos", () => {
    expect(similarNames("La Penka del Haragán", "La Pnka del Haragan")).toBe(true);
    expect(similarNames("El Mezcalito", "Mezcalito Roma")).toBe(true);
  });
  it("no confunde nombres distintos", () => {
    expect(similarNames("Tacos El Güero", "Café Azul")).toBe(false);
    expect(similarNames("Bar Luna", "Bar Lima")).toBe(false);
    expect(similarNames("La Penka", "La Pinta")).toBe(false);
  });
});
