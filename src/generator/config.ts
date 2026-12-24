/** Tuning values for the procedural city. */
export const CFG = {
  gridSize: 150,
  majorSpacing: 3,

  // River (clearances are measured from the bank)
  riverWidth: 26,
  riverRoadClearance: 22,
  riverParallelBuffer: 17,

  // Road density
  majorProb: 0.92,
  minorProb: 0.7,
  minorDiagProb: 0.55,

  // Buildings / parks
  buildingRoadBuffer: 8,
  parkRoadBuffer: 15,

  // Marker placement
  markerPadding: 80,
  markerMinDistance: 180,

  // Map size relative to the viewport
  mapScale: 2,
};
