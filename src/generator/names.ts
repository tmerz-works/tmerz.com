import type { District } from "./districts";
import type { Rng } from "./rng";

/**
 * Made-up, seed-dependent place names in the style of a German town map.
 * Every name is used at most once per map.
 */
const STEMS = [
  "Linden",
  "Eichen",
  "Mühlen",
  "Brunnen",
  "Rosen",
  "Kirch",
  "Burg",
  "Sonnen",
  "Wald",
  "Berg",
  "Garten",
  "Fischer",
  "Weber",
  "Schmiede",
  "Kastanien",
  "Ahorn",
  "Birken",
  "Markt",
  "Brücken",
  "Tannen",
  "Schiller",
  "Goethe",
  "Uhland",
  "Mörike",
  "Kepler",
  "Bahnhof",
  "Hafen",
  "Schloss",
  "Kloster",
  "Weiden",
  "Erlen",
  "Hirsch",
  "Falken",
  "Lerchen",
  "Amsel",
  "Wiesen",
  "Feld",
  "Quellen",
  "Stein",
  "Hammer",
  "Kronen",
  "Adler",
  "Salz",
  "Wein",
  "Ulmen",
  "Pappel",
  "Holunder",
  "Hopfen",
];

const STREET_SUFFIX = ["straße", "straße", "straße", "weg", "allee"];
const LANE_SUFFIX = ["gasse", "gasse", "straße"];
const RESIDENTIAL_SUFFIX = ["feld", "heim", "au", "hausen", "hof", "dorf"];

const RIVERS = ["Ahre", "Lune", "Nette", "Selke", "Orla", "Ilse", "Wipper", "Ure", "Elsa", "Brenz"];

export class Namer {
  private readonly used = new Set<string>();

  private readonly rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  private pick<T>(list: T[]): T {
    // Callers only pass the non-empty name lists above.
    return list[Math.floor(this.rng() * list.length)]!;
  }

  private stem(): string {
    for (let i = 0; i < 40; i++) {
      const s = this.pick(STEMS);
      if (!this.used.has(s)) {
        this.used.add(s);
        return s;
      }
    }
    // All stems taken (huge map): fall back to numbered names.
    const s = `${this.pick(STEMS)} ${this.used.size}`;
    this.used.add(s);
    return s;
  }

  street(district: District): string {
    return this.stem() + this.pick(district === "oldtown" ? LANE_SUFFIX : STREET_SUFFIX);
  }

  ring(): string {
    return `${this.stem()}ring`;
  }

  river(): string {
    return this.pick(RIVERS);
  }

  district(district: District, isCentre: boolean): string {
    if (isCentre) return "Altstadt";
    if (district === "oldtown") return `${this.stem()}viertel`;
    if (district === "industrial") return `Gewerbegebiet ${this.stem()}`;
    return this.stem() + this.pick(RESIDENTIAL_SUFFIX);
  }
}
