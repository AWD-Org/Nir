import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { isBot, overLimit } from "@/lib/server/traffic";

describe("tráfico", () => {
  it("reconoce robots y vistas previas, no a celulares reales", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(isBot("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(isBot("Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36")).toBe(false);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isBot(null)).toBe(true);
  });
  it("frena visitas en bucle desde una misma IP", () => {
    let blocked = false;
    for (let i = 0; i < 125; i++) blocked = overLimit("1.2.3.4", "mi-bar", 120);
    expect(blocked).toBe(true);
    expect(overLimit("5.6.7.8", "mi-bar", 120)).toBe(false);
  });
});
