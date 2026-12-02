import { describe, expect, it } from "vitest";
import { protectedNameProblem } from "@/lib/domain/brands";
import { validateSlug } from "@/lib/domain/slug";

describe("nombres protegidos", () => {
  it.each(["AMOXTLI", "Amoxtli Tech", "amoxtli-web-developers", "Café Nir", "nir"])("bloquea la marca propia %s", (n) => {
    expect(protectedNameProblem(n)).toMatch(/AMOXTLI®/);
  });
  it.each(["McDonald's", "Mc Donalds Centro", "Carl's Jr.", "carls-junior", "BurgerKing", "Starbucks Coyoacán", "Mezontle", "KFC Roma", "Toks"])(
    "bloquea la marca de terceros %s",
    (n) => {
      expect(protectedNameProblem(n)).toMatch(/otra empresa/);
    },
  );
  it.each(["La Penka del Haragán", "Salo's Buffet", "Panir House", "Tokio Ramen", "Café Lumbre", "Tacos Nirvana"])("deja pasar %s", (n) => {
    expect(protectedNameProblem(n)).toBeNull();
  });
  it("también se valida en la dirección", () => {
    expect(validateSlug("mcdonalds-polanco")).toMatch(/otra empresa/);
    expect(validateSlug("la-penka")).toBeNull();
  });
});
