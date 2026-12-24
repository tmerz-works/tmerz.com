import { CFG } from "./config";
import { smoothNoise } from "./rng";

/**
 * City districts. Each part of the map belongs to one, chosen by
 * low-frequency noise, and the district shapes its streets and buildings.
 */
export type District = "oldtown" | "residential" | "industrial";

export interface DistrictStyle {
  /** Chance of a minor street on a grid edge. */
  minorProb: number;
  /** Chance of a diagonal minor street in a cell. */
  minorDiagProb: number;
  /** How strongly minor streets bend (share of their length). */
  curve: number;
  /** Distance between building slots along a street, in map pixels. */
  buildingSpacing: number;
  /** Building width and height: [min, random extra]. */
  buildingW: [number, number];
  buildingH: [number, number];
  /** Distance of a building from its road: [min, random extra]. */
  buildingOffset: [number, number];
  /** Share of buildings with lit windows at night. */
  litShare: number;
  /** Chance that a park slot stays empty. */
  parkSkip: number;
}

export const DISTRICTS: Record<District, DistrictStyle> = {
  // Dense, winding, small buildings, lots of lights
  oldtown: {
    minorProb: 0.85,
    minorDiagProb: 0.7,
    curve: 0.5,
    buildingSpacing: 14,
    buildingW: [8, 6],
    buildingH: [10, 8],
    buildingOffset: [13, 5],
    litShare: 0.6,
    parkSkip: 0.45,
  },
  // The original look
  residential: {
    minorProb: CFG.minorProb,
    minorDiagProb: CFG.minorDiagProb,
    curve: 0.38,
    buildingSpacing: 21,
    buildingW: [12, 9],
    buildingH: [18, 14],
    buildingOffset: [18, 8],
    litShare: 0.4,
    parkSkip: 0.2,
  },
  // Straight streets, few diagonals, large halls, few parks
  industrial: {
    minorProb: 0.55,
    minorDiagProb: 0.12,
    curve: 0.08,
    buildingSpacing: 38,
    buildingW: [22, 14],
    buildingH: [28, 18],
    buildingOffset: [30, 8],
    litShare: 0.15,
    parkSkip: 0.65,
  },
};

/** Size of a district blob, in map pixels. */
const DISTRICT_SCALE = CFG.gridSize * 4;

export function districtAt(x: number, y: number, salt: number): District {
  const n = smoothNoise(x / DISTRICT_SCALE + 31, y / DISTRICT_SCALE + 57, salt ^ 0x5bd1e995);
  if (n < 0.4) return "industrial";
  if (n > 0.6) return "oldtown";
  return "residential";
}
