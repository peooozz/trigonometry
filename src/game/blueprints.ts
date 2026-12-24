import type { BeamData, JointData, TerrainSpec } from '../game/types';

export type BlueprintId =
  | 'empty'
  | 'starter-l1-almost'
  | 'starter-l2-flat'
  | 'starter-flat-deck'
  | 'king-post'
  | 'warren-60'
  | 'pratt'
  | 'cable-stayed';

export interface BlueprintSummary {
  id: BlueprintId;
  name: string;
  trigConcept: string;
}

export const BLUEPRINT_LIST: BlueprintSummary[] = [
  { id: 'king-post', name: 'King Post', trigConcept: 'Right Triangle 30°' },
  { id: 'warren-60', name: 'Warren 60°', trigConcept: 'Equilateral sin 60°' },
  { id: 'pratt', name: 'Pratt Truss', trigConcept: '45° Diagonals' },
  { id: 'cable-stayed', name: 'Cable-Stayed', trigConcept: 'Radial Tension' },
  { id: 'empty', name: 'Clear Span', trigConcept: 'Free Build' },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Generates clean, geometrically accurate truss bridges spanning leftAnchor -> rightAnchor.
 */
export function buildBlueprintForSpec(
  id: BlueprintId,
  spec: TerrainSpec
): { joints: JointData[]; beams: BeamData[] } {
  const halfGap = spec.gapWidth * 0.5;
  const leftY = spec.leftAnchorY;
  const rightY = spec.rightAnchorY;

  const leftAnchor: JointData = {
    id: 'anchor-left',
    x: round2(-halfGap),
    y: round2(leftY),
    isAnchor: true,
    support: 'pin',
  };
  const rightAnchor: JointData = {
    id: 'anchor-right',
    x: round2(halfGap),
    y: round2(rightY),
    isAnchor: true,
    support: 'roller',
  };

  if (id === 'empty') {
    return {
      joints: [leftAnchor, rightAnchor],
      beams: [],
    };
  }

  const joints: JointData[] = [leftAnchor];
  const beams: BeamData[] = [];
  let beamCounter = 1;

  const addBeam = (
    a: string,
    b: string,
    material: BeamData['material'],
    isDeck = false
  ) => {
    beams.push({
      id: `b-${beamCounter++}`,
      startJointId: a,
      endJointId: b,
      material,
      isDeck,
    });
  };

  const deckYAt = (t: number) => round2(lerp(leftY, rightY, t));

  if (id === 'starter-l1-almost') {
    const midDeck: JointData = { id: 'j-deck-mid', x: 0, y: deckYAt(0.5) };
    const peak: JointData = { id: 'j-peak', x: 0, y: round2(deckYAt(0.5) + 4.5) };
    joints.push(midDeck, peak, rightAnchor);

    addBeam('anchor-left', 'j-deck-mid', 'wood', true);
    addBeam('j-deck-mid', 'anchor-right', 'wood', true);
    addBeam('anchor-left', 'j-peak', 'wood');
    addBeam('j-deck-mid', 'j-peak', 'wood');
    return { joints, beams };
  }

  if (id === 'starter-l2-flat') {
    const midDeck: JointData = { id: 'j-deck-mid', x: 0, y: deckYAt(0.5) };
    const peak: JointData = { id: 'j-peak', x: 0, y: round2(deckYAt(0.5) + 1.4) };
    joints.push(midDeck, peak, rightAnchor);

    addBeam('anchor-left', 'j-deck-mid', 'wood', true);
    addBeam('j-deck-mid', 'anchor-right', 'wood', true);
    addBeam('anchor-left', 'j-peak', 'wood');
    addBeam('j-peak', 'anchor-right', 'wood');
    addBeam('j-deck-mid', 'j-peak', 'wood');
    return { joints, beams };
  }

  if (id === 'starter-flat-deck') {
    const bays = 4;
    const bayWidth = spec.gapWidth / bays;
    const deckIds: string[] = ['anchor-left'];
    for (let i = 1; i < bays; i++) {
      const t = i / bays;
      const jId = `j-d-${i}`;
      joints.push({ id: jId, x: round2(-halfGap + i * bayWidth), y: deckYAt(t) });
      deckIds.push(jId);
    }
    deckIds.push('anchor-right');
    joints.push(rightAnchor);

    for (let i = 0; i < bays; i++) {
      addBeam(deckIds[i], deckIds[i + 1], 'wood', true);
    }
    return { joints, beams };
  }

  if (id === 'king-post') {
    // 2 bays with a clean 30-degree peak triangle + center vertical king post
    const midDeck: JointData = { id: 'j-deck-mid', x: 0, y: deckYAt(0.5) };
    const rise = round2(halfGap * Math.tan(Math.PI / 6)); // exact 30° from horizontal
    const peak: JointData = { id: 'j-peak', x: 0, y: round2(deckYAt(0.5) + rise) };
    joints.push(midDeck, peak, rightAnchor);

    addBeam('anchor-left', 'j-deck-mid', 'wood', true);
    addBeam('j-deck-mid', 'anchor-right', 'wood', true);
    addBeam('anchor-left', 'j-peak', 'wood');
    addBeam('anchor-right', 'j-peak', 'wood');
    addBeam('j-deck-mid', 'j-peak', 'steel');
    return { joints, beams };
  }

  if (id === 'warren-60') {
    // Equilateral 60° zig-zag truss: bay length = gapWidth / 4, height = bay * sin(60°)
    const bays = 4;
    const bayWidth = spec.gapWidth / bays;
    const height = bayWidth * Math.sin(Math.PI / 3); // exact sin(60°)

    const deckIds: string[] = ['anchor-left'];
    for (let i = 1; i < bays; i++) {
      const t = i / bays;
      const jId = `j-d-${i}`;
      joints.push({ id: jId, x: round2(-halfGap + i * bayWidth), y: deckYAt(t) });
      deckIds.push(jId);
    }
    deckIds.push('anchor-right');
    joints.push(rightAnchor);

    const topIds: string[] = [];
    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) / bays;
      const jId = `j-t-${i}`;
      joints.push({
        id: jId,
        x: round2(-halfGap + (i + 0.5) * bayWidth),
        y: round2(deckYAt(t) + height),
      });
      topIds.push(jId);
    }

    for (let i = 0; i < bays; i++) {
      addBeam(deckIds[i], deckIds[i + 1], 'steel', true);
      addBeam(deckIds[i], topIds[i], 'steel');
      addBeam(topIds[i], deckIds[i + 1], 'steel');
      if (i < bays - 1) {
        addBeam(topIds[i], topIds[i + 1], 'steel');
      }
    }
    return { joints, beams };
  }

  if (id === 'pratt') {
    // 4-bay Pratt Truss with vertical compression posts & inward tension diagonals (~45°)
    const bays = 4;
    const bayWidth = spec.gapWidth / bays;
    const height = round2(Math.min(5.2, Math.max(3.2, bayWidth)));

    const deckIds: string[] = ['anchor-left'];
    for (let i = 1; i < bays; i++) {
      const t = i / bays;
      const jId = `j-d-${i}`;
      joints.push({ id: jId, x: round2(-halfGap + i * bayWidth), y: deckYAt(t) });
      deckIds.push(jId);
    }
    deckIds.push('anchor-right');
    joints.push(rightAnchor);

    const topIds: string[] = [];
    for (let i = 1; i < bays; i++) {
      const t = i / bays;
      const jId = `j-t-${i}`;
      joints.push({
        id: jId,
        x: round2(-halfGap + i * bayWidth),
        y: round2(deckYAt(t) + height),
      });
      topIds.push(jId);
    }

    for (let i = 0; i < bays; i++) {
      addBeam(deckIds[i], deckIds[i + 1], 'steel', true);
    }
    // End portals
    addBeam('anchor-left', topIds[0], 'steel');
    addBeam(topIds[topIds.length - 1], 'anchor-right', 'steel');
    // Top chord & verticals & diagonals sloping toward center
    for (let i = 0; i < topIds.length; i++) {
      addBeam(deckIds[i + 1], topIds[i], 'wood');
      if (i < topIds.length - 1) {
        addBeam(topIds[i], topIds[i + 1], 'steel');
      }
    }
    // Pratt diagonals pointing down toward center
    addBeam(topIds[0], deckIds[2], 'cable');
    addBeam(topIds[2], deckIds[2], 'cable');
    return { joints, beams };
  }

  // cable-stayed (Twin cliff-anchored pylons with fan stay cables & upper portal tie)
  const bays = 4;
  const bayWidth = spec.gapWidth / bays;
  const pylonHeight = round2(Math.max(6.2, spec.gapWidth * 0.35));

  const deckIds: string[] = ['anchor-left'];
  for (let i = 1; i < bays; i++) {
    const t = i / bays;
    const jId = `j-d-${i}`;
    joints.push({ id: jId, x: round2(-halfGap + i * bayWidth), y: deckYAt(t) });
    deckIds.push(jId);
  }
  deckIds.push('anchor-right');
  joints.push(rightAnchor);

  const towerLeft: JointData = {
    id: 'j-tower-left',
    x: round2(-halfGap),
    y: round2(leftY + pylonHeight),
  };
  const towerRight: JointData = {
    id: 'j-tower-right',
    x: round2(halfGap),
    y: round2(rightY + pylonHeight),
  };
  joints.push(towerLeft, towerRight);

  for (let i = 0; i < bays; i++) {
    addBeam(deckIds[i], deckIds[i + 1], 'steel', true);
  }
  // Vertical compression pylons on both abutments + top compression tie
  addBeam('anchor-left', 'j-tower-left', 'steel');
  addBeam('anchor-right', 'j-tower-right', 'steel');
  addBeam('j-tower-left', 'j-tower-right', 'steel');

  // Fanning tension stay cables
  addBeam('j-tower-left', deckIds[1], 'cable');
  addBeam('j-tower-left', deckIds[2], 'cable');
  addBeam('j-tower-right', deckIds[2], 'cable');
  addBeam('j-tower-right', deckIds[3], 'cable');

  return { joints, beams };
}
