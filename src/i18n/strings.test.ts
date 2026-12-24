import { describe, expect, test } from "vite-plus/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ICONS } from "../content/icons";
import { iconOf, PLACES } from "../content/places";
import { detectLanguage } from "./index";
import { isStringKey, STRINGS } from "./strings";

const root = join(import.meta.dirname, "..", "..");

describe("dictionaries", () => {
  test("German and English have the same keys", () => {
    expect(Object.keys(STRINGS.de).sort()).toEqual(Object.keys(STRINGS.en).sort());
  });

  test("no text is empty or left untranslated by accident", () => {
    for (const lang of ["en", "de"] as const) {
      for (const [key, value] of Object.entries(STRINGS[lang])) {
        expect(value.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
    // Texts that may read the same in both languages (names, loanwords).
    const same = new Set<string>(["list.title", "legend.park", "skill.apps"]);
    const differ = Object.keys(STRINGS.en)
      .filter(isStringKey)
      .filter((k) => !same.has(k) && STRINGS.en[k] === STRINGS.de[k]);
    expect(differ).toEqual([]);
  });

  test("every data-i18n key in index.html exists", () => {
    const html = readFileSync(join(root, "index.html"), "utf8");
    const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]!);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(Object.keys(STRINGS.en)).toContain(k);
  });

  test("UI code has no hard-coded visible English text", () => {
    const dirs = ["src/ui", "src/input"];
    const files = dirs.flatMap((d) =>
      readdirSync(join(root, d))
        .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
        .map((f) => join(root, d, f)),
    );
    files.push(join(root, "src/main.ts"));
    const offenders: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      // Text before a closing tag, and aria-label/title attributes.
      for (const m of src.matchAll(/>\s*([A-Za-z][A-Za-z ,.'!?-]{3,})\s*<\//g)) {
        const text = m[1]!.trim();
        if (text !== "Tobias Merz") offenders.push(`${file}: ${text}`);
      }
      for (const m of src.matchAll(/(?:aria-label|title)="([A-Za-z][^"$]*)"/g)) {
        offenders.push(`${file}: ${m[1]}`);
      }
      // textContent = "literal"
      for (const m of src.matchAll(/textContent\s*=\s*["'`]([A-Za-z][^"'`]*)["'`]/g)) {
        offenders.push(`${file}: ${m[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("language detection", () => {
  test("a stored choice wins", () => {
    expect(detectLanguage("de", ["en-US"])).toBe("de");
    expect(detectLanguage("en", ["de-DE"])).toBe("en");
  });

  test("otherwise the first German or English browser language", () => {
    expect(detectLanguage(null, ["de-DE", "en"])).toBe("de");
    expect(detectLanguage(null, ["de-AT"])).toBe("de");
    expect(detectLanguage(null, ["fr-FR", "de-CH", "en"])).toBe("de");
    expect(detectLanguage(null, ["en-GB", "de"])).toBe("en");
  });

  test("English when neither is preferred or the stored value is junk", () => {
    expect(detectLanguage(null, ["fr-FR", "it"])).toBe("en");
    expect(detectLanguage(null, [])).toBe("en");
    expect(detectLanguage("xx", ["de"])).toBe("de");
  });
});

describe("places", () => {
  test("ids are unique", () => {
    const ids = PLACES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("every place has a title in both languages, a link and an icon", () => {
    for (const p of PLACES) {
      const titles = typeof p.title === "string" ? [p.title] : [p.title.en, p.title.de];
      for (const t of titles) expect(t.trim().length).toBeGreaterThan(0);
      expect(p.url).toMatch(/^(https:\/\/|mailto:)/);
      expect(ICONS).toHaveProperty(iconOf(p));
    }
  });

  test("the social links come from the data model", () => {
    const social = PLACES.filter((p) => p.kind === "social").map((p) => p.id);
    expect(social).toEqual(["email", "github", "linkedin", "xing"]);
  });
});
