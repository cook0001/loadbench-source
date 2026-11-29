import { OBTNode } from '../types/ballistics';

/**
 * Chris Long's Optimal Barrel Time (OBT) acoustic stress-wave reflection model.
 * Computes target muzzle-exit times (ms) for barrel length L (inches) and nodes 1..7:
 *   OBT = (A * N + B) * L + C * N + D
 * using Chris Long's odd/even node coefficients (24" nodes: 0.8160 ms .. 1.4343 ms).
 */
export function calculateOBTTimeMs(barrelLengthInches: number, nodeNumber: number): number {
  const L = Math.max(4, Number.isFinite(barrelLengthInches) ? barrelLengthInches : 24);
  const N = Math.max(1, Math.round(nodeNumber));
  const isOdd = N % 2 === 1;

  const A = isOdd ? 4.42642857e-3 : 4.40803571e-3;
  const B = isOdd ? 2.84942857e-2 : 2.68380952e-2;
  const C = isOdd ? -3.18785714e-3 : -2.4014881e-3;
  const D = isOdd ? 2.91180952e-2 : 4.39015873e-2;

  return (A * N + B) * L + C * N + D;
}

export function calculateOBTNodes(barrelLengthInches: number, currentBarrelTimeMs: number): OBTNode[] {
  const nodes: OBTNode[] = [];

  for (let n = 1; n <= 7; n++) {
    const targetTime = Number(calculateOBTTimeMs(barrelLengthInches, n).toFixed(4));
    const delta = Number((currentBarrelTimeMs - targetTime).toFixed(4));
    const absDelta = Math.abs(delta);

    let status: 'exact' | 'near' | 'off' = 'off';
    if (absDelta <= 0.015) {
      status = 'exact';
    } else if (absDelta <= 0.04) {
      status = 'near';
    }

    nodes.push({
      node_number: n,
      target_time_ms: targetTime,
      delta_ms: delta,
      status,
    });
  }

  return nodes;
}

export function findNearestOBTNode(nodes: OBTNode[]): OBTNode | null {
  if (nodes.length === 0) return null;
  return nodes.reduce((prev, curr) =>
    Math.abs(curr.delta_ms) < Math.abs(prev.delta_ms) ? curr : prev
  );
}
