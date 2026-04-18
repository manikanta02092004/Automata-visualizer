import { Line, QuadraticBezierLine, Text } from "@react-three/drei";
import * as THREE from "three";
import {
  type CurveDirection,
  getTransitionGeometry,
} from "../utils/edgeUtils";

type TransitionEdgeProps = {
  from: [number, number, number];
  to: [number, number, number];
  label: string;
  curveDirection?: CurveDirection;
  curveStrength?: number;
  fromRadius?: number;
  toRadius?: number;
  isActive?: boolean;
  isLabelActive?: boolean;
};

export default function TransitionEdge({
  from,
  to,
  label,
  curveDirection,
  curveStrength = 1.5,
  fromRadius,
  toRadius,
  isActive = false,
  isLabelActive = false,
}: TransitionEdgeProps) {
  const geometry = getTransitionGeometry(
    from,
    to,
    curveDirection,
    curveStrength,
    fromRadius,
    toRadius
  );

  const arrowLength = geometry.isLoop ? 0.34 : 0.42;
  const arrowAnchor = geometry.adjustedEnd
    .clone()
    .sub(geometry.tangent.clone().multiplyScalar(arrowLength * 0.8));
  const correctedArrowPos = arrowAnchor
    .clone()
    .add(geometry.tangent.clone().multiplyScalar(arrowLength / 2));

  const quaternion = new THREE.Quaternion();
  quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), geometry.tangent);

  const edgeColor = isActive ? "#ffd869" : "#c9d7ef";
  const glowColor = isActive ? "#ffe48d" : "#69c7ff";

  return (
    <>
      {geometry.control ? (
        <>
          <QuadraticBezierLine
            start={geometry.adjustedStart}
            end={geometry.adjustedEnd}
            mid={geometry.control}
            color={glowColor}
            lineWidth={isActive ? 4.4 : 2.8}
            opacity={isActive ? 0.26 : 0.09}
            transparent
          />
          <QuadraticBezierLine
            start={geometry.adjustedStart}
            end={geometry.adjustedEnd}
            mid={geometry.control}
            color={edgeColor}
            lineWidth={isActive ? 2.4 : 1.55}
          />
        </>
      ) : (
        <>
          <Line
            points={[geometry.adjustedStart, geometry.adjustedEnd]}
            color={glowColor}
            lineWidth={isActive ? 4.4 : 2.8}
            opacity={isActive ? 0.26 : 0.09}
            transparent
          />
          <Line
            points={[geometry.adjustedStart, geometry.adjustedEnd]}
            color={edgeColor}
            lineWidth={isActive ? 2.4 : 1.55}
          />
        </>
      )}

      <mesh position={correctedArrowPos} quaternion={quaternion}>
        <coneGeometry args={[0.15, arrowLength, 16]} />
        <meshStandardMaterial
          color={isActive ? "#ffde74" : "#dbe7fa"}
          emissive={isActive ? "#ffd34b" : "#4d7194"}
          emissiveIntensity={isActive ? 0.75 : 0.18}
        />
      </mesh>

      <Text
        position={geometry.labelPosition}
        fontSize={isLabelActive ? 0.35 : 0.29}
        color={isLabelActive ? "#fff8d4" : "#dce8fa"}
        outlineWidth={0.022}
        outlineColor={isLabelActive ? "#47330b" : "#102033"}
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>
    </>
  );
}
