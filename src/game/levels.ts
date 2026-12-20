import type { BlueprintId } from './blueprints';
import type { BeamMaterialId, WorldId } from './types';
import type { VehicleType } from './vehicles';
import type { AngleUnit } from '../utils/equationBridge';

export type LevelTier = 'Tutorial' | 'Basic' | 'Intermediate' | 'Advance';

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
      'Welcome to SpanMaster! Start by drawing a flat road across the creek, then add angled triangles or use a sine wave equation so your bridge stays strong.',
  },
  // BASIC LEVELS (1–3)
  {
    id: 'level-1',
    number: 1,
    title: 'First Sine Arch',
    tierLabel: 'Basic',
    classTag: 'Class 9',
    worldId: 'foothills',
    gapWidth: 14,
    rightOffsetY: 0,
    budgetINR: 1500,
    vehicleType: 'car',
    starterBlueprint: 'empty',
    goalLine: 'Cross the 14 m creek using a 4 m sine arch or 30°–45° right triangles.',
    trigFormulaLabel: 'Sine Height',
    trigFormulaLatex: 'P = H\\sin\\theta,\\quad y = 4\\sin(180^\\circ t)',
    exactEquation: '4 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'For Level 1, a sine arch starts at zero height on the left bank, rises to maximum height at 90 degrees in the middle, and drops back to zero on the right bank.',
  },
  {
    id: 'level-2',
    number: 2,
    title: '45° Triangle Creek',
    tierLabel: 'Basic',
    classTag: 'Class 9–10',
    worldId: 'foothills',
    gapWidth: 16,
    rightOffsetY: 0,
    budgetINR: 2100,
    vehicleType: 'car',
    starterBlueprint: 'empty',
    goalLine: 'Make equal Base and Perpendicular using a 45° triangle peak (tan 45° = 1).',
    trigFormulaLabel: 'Tangent Ratio',
    trigFormulaLatex: '\\tan 45^\\circ = \\frac{P}{B} = 1 \\Rightarrow P = B',
    exactEquation: '8 * (1 - abs(2 * t - 1))',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'At 45 degrees, tangent equals 1! That means the Perpendicular height P equals the horizontal Base B, giving a balanced, sturdy triangular peak.',
  },
  {
    id: 'level-3',
    number: 3,
    title: 'Under-Arch Creek',
    tierLabel: 'Basic',
    classTag: 'Class 10',
    worldId: 'foothills',
    gapWidth: 16,
    rightOffsetY: 0,
    budgetINR: 1900,
    vehicleType: 'car',
    starterBlueprint: 'empty',
    goalLine: 'Build an inverted arch below the road using a negative sine curve.',
    trigFormulaLabel: 'Inverted Sine',
    trigFormulaLatex: 'y = -4\\sin(180^\\circ t)',
    exactEquation: '-4 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'wood',
    voiceTip:
      'Multiplying sine by a negative number flips the curve upside down! That hangs strong tension braces below the road deck.',
  },
  // INTERMEDIATE LEVELS (4–7)
  {
    id: 'level-4',
    number: 4,
    title: 'Narmada Steel Span',
    tierLabel: 'Intermediate',
    classTag: 'Class 10',
    worldId: 'river-gorge',
    gapWidth: 18,
    rightOffsetY: 0,
    budgetINR: 3000,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Carry the heavy Cargo Truck across 18 m with Steel and a 5 m sine arch.',
    trigFormulaLabel: 'Force Lift',
    trigFormulaLatex: 'F_y = F\\sin\\theta,\\quad y = 5\\sin(180^\\circ t)',
    exactEquation: '5 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'steel',
    voiceTip:
      'The Cargo Truck weighs 38 kilonewtons! Switch from Wood to Steel and raise your arch height so vertical sine force carries the load safely.',
  },
  {
    id: 'level-5',
    number: 5,
    title: '60° Warren Canyon',
    tierLabel: 'Intermediate',
    classTag: 'Class 10–11',
    worldId: 'river-gorge',
    gapWidth: 20,
    rightOffsetY: 0,
    budgetINR: 3400,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Span 20 m of basalt canyon using 60° steel geometry (sin 60° = √3 / 2).',
    trigFormulaLabel: '60° Truss Height',
    trigFormulaLatex: 'P = H\\sin 60^\\circ = \\frac{\\sqrt{3}}{2}H',
    exactEquation: '5.5 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'steel',
    voiceTip:
      'In a 60 degree triangle, sine 60 is about 0.866. Steeper 60 degree steel beams keep compression low even when the heavy truck crosses mid-span.',
  },
  {
    id: 'level-6',
    number: 6,
    title: 'Twin Wave Gorge',
    tierLabel: 'Intermediate',
    classTag: 'Class 11',
    worldId: 'river-gorge',
    gapWidth: 20,
    rightOffsetY: 0,
    budgetINR: 3800,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Use frequency 360°·t with abs(sin) to form two strong steel arch peaks.',
    trigFormulaLabel: 'Wave Frequency',
    trigFormulaLatex: 'y = 4\\,|\\sin(360^\\circ t)|',
    exactEquation: '4 * abs(sin(360 * t))',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'steel',
    voiceTip:
      'Doubling the angle inside sine from 180t to 360t creates two full arches across the bridge! Absolute value keeps both humps standing tall above the deck.',
  },
  {
    id: 'level-7',
    number: 7,
    title: 'Himalayan Climb',
    tierLabel: 'Intermediate',
    classTag: 'Class 11',
    worldId: 'mountain-pass',
    gapWidth: 18,
    rightOffsetY: 1.5,
    budgetINR: 3200,
    vehicleType: 'car',
    starterBlueprint: 'empty',
    goalLine: 'Climb +1.5 m across the snow chasm while balancing ramp gravity W·sin θ.',
    trigFormulaLabel: 'Inclined Plane',
    trigFormulaLatex: 'F_{\\parallel} = W\\sin\\theta,\\quad N = W\\cos\\theta',
    exactEquation: '4.5 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 4,
    exactEquationMaterial: 'steel',
    voiceTip:
      'On an uphill bridge, gravity splits along the slope as W times sine theta and perpendicular to the deck as W times cosine theta.',
  },
  // ADVANCE LEVELS (8–10)
  {
    id: 'level-8',
    number: 8,
    title: 'Glacial Chasm Ramp',
    tierLabel: 'Advance',
    classTag: 'Class 11–12',
    worldId: 'mountain-pass',
    gapWidth: 22,
    rightOffsetY: 2.5,
    budgetINR: 4400,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Haul the heavy Cargo Truck up a +2.5 m mountain gap across 6 steel bays.',
    trigFormulaLabel: '6-Bay Climb Truss',
    trigFormulaLatex: 'y(t) = 5.5\\sin(180^\\circ t) + 2.5t',
    exactEquation: '5.5 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 6,
    exactEquationMaterial: 'steel',
    voiceTip:
      'Using 6 bays breaks this steep 22 meter mountain climb into shorter hypotenuses, cutting down bending and keeping truck climb angle gentle.',
  },
  {
    id: 'level-9',
    number: 9,
    title: 'Radian Express',
    tierLabel: 'Advance',
    classTag: 'Class 12',
    worldId: 'storm-coast',
    gapWidth: 22,
    rightOffsetY: 0,
    budgetINR: 4400,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Switch to RAD mode and build a 6 m coastal arch using π radians.',
    trigFormulaLabel: 'Radian Measure',
    trigFormulaLatex: '\\pi\\text{ rad} = 180^\\circ,\\quad y = 6\\sin(\\pi t)',
    exactEquation: '6 * sin(pi * t)',
    exactEquationUnit: 'rad',
    exactEquationBays: 6,
    exactEquationMaterial: 'steel',
    voiceTip:
      'In Class 11 and 12, angles are measured in radians! Pi radians equals 180 degrees, so 6 times sine of pi t draws a full 6 meter coastal arch.',
  },
  {
    id: 'level-10',
    number: 10,
    title: 'Konkan Sea Link Finale',
    tierLabel: 'Advance',
    classTag: 'Class 12',
    worldId: 'storm-coast',
    gapWidth: 26,
    rightOffsetY: 2,
    budgetINR: 5400,
    vehicleType: 'truck',
    starterBlueprint: 'empty',
    goalLine: 'Master 26 m of surging monsoon cliffs with a +2 m rise for the Cargo Truck.',
    trigFormulaLabel: 'Master Coastal Arch',
    trigFormulaLatex: 'y(t) = 6.5\\sin(180^\\circ t) + 2t',
    exactEquation: '6.5 * sin(180 * t)',
    exactEquationUnit: 'deg',
    exactEquationBays: 6,
    exactEquationMaterial: 'steel',
    voiceTip:
      'This 26 meter finale tests everything you mastered: tall arch height to minimize axial force, 6 steel bays for stiffness, and smooth sloped climb!',
  },
];
