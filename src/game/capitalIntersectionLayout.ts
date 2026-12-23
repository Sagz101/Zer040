export interface IntersectionMarkingRect {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface IntersectionDirectionArrow {
  x: number;
  z: number;
  heading: number;
}

export interface CapitalIntersectionLayout {
  zebraCrossings: IntersectionMarkingRect[];
  stopBars: IntersectionMarkingRect[];
  keepClearLines: IntersectionMarkingRect[];
  arrows: IntersectionDirectionArrow[];
  tactilePads: IntersectionMarkingRect[];
}

/** World-space markings for the four-arm Capital Centre signalised crossroads. */
export function getCapitalIntersectionLayout(
  centerX = 0,
  centerZ = 260,
): CapitalIntersectionLayout {
  const zebraCrossings: IntersectionMarkingRect[] = [];
  for (let i = 0; i < 6; i++) {
    const offset = -6 + i * 2.4;
    zebraCrossings.push(
      { x: centerX + offset, z: centerZ - 21, width: 1.05, depth: 3.2 },
      { x: centerX + offset, z: centerZ + 21, width: 1.05, depth: 3.2 },
      { x: centerX - 23, z: centerZ + offset, width: 3.2, depth: 1.05 },
      { x: centerX + 23, z: centerZ + offset, width: 3.2, depth: 1.05 },
    );
  }
  const stopBars: IntersectionMarkingRect[] = [
    { x: centerX, z: centerZ - 27, width: 15.5, depth: 0.48 },
    { x: centerX, z: centerZ + 27, width: 15.5, depth: 0.48 },
    { x: centerX - 29, z: centerZ, width: 0.48, depth: 15.5 },
    { x: centerX + 29, z: centerZ, width: 0.48, depth: 15.5 },
  ];
  const keepClearLines: IntersectionMarkingRect[] = [
    { x: centerX - 8, z: centerZ, width: 0.22, depth: 15 },
    { x: centerX + 8, z: centerZ, width: 0.22, depth: 15 },
    { x: centerX, z: centerZ - 8, width: 15, depth: 0.22 },
    { x: centerX, z: centerZ + 8, width: 15, depth: 0.22 },
  ];
  const arrows: IntersectionDirectionArrow[] = [];
  for (const x of [-5.2, 0, 5.2]) {
    arrows.push(
      { x: centerX + x, z: centerZ - 34, heading: Math.PI },
      { x: centerX + x, z: centerZ + 34, heading: 0 },
    );
  }
  for (const z of [-5, 5]) {
    arrows.push(
      { x: centerX - 31, z: centerZ + z, heading: -Math.PI / 2 },
      { x: centerX + 31, z: centerZ + z, heading: Math.PI / 2 },
    );
  }
  const tactilePads: IntersectionMarkingRect[] = [
    { x: centerX, z: centerZ - 25.5, width: 12.5, depth: 1.15 },
    { x: centerX, z: centerZ + 25.5, width: 12.5, depth: 1.15 },
    { x: centerX - 25.5, z: centerZ, width: 1.15, depth: 12.5 },
    { x: centerX + 25.5, z: centerZ, width: 1.15, depth: 12.5 },
  ];
  return { zebraCrossings, stopBars, keepClearLines, arrows, tactilePads };
}
