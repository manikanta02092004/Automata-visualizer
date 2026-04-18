import * as THREE from "three";

export type CurveDirection = "up" | "down" | "left" | "right";

export function computeControlPoint(
  start: THREE.Vector3,
  end: THREE.Vector3,
  curveDirection?: CurveDirection,
  curveStrength: number = 1.5
) {
  if (!curveDirection) return undefined;

  const dir = end.clone().sub(start).normalize();
  const mid = start.clone().add(end).multiplyScalar(0.5);
  const normal = new THREE.Vector3();

  switch (curveDirection) {
    case "up":
      normal.set(dir.y, -dir.x, 0);
      break;
    case "down":
      normal.set(-dir.y, dir.x, 0);
      break;
    case "left":
      normal.set(-dir.x, -dir.y, 0);
      break;
    case "right":
      normal.set(dir.x, dir.y, 0);
      break;
  }

  normal.normalize();
  return mid.add(normal.multiplyScalar(curveStrength));
}

export function getNodeRadius(isAccept?: boolean) {
  return isAccept ? 1.1 : 0.86;
}

export function getTransitionGeometry(
  from: [number, number, number],
  to: [number, number, number],
  curveDirection?: CurveDirection,
  curveStrength: number = 1.5,
  fromRadius?: number,
  toRadius?: number
) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const isLoop = start.distanceTo(end) < 0.001;
  const startRadius = fromRadius ?? 0.86;
  const endRadius = toRadius ?? 0.86;

  if (isLoop) {
    const loopOffset = startRadius * 0.9;
    const loopWidth = Math.max(0.5, startRadius * 0.72);
    const loopStart = start
      .clone()
      .add(new THREE.Vector3(loopWidth, loopOffset, 0));
    const loopEnd = start
      .clone()
      .add(new THREE.Vector3(-loopWidth, loopOffset, 0));
    const control = start
      .clone()
      .add(new THREE.Vector3(0, loopOffset + 0.72, 0));
    const tangent = loopEnd.clone().sub(control).normalize();

    curveStrength = 3;

    return {
      isLoop,
      start,
      end,
      adjustedStart: loopStart,
      adjustedEnd: loopEnd,
      control,
      tangent,
      labelPosition: [control.x, control.y + 0.7, control.z] as [
        number,
        number,
        number
      ],
    };
  }

  const baseDir = end.clone().sub(start).normalize();
  const adjustedStart = start.clone().add(baseDir.clone().multiplyScalar(startRadius));
  const adjustedEnd = end.clone().sub(baseDir.clone().multiplyScalar(endRadius));
  const control = curveDirection
    ? computeControlPoint(adjustedStart, adjustedEnd, curveDirection, curveStrength)
    : undefined;
  const tangent = control
    ? adjustedEnd.clone().sub(control).normalize()
    : adjustedEnd.clone().sub(adjustedStart).normalize();

  return {
    isLoop,
    start,
    end,
    adjustedStart,
    adjustedEnd,
    control,
    tangent,
    labelPosition: control
      ? ([control.x, control.y + 0.7, control.z] as [number, number, number])
      : ([
          (adjustedStart.x + adjustedEnd.x) / 2,
          (adjustedStart.y + adjustedEnd.y) / 2 + 0.3,
          (adjustedStart.z + adjustedEnd.z) / 2,
        ] as [number, number, number]),
  };
}
