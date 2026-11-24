import { describe, expect, it } from "vitest";
import type { Brand } from "@/lib/schemas";
import { brandTheme, contrastRatio, googleFontsHref } from "./theme";

const brand = (colors: Brand["colors"], fonts: Brand["fonts"] = {}): Brand => ({
  businessName: "X", colors, fonts, products: [], sources: {},
});

describe("contrastRatio", () => {
  it("is 21 for black on white", () => {
    expect(Math.round(contrastRatio("#000000", "#ffffff"))).toBe(21);
  });
});

describe("brandTheme", () => {
  it("uses light text on a dark background when the brand text colour is unreadable", () => {
    const t = brandTheme(brand({ primary: "#4f46e5", background: "#111111", text: "#222222" }));
    expect(t.vars["--brand-text"]).toBe("#ffffff");
  });

  it("keeps the brand text colour when it is readable", () => {
    expect(brandTheme(brand({ primary: "#2b1d14", background: "#fbf7f2", text: "#2b1d14" })).vars["--brand-text"]).toBe("#2b1d14");
  });

  it("picks a readable label colour for buttons", () => {
    expect(brandTheme(brand({ primary: "#fde047" })).vars["--brand-on-primary"]).toBe("#111111");
    expect(brandTheme(brand({ primary: "#1e1b4b" })).vars["--brand-on-primary"]).toBe("#ffffff");
  });

  it("allows known Google fonts and falls back to a system stack otherwise", () => {
    const t = brandTheme(brand({ primary: "#000" }, { heading: "Playfair Display", body: "Comic Neue Custom" }));
    expect(t.vars["--font-heading"]).toContain("Playfair Display");
    expect(t.vars["--font-body"]).toContain("system-ui");
    expect(t.fonts).toEqual(["Playfair Display"]);
  });

  it("builds one Google Fonts URL for allowed fonts only", () => {
    expect(googleFontsHref(["Playfair Display", "Inter"])).toBe(
      "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Inter:wght@400;600;700&display=swap",
    );
    expect(googleFontsHref([])).toBeNull();
  });
});
