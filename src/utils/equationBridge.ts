import type { BeamData, BeamMaterialId, JointData, TerrainSpec } from '../game/types';

export type AngleUnit = 'deg' | 'rad';

interface Token {
  type: 'number' | 'ident' | 'op' | 'lparen' | 'rparen';
  value: string;
}

const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'abs', 'sqrt', 'pow']);

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.trim();

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        num += s[i++];
      }
      if (Number.isNaN(Number(num))) {
        throw new Error(`Invalid number "${num}"`);
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        ident += s[i++];
      }
      tokens.push({ type: 'ident', value: ident.toLowerCase() });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch });
      i++;
      continue;
    }
    if ('+-*/^,'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unsupported symbol "${ch}"`);
  }

  // Insert implicit multiplication (e.g. "4sin(x)", "2t", "180(t)")
  const out: Token[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !FUNCTIONS.has(prev.value));
      const curStartsVal =
        cur.type === 'lparen' || cur.type === 'ident' || cur.type === 'number';
      if (prevIsVal && curStartsVal) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

/**
 * Safe recursive-descent math expression evaluator supporting sin, cos, tan, abs, sqrt,
 * constants (pi, e), and variables (t in [0,1], x in [-halfGap, +halfGap], theta/a in [0,180]).
 */
export function evaluateMathExpression(
  rawExpression: string,
  vars: Record<string, number>,
  unit: AngleUnit = 'deg'
): number {
  const cleaned = rawExpression
    .replace(/θ/g, 'theta')
    .replace(/^\s*y\s*=\s*/i, '')
    .replace(/^\s*f\([^)]*\)\s*=\s*/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('Enter a formula like 4 * sin(180 * t)');
  }

  const tokens = tokenize(cleaned);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (v: number) => (unit === 'deg' ? (v * Math.PI) / 180 : v);

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parsePower();
      if (op === '/') {
        if (Math.abs(right) < 1e-8) return 0;
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek().value === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Incomplete formula');

    if (tok.type === 'number') {
      consume();
      return Number(tok.value);
    }

    if (tok.type === 'lparen') {
      consume();
      const val = parseExpression();
      if (peek()?.type !== 'rparen') throw new Error('Missing closing )');
      consume();
      return val;
    }

    if (tok.type === 'ident') {
      consume();
      const name = tok.value;

      if (FUNCTIONS.has(name)) {
        if (peek()?.type !== 'lparen') {
          throw new Error(`Use parentheses after ${name}, e.g. ${name}(...)`);
        }
        consume();
        const arg1 = parseExpression();
        let arg2 = 0;
        if (peek()?.type === 'op' && peek().value === ',') {
          consume();
          arg2 = parseExpression();
        }
        if (peek()?.type !== 'rparen') throw new Error(`Missing ) for ${name}`);
        consume();

        switch (name) {
          case 'sin':
            return Math.sin(toRad(arg1));
          case 'cos':
            return Math.cos(toRad(arg1));
          case 'tan': {
            const c = Math.cos(toRad(arg1));
            if (Math.abs(c) < 1e-3) return Math.sign(Math.sin(toRad(arg1))) * 12;
            return Math.max(-12, Math.min(12, Math.tan(toRad(arg1))));
          }
          case 'abs':
            return Math.abs(arg1);
          case 'sqrt':
            return Math.sqrt(Math.max(0, arg1));
          case 'pow':
            return Math.pow(arg1, arg2);
        }
      }

      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;
      if (name in vars) return vars[name];

      throw new Error(`Unknown variable "${name}". Try t, x, or theta.`);
    }

    throw new Error(`Unexpected "${tok.value}"`);
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error(`Unexpected "${tokens[pos].value}"`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Formula evaluated to an invalid number');
  }
  return result;
}

export interface EquationSamplePoint {
  t: number;
  x: number;
  y: number;
}

export function sampleBridgeEquation(
  expression: string,
  spec: TerrainSpec,
  unit: AngleUnit,
  bays: number
): { points: EquationSamplePoint[]; error: string | null } {
  try {
    const halfGap = spec.gapWidth * 0.5;
    const points: EquationSamplePoint[] = [];
    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      const x = -halfGap + t * spec.gapWidth;
      const theta = unit === 'deg' ? 180 * t : Math.PI * t;
      const yOffset = evaluateMathExpression(
        expression,
        { t, x, theta, a: theta },
        unit
      );
      const baseDeckY = spec.leftAnchorY + (spec.rightAnchorY - spec.leftAnchorY) * t;
      const clampedOffset = Math.max(-6.5, Math.min(14.5, yOffset));
      points.push({
        t,
        x: Math.round(x * 100) / 100,
        y: Math.round((baseDeckY + clampedOffset) * 100) / 100,
      });
    }
    return { points, error: null };
  } catch (err) {
    return {
      points: [],
      error: err instanceof Error ? err.message : 'Invalid equation',
    };
  }
}

/**
 * Generates a full triangulated 3D truss bridge whose upper/lower arch follows a trigonometric equation.
 */
export function generateBridgeFromEquation(
  expression: string,
  spec: TerrainSpec,
  unit: AngleUnit,
  bays: number,
  material: BeamMaterialId
): { joints: JointData[]; beams: BeamData[]; error: string | null } {
  const { points, error } = sampleBridgeEquation(expression, spec, unit, bays);
  if (error || points.length < 2) {
    return { joints: [], beams: [], error: error ?? 'Could not evaluate curve' };
  }

  const halfGap = spec.gapWidth * 0.5;
  const round2 = (n: number) => Math.round(n * 100) / 100;

  const leftAnchor: JointData = {
    id: 'anchor-left',
    x: round2(-halfGap),
    y: round2(spec.leftAnchorY),
    isAnchor: true,
    support: 'pin',
  };
  const rightAnchor: JointData = {
    id: 'anchor-right',
    x: round2(halfGap),
    y: round2(spec.rightAnchorY),
    isAnchor: true,
    support: 'roller',
  };

  const joints: JointData[] = [leftAnchor];
  const deckIds: string[] = ['anchor-left'];

  for (let i = 1; i < bays; i++) {
    const t = i / bays;
    const x = round2(-halfGap + t * spec.gapWidth);
    const y = round2(spec.leftAnchorY + (spec.rightAnchorY - spec.leftAnchorY) * t);
    const id = `j-eq-d-${i}`;
    joints.push({ id, x, y });
    deckIds.push(id);
  }
  deckIds.push('anchor-right');
  joints.push(rightAnchor);

  const beams: BeamData[] = [];
  let bIdx = 1;
  const addBeam = (a: string, b: string, mat: BeamMaterialId, isDeck = false) => {
    if (a === b) return;
    const exists = beams.some(
      (bm) =>
        (bm.startJointId === a && bm.endJointId === b) ||
        (bm.startJointId === b && bm.endJointId === a)
    );
    if (!exists) {
      beams.push({
        id: `b-eq-${bIdx++}`,
        startJointId: a,
        endJointId: b,
        material: mat,
        isDeck,
      });
    }
  };

  // Roadway deck chord along the span
  for (let i = 0; i < bays; i++) {
    addBeam(deckIds[i], deckIds[i + 1], material === 'cable' ? 'steel' : material, true);
  }

  // Create curve nodes wherever curve deviates from the deck (> 0.55m)
  const curveIds: string[] = [];
  for (let i = 0; i <= bays; i++) {
    const pt = points[i];
    const deckNode = joints.find((j) => j.id === deckIds[i])!;
    if (Math.abs(pt.y - deckNode.y) < 0.55) {
      curveIds.push(deckNode.id);
    } else {
      const id = `j-eq-c-${i}`;
      joints.push({ id, x: pt.x, y: pt.y });
      curveIds.push(id);
    }
  }

  const archMat: BeamMaterialId = material === 'cable' ? 'steel' : material;

  // Connect equation curve chords, vertical posts, and triangle diagonals
  for (let i = 0; i <= bays; i++) {
    if (curveIds[i] !== deckIds[i]) {
      addBeam(deckIds[i], curveIds[i], material);
    }
    if (i < bays) {
      addBeam(curveIds[i], curveIds[i + 1], archMat);
      // Add triangulating diagonal bracing inside every bay
      if (i < bays / 2) {
        if (curveIds[i + 1] !== deckIds[i]) {
          addBeam(deckIds[i], curveIds[i + 1], archMat);
        }
      } else {
        if (curveIds[i] !== deckIds[i + 1]) {
          addBeam(curveIds[i], deckIds[i + 1], archMat);
        }
      }
    }
  }

  // Prevent scissors-hinge if an interior curve point touches the deck (e.g. twin-wave valley)
  for (let i = 1; i < bays; i++) {
    if (curveIds[i] === deckIds[i]) {
      addBeam(curveIds[i - 1], curveIds[i + 1], archMat);
    }
  }

  return { joints, beams, error: null };
}
