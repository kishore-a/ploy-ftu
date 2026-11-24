/**
 * Turns saved brand guidelines into CSS variables for published pages, guaranteeing readable contrast
 * and only loading fonts from an allow-list (scraped font names are untrusted input).
 */
import type { Brand } from "@/lib/schemas";

const ALLOWED_FONTS = new Set([
  "Inter", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Raleway", "Nunito", "Work Sans", "DM Sans", "Manrope",
  "Plus Jakarta Sans", "Outfit", "Space Grotesk", "Playfair Display", "Lora", "Merriweather", "Libre Baskerville", "Fraunces",
  "Cormorant Garamond", "EB Garamond", "Source Sans 3", "Rubik", "Karla", "Josefin Sans",
]);
const SYSTEM_SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const readableOn = (bg: string) => (contrastRatio("#111111", bg) >= contrastRatio("#ffffff", bg) ? "#111111" : "#ffffff");

function fontStack(name: string | undefined, used: string[]): string {
  if (name && ALLOWED_FONTS.has(name)) {
    if (!used.includes(name)) used.push(name);
    return `'${name}', ${SYSTEM_SANS}`;
  }
  return SYSTEM_SANS;
}

export type BrandTheme = { vars: Record<string, string>; fonts: string[] };

export function brandTheme(brand: Brand): BrandTheme {
  const bg = brand.colors.background ?? "#ffffff";
  const text = brand.colors.text && contrastRatio(brand.colors.text, bg) >= 4.5 ? brand.colors.text : readableOn(bg);
  const primary = brand.colors.primary;
  const fonts: string[] = [];
  return {
    vars: {
      "--brand-primary": primary,
      "--brand-on-primary": readableOn(primary),
      "--brand-accent": brand.colors.accent ?? brand.colors.secondary ?? primary,
      "--brand-bg": bg,
      "--brand-text": text,
      "--font-heading": fontStack(brand.fonts.heading, fonts),
      "--font-body": fontStack(brand.fonts.body, fonts),
    },
    fonts,
  };
}

export function googleFontsHref(fonts: string[]): string | null {
  if (!fonts.length) return null;
  const families = fonts.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;600;700`).join("&");
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}
