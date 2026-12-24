import type { BlueprintId } from './blueprints';
import type { BeamMaterialId, WorldId } from './types';
import type { VehicleType } from './vehicles';
import type { AngleUnit } from '../utils/equationBridge';

export type LevelTier = 'Tutorial' | 'Basic' | 'Intermediate' | 'Advance';

export type BlankSlotKind = 'height' | 'trig' | 'angle';

export interface PuzzleChip {
  value: string;
  label: string;
  kind: BlankSlotKind;
  bgColor: string;
  textColor?: string;
}

export interface EquationPuzzlePartSlot {
  slotId: string;
  kind: BlankSlotKind;
  placeholder: string;
}

export interface EquationPuzzleConfig {
  parts: (string | EquationPuzzlePartSlot)[];
  formulaTemplate: string; // uses {slotId} placeholders so it stays pure serializable data
  solutionValues: Record<string, string>;
  chips: PuzzleChip[];
}

export interface GameLevel {
  id: string;
  number: number; // 0 = Tutorial, 1..10 = Main Levels
  title: string;
  tierLabel: LevelTier;
  classTag: string;
  worldId: WorldId;
  gapWidth: number;
  rightOffsetY: number;
  budgetINR: number;
  vehicleType: VehicleType;
  starterBlueprint: BlueprintId;
  goalLine: string;
  trigFormulaLabel: string;
  trigFormulaLatex: string;
  exactEquation: string;
  exactEquationUnit: AngleUnit;
  exactEquationBays: number;
  exactEquationMaterial: BeamMaterialId;
  voiceTip: string;
  puzzle?: EquationPuzzleConfig;
}

export const GAME_LEVELS: GameLevel[] = [
  {
    id: 'tutorial',
    number: 0,
    title: 'How to Play (Tutorial)',
    tierLabel: 'Tutorial',
    classTag: 'Start Here',
    worldId: 'foothills',
    gapWidth: 12,
    rightOffsetY: 0,
    budgetINR: 1500,
    vehicleType: 'car',
    starterBlueprint: 'empty',
    goalLine: 'Follow the 4 easy steps to build a triangle bridge and drive the Car across.',
    trigFormulaLabel: 'Basic Triangle',
    trigFormulaLatex: 'P = H\\sin\\theta,\\quad B = H\\cos\\theta',
    exactEquation: '4 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'Welcome to SpanMaster! Here is how to play: Step 1, draw a flat road deck from the left cliff to the right cliff, or click Draw Road above. Step 2, add triangles above the road or use the Equation Box. Step 3, drag the peak to see angle theta, then hit Drive!',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'Height' },
        '×',
        { slotId: 'fn', kind: 'trig', placeholder: 'sin/cos' },
        '(',
        { slotId: 'k', kind: 'angle', placeholder: 'Angle' },
        '· t )',
      ],
      formulaTemplate: '{a} * {fn}({k} * t)',
      solutionValues: { a: '4', fn: 'sin', k: '180' },
      chips: [
        { value: '1.5', label: '1.5', kind: 'height', bgColor: '#E05A47' },
        { value: '4', label: '4', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
        { value: 'cos', label: 'cos', kind: 'trig', bgColor: '#8B5CF6' },
        { value: '90', label: '90°', kind: 'angle', bgColor: '#0D9488' },
        { value: '180', label: '180°', kind: 'angle', bgColor: '#2E9E78' },
      ],
    },
  },
  // BASIC LEVELS (1–3): Ultra-simple step-by-step ramp for kids
  {
    id: 'level-1',
    number: 1,
    title: 'Triangle Tent Bridge',
    tierLabel: 'Basic',
    classTag: 'Class 9',
    worldId: 'foothills',
    gapWidth: 12,
    rightOffsetY: 0,
    budgetINR: 1500,
    vehicleType: 'car',
    starterBlueprint: 'starter-l1-almost',
    goalLine: 'Connect 1 missing beam OR build the 4.5 m right-triangle tent!',
    trigFormulaLabel: 'Right Triangle Tent',
    trigFormulaLatex: 'y = 4.5\\,(1 - |2t - 1|)',
    exactEquation: '4.5 * (1 - abs(2 * t - 1))',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'Level 1 is easy! Connect the top peak to the right cliff anchor, or drag 4.5 into the triangle tent formula in the Equation Box!',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'Height' },
        '× (1 − |2t − 1|)',
      ],
      formulaTemplate: '{a} * (1 - abs(2 * t - 1))',
      solutionValues: { a: '4.5' },
      chips: [
        { value: '1.5', label: '1.5', kind: 'height', bgColor: '#E05A47' },
        { value: '4.5', label: '4.5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: '6.5', label: '6.5', kind: 'height', bgColor: '#F59E0B', textColor: '#14171C' },
      ],
    },
  },
  {
    id: 'level-2',
    number: 2,
    title: 'Uphill Tangent Spire',
    tierLabel: 'Basic',
    classTag: 'Class 9–10',
    worldId: 'foothills',
    gapWidth: 14,
    rightOffsetY: 1.5,
    budgetINR: 1850,
    vehicleType: 'car',
    starterBlueprint: 'starter-l2-flat',
    goalLine: 'Climb +1.5 m uphill! Raise the peak or use tan 45° = 1.',
    trigFormulaLabel: 'Tangent Spire',
    trigFormulaLatex: 'y = 7.5\\tan(45^\\circ(1 - |2t - 1|))',
    exactEquation: '7.5 * tan(45 * (1 - abs(2 * t - 1)))',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'When a peak is too flat, forces spike! Drag the peak higher or use 7.5 and tangent 45 degrees so tan 45 equals 1 and reaches 7.5 meters tall up the slope!',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'Height' },
        '× tan(',
        { slotId: 'k', kind: 'angle', placeholder: 'Angle' },
        '· (1 − |2t − 1|))',
      ],
      formulaTemplate: '{a} * tan({k} * (1 - abs(2 * t - 1)))',
      solutionValues: { a: '7.5', k: '45' },
      chips: [
        { value: '2', label: '2', kind: 'height', bgColor: '#E05A47' },
        { value: '7.5', label: '7.5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: '20', label: '20°', kind: 'angle', bgColor: '#0D9488' },
        { value: '45', label: '45°', kind: 'angle', bgColor: '#2E9E78' },
      ],
    },
  },
  {
    id: 'level-3',
    number: 3,
    title: 'Downhill Cosine Bell',
    tierLabel: 'Basic',
    classTag: 'Class 10',
    worldId: 'foothills',
    gapWidth: 16,
    rightOffsetY: -1.5,
    budgetINR: 2150,
    vehicleType: 'car',
    starterBlueprint: 'starter-flat-deck',
    goalLine: 'Descend -1.5 m across the valley with shifted cosine 1 − cos(360°t).',
    trigFormulaLabel: 'Cosine Bell Arch',
    trigFormulaLatex: 'y = 3\\,(1 - \\cos(360^\\circ t))',
    exactEquation: '3 * (1 - cos(360 * t))',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'Now the right cliff drops downhill! Use shifted cosine: 3 times 1 minus cosine 360t curves smoothly from zero on both cliffs up to a 6 meter bell arch.',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'Amp' },
        '× (1 −',
        { slotId: 'fn', kind: 'trig', placeholder: 'Trig' },
        '(',
        { slotId: 'k', kind: 'angle', placeholder: 'Angle' },
        '· t ))',
      ],
      formulaTemplate: '{a} * (1 - {fn}({k} * t))',
      solutionValues: { a: '3', fn: 'cos', k: '360' },
      chips: [
        { value: '1', label: '1', kind: 'height', bgColor: '#E05A47' },
        { value: '3', label: '3', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: 'cos', label: 'cos', kind: 'trig', bgColor: '#8B5CF6' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
        { value: '180', label: '180°', kind: 'angle', bgColor: '#0D9488' },
        { value: '360', label: '360°', kind: 'angle', bgColor: '#2E9E78' },
      ],
    },
  },
  // INTERMEDIATE LEVELS (4–7): Inverted belly, sqrt(sin) bowstring, Twin-Pylon M-bridge, Twin Harmonics
  {
    id: 'level-4',
    number: 4,
    title: 'Under-Arch Creek',
    tierLabel: 'Intermediate',
    classTag: 'Class 10',
    worldId: 'foothills',
    gapWidth: 16,
    rightOffsetY: 0,
    budgetINR: 2100,
    vehicleType: 'car',
    starterBlueprint: 'starter-flat-deck',
    goalLine: 'Support the deck from BELOW with negative sine y = -4.5·sin(180°t).',
    trigFormulaLabel: 'Underslung Arch',
    trigFormulaLatex: 'y = -4.5\\sin(180^\\circ t)',
    exactEquation: '-4.5 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'Bridges can hang strong trusses underneath the road too! Drag minus 4.5 and sine into the blanks to cradle the bridge from below.',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'Depth' },
        '×',
        { slotId: 'fn', kind: 'trig', placeholder: 'Trig' },
        '(180 · t)',
      ],
      formulaTemplate: '{a} * {fn}(180 * t)',
      solutionValues: { a: '-4.5', fn: 'sin' },
      chips: [
        { value: '-4.5', label: '-4.5', kind: 'height', bgColor: '#E05A47' },
        { value: '-1.5', label: '-1.5', kind: 'height', bgColor: '#EA7326' },
        { value: '4.5', label: '+4.5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
        { value: 'cos', label: 'cos', kind: 'trig', bgColor: '#8B5CF6' },
      ],
    },
  },
  {
    id: 'level-5',
    number: 5,
    title: 'Elliptical Steel Span',
    tierLabel: 'Intermediate',
    classTag: 'Class 10–11',
    worldId: 'river-gorge',
    gapWidth: 18,
    rightOffsetY: 0,
    budgetINR: 3200,
    vehicleType: 'truck',
    starterBlueprint: 'king-post',
    goalLine: 'Upgrade to Steel or form a steep √sin(180°t) elliptical bowstring for the Truck!',
    trigFormulaLabel: 'Elliptical Bowstring',
    trigFormulaLatex: 'y = 5.5\\sqrt{\\sin(180^\\circ t)}',
    exactEquation: '5.5 * sqrt(sin(180 * t))',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'steel',
    voiceTip:
      'Taking the square root of sine raises steep shoulders right at both cliffs to carry our heavy Cargo Truck! Drag 5.5, square root, and 180 degrees.',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'Height' },
        '×',
        { slotId: 'fn', kind: 'trig', placeholder: 'fn' },
        '(sin(',
        { slotId: 'k', kind: 'angle', placeholder: 'Angle' },
        '· t ))',
      ],
      formulaTemplate: '{a} * {fn}(sin({k} * t))',
      solutionValues: { a: '5.5', fn: 'sqrt', k: '180' },
      chips: [
        { value: '2', label: '2', kind: 'height', bgColor: '#E05A47' },
        { value: '5.5', label: '5.5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: 'sqrt', label: '√', kind: 'trig', bgColor: '#8B5CF6' },
        { value: 'abs', label: '|x|', kind: 'trig', bgColor: '#3B7DD8' },
        { value: '90', label: '90°', kind: 'angle', bgColor: '#0D9488' },
        { value: '180', label: '180°', kind: 'angle', bgColor: '#2E9E78' },
      ],
    },
  },
  {
    id: 'level-6',
    number: 6,
    title: 'Twin-Pylon Canyon Drop',
    tierLabel: 'Intermediate',
    classTag: 'Class 11',
    worldId: 'river-gorge',
    gapWidth: 22,
    rightOffsetY: -2.0,
    budgetINR: 4400,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Cross 22 m downhill (-2.0 m) using twin cliff pylons |cos| + sin!',
    trigFormulaLabel: 'Twin-Pylon Portal',
    trigFormulaLatex: 'y = 5.5\\,|\\cos(180^\\circ t)| + 3\\sin(180^\\circ t)',
    exactEquation: '5.5 * abs(cos(180 * t)) + 3 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'steel',
    voiceTip:
      'Cosine equals 1 at both cliff edges! Using 5.5 absolute cosine builds tall steel pylon towers right above both cliffs across this 22 meter canyon drop!',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'Tower' },
        '× |',
        { slotId: 'fn1', kind: 'trig', placeholder: 'fn1' },
        '(180·t)| +',
        { slotId: 'b', kind: 'height', placeholder: 'Mid' },
        '×',
        { slotId: 'fn2', kind: 'trig', placeholder: 'fn2' },
        '(180·t)',
      ],
      formulaTemplate: '{a} * abs({fn1}(180 * t)) + {b} * {fn2}(180 * t)',
      solutionValues: { a: '5.5', fn1: 'cos', b: '3', fn2: 'sin' },
      chips: [
        { value: '1.5', label: '1.5', kind: 'height', bgColor: '#E05A47' },
        { value: '5.5', label: '5.5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: '3', label: '3', kind: 'height', bgColor: '#F59E0B', textColor: '#14171C' },
        { value: 'cos', label: 'cos', kind: 'trig', bgColor: '#8B5CF6' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
      ],
    },
  },
  {
    id: 'level-7',
    number: 7,
    title: 'Twin-Harmonic Gorge',
    tierLabel: 'Intermediate',
    classTag: 'Class 11',
    worldId: 'river-gorge',
    gapWidth: 24,
    rightOffsetY: 1.5,
    budgetINR: 5800,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Climb +1.5 m across 24 m with a dual-harmonic steel arch.',
    trigFormulaLabel: 'Compound Harmonics',
    trigFormulaLatex: 'y = 5\\,|\\sin(360^\\circ t)| + 4.5\\sin(180^\\circ t)',
    exactEquation: '5 * abs(sin(360 * t)) + 4.5 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 6,
    exactEquationMaterial: 'steel',
    voiceTip:
      'Welcome to the 24 meter Narmada Gorge! Combine two waves: drag 5, 360 degrees, 4.5, and sine so the twin-arch truss stays tall and strong across the middle!',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'A' },
        '× |sin(',
        { slotId: 'k1', kind: 'angle', placeholder: 'ω' },
        '·t)| +',
        { slotId: 'b', kind: 'height', placeholder: 'B' },
        '×',
        { slotId: 'fn2', kind: 'trig', placeholder: 'fn' },
        '(180·t)',
      ],
      formulaTemplate: '{a} * abs(sin({k1} * t)) + {b} * {fn2}(180 * t)',
      solutionValues: { a: '5', k1: '360', b: '4.5', fn2: 'sin' },
      chips: [
        { value: '1.5', label: '1.5', kind: 'height', bgColor: '#E05A47' },
        { value: '5', label: '5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: '4.5', label: '4.5', kind: 'height', bgColor: '#F59E0B', textColor: '#14171C' },
        { value: '360', label: '360°', kind: 'angle', bgColor: '#2E9E78' },
        { value: '180', label: '180°', kind: 'angle', bgColor: '#0D9488' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
        { value: 'cos', label: 'cos', kind: 'trig', bgColor: '#8B5CF6' },
      ],
    },
  },
  // ADVANCE LEVELS (8–10): Big maps (28m -> 36m), compound identities, Radians, heavy Cargo Truck
  {
    id: 'level-8',
    number: 8,
    title: 'Himalayan 28m Ascent',
    tierLabel: 'Advance',
    classTag: 'Class 11–12',
    worldId: 'mountain-pass',
    gapWidth: 28,
    rightOffsetY: 3.5,
    budgetINR: 6800,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Climb +3.5 m up alpine cliffs using the 1 − cos half-angle arch.',
    trigFormulaLabel: 'Half-Angle Identity',
    trigFormulaLatex: 'y = 7.5\\sin(180^\\circ t) + 1.5(1 - \\cos 360^\\circ t)',
    exactEquation: '7.5 * sin(180 * t) + 1.5 * (1 - cos(360 * t))',
    exactEquationUnit: 'deg',
    exactEquationBays: 6,
    exactEquationMaterial: 'steel',
    voiceTip:
      'Span this steep 28 meter Himalayan ascent! Combine 7.5 sine with 1.5 times 1 minus cosine 360t to build a towering alpine steel arch.',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'A' },
        '×',
        { slotId: 'fn1', kind: 'trig', placeholder: 'fn' },
        '(180·t) +',
        { slotId: 'b', kind: 'height', placeholder: 'B' },
        '× (1 − cos(',
        { slotId: 'k2', kind: 'angle', placeholder: 'ω' },
        '·t))',
      ],
      formulaTemplate: '{a} * {fn1}(180 * t) + {b} * (1 - cos({k2} * t))',
      solutionValues: { a: '7.5', fn1: 'sin', b: '1.5', k2: '360' },
      chips: [
        { value: '3', label: '3', kind: 'height', bgColor: '#E05A47' },
        { value: '7.5', label: '7.5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: '1.5', label: '1.5', kind: 'height', bgColor: '#F59E0B', textColor: '#14171C' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
        { value: 'tan', label: 'tan', kind: 'trig', bgColor: '#EC4899' },
        { value: '180', label: '180°', kind: 'angle', bgColor: '#0D9488' },
        { value: '360', label: '360°', kind: 'angle', bgColor: '#2E9E78' },
      ],
    },
  },
  {
    id: 'level-9',
    number: 9,
    title: '32m Radian Estuary',
    tierLabel: 'Advance',
    classTag: 'Class 12',
    worldId: 'storm-coast',
    gapWidth: 32,
    rightOffsetY: -2.0,
    budgetINR: 8200,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Descend -2.0 m across 32 m of monsoon cliffs in Radian mode.',
    trigFormulaLabel: 'Fourier Radian Truss',
    trigFormulaLatex: 'y = 9\\sin(\\pi t) + 2.5\\sin(3\\pi t)',
    exactEquation: '9 * sin(pi * t) + 2.5 * sin(3 * pi * t)',
    exactEquationUnit: 'rad',
    exactEquationBays: 8,
    exactEquationMaterial: 'steel',
    voiceTip:
      'For this 32 meter monsoon span, switch into Class 12 radians! Combine 9 sine pi t with 2.5 sine 3 pi t across 8 heavy steel bays.',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'A' },
        '×',
        { slotId: 'fn1', kind: 'trig', placeholder: 'fn' },
        '(π·t) +',
        { slotId: 'b', kind: 'height', placeholder: 'B' },
        '× sin(',
        { slotId: 'n', kind: 'angle', placeholder: 'n' },
        '·π·t)',
      ],
      formulaTemplate: '{a} * {fn1}(pi * t) + {b} * sin({n} * pi * t)',
      solutionValues: { a: '9', fn1: 'sin', b: '2.5', n: '3' },
      chips: [
        { value: '4', label: '4', kind: 'height', bgColor: '#E05A47' },
        { value: '9', label: '9', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: '2.5', label: '2.5', kind: 'height', bgColor: '#F59E0B', textColor: '#14171C' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
        { value: 'cos', label: 'cos', kind: 'trig', bgColor: '#8B5CF6' },
        { value: '2', label: '2', kind: 'angle', bgColor: '#0D9488' },
        { value: '3', label: '3', kind: 'angle', bgColor: '#2E9E78' },
      ],
    },
  },
  {
    id: 'level-10',
    number: 10,
    title: 'Konkan 36m Mega Sea Link',
    tierLabel: 'Advance',
    classTag: 'Class 12 Finale',
    worldId: 'storm-coast',
    gapWidth: 36,
    rightOffsetY: 2.5,
    budgetINR: 10400,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Conquer 36 m of surging sea strait (+2.5 m climb) with a 3-term mega truss.',
    trigFormulaLabel: '3-Term Mega Arch',
    trigFormulaLatex: 'y = 11.5\\sin(180^\\circ t) + 3.5|\\sin(360^\\circ t)| + 1(1-\\cos 360^\\circ t)',
    exactEquation: '11.5 * sin(180 * t) + 3.5 * abs(sin(360 * t)) + 1 * (1 - cos(360 * t))',
    exactEquationUnit: 'deg',
    exactEquationBays: 6,
    exactEquationMaterial: 'steel',
    voiceTip:
      'Final challenge: span 36 meters across the stormy Konkan sea strait! Build the towering 3-term steel arch using 11.5 sine, 3.5 absolute sine 360t, and 1 times 1 minus cosine 360t!',
    puzzle: {
      parts: [
        'y =',
        { slotId: 'a', kind: 'height', placeholder: 'A' },
        '×',
        { slotId: 'fn1', kind: 'trig', placeholder: 'fn1' },
        '(180t) +',
        { slotId: 'b', kind: 'height', placeholder: 'B' },
        '×|sin(',
        { slotId: 'k', kind: 'angle', placeholder: 'ω' },
        't)| +',
        { slotId: 'c', kind: 'height', placeholder: 'C' },
        '×(1 −',
        { slotId: 'fn2', kind: 'trig', placeholder: 'fn2' },
        '(360t))',
      ],
      formulaTemplate: '{a} * {fn1}(180 * t) + {b} * abs(sin({k} * t)) + {c} * (1 - {fn2}(360 * t))',
      solutionValues: { a: '11.5', fn1: 'sin', b: '3.5', k: '360', c: '1', fn2: 'cos' },
      chips: [
        { value: '11.5', label: '11.5', kind: 'height', bgColor: '#D99B26', textColor: '#14171C' },
        { value: '3.5', label: '3.5', kind: 'height', bgColor: '#F59E0B', textColor: '#14171C' },
        { value: '1', label: '1', kind: 'height', bgColor: '#10B981', textColor: '#14171C' },
        { value: '4', label: '4', kind: 'height', bgColor: '#E05A47' },
        { value: 'sin', label: 'sin', kind: 'trig', bgColor: '#3B7DD8' },
        { value: 'cos', label: 'cos', kind: 'trig', bgColor: '#8B5CF6' },
        { value: '360', label: '360°', kind: 'angle', bgColor: '#2E9E78' },
        { value: '180', label: '180°', kind: 'angle', bgColor: '#0D9488' },
      ],
    },
  },
];
