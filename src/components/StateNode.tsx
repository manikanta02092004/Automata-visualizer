import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

type StateNodeProps = {
  position: [number, number, number];
  label: string;
  isStart?: boolean;
  isAccept?: boolean;
  isActive?: boolean;
  onDrag?: (position: [number, number, number]) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onHoverStart?: () => void;
  onHoverEnd?: () => void;
};

export default function StateNode({
  position,
  label,
  isStart = false,
  isAccept = false,
  isActive = false,
  onDrag,
  onDragStart,
  onDragEnd,
  onHoverStart,
  onHoverEnd,
}: StateNodeProps) {
  const groupRef = useRef<THREE.Group>(null!);
  const shellRef = useRef<THREE.Mesh>(null!);
  const haloRef = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pulse = isActive ? 1 + Math.sin(t * 4.2) * 0.04 : 1;
    const targetScale = isActive ? 1.06 : 1;

    if (groupRef.current) {
      groupRef.current.scale.lerp(
        new THREE.Vector3(targetScale * pulse, targetScale * pulse, targetScale * pulse),
        0.12
      );
    }

    if (shellRef.current) {
      const material = shellRef.current.material as THREE.MeshStandardMaterial;
      material.emissiveIntensity = isActive ? 0.95 + Math.sin(t * 5.4) * 0.18 : 0.2;
    }

    if (haloRef.current) {
      const material = haloRef.current.material as THREE.MeshBasicMaterial;
      material.opacity = isActive ? 0.28 + Math.sin(t * 4) * 0.06 : 0.12;
    }
  });

  const handlePointerDown = (event: any) => {
    if (!onDrag) return;
    event.stopPropagation();
    onDragStart?.();
    event.target.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: any) => {
    if (!onDrag) return;
    event.stopPropagation();
    if (!event.target.hasPointerCapture(event.pointerId)) return;
    onDrag([event.point.x, event.point.y, 0]);
  };

  const handlePointerUp = (event: any) => {
    if (!onDrag) return;
    event.stopPropagation();
    event.target.releasePointerCapture(event.pointerId);
    onDragEnd?.();
  };

  const handlePointerMissed = () => {
    if (!onDrag) return;
    onDragEnd?.();
  };

  const handlePointerEnter = (event: any) => {
    event.stopPropagation();
    onHoverStart?.();
  };

  const handlePointerLeave = (event: any) => {
    event.stopPropagation();
    onHoverEnd?.();
  };

  const baseColor = isActive
    ? "#ffe066"
    : isStart
    ? "#44d697"
    : isAccept
    ? "#f5c14d"
    : "#77c9ff";

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerOut={handlePointerMissed}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <mesh ref={haloRef} position={[0, 0, -0.06]}>
        <sphereGeometry args={[1.06, 28, 28]} />
        <meshBasicMaterial
          color={isActive ? "#fff1a8" : isAccept ? "#f7d27a" : "#6ed0ff"}
          transparent
          opacity={isActive ? 0.28 : 0.12}
        />
      </mesh>

      <mesh ref={shellRef}>
        <sphereGeometry args={[0.8, 40, 40]} />
        <meshStandardMaterial
          color={baseColor}
          roughness={0.2}
          metalness={0.18}
          emissive={isActive ? "#ffd84e" : isStart ? "#1f8f64" : "#11233d"}
          emissiveIntensity={isActive ? 1 : 0.2}
        />
      </mesh>

      <mesh scale={[0.86, 0.86, 0.86]} position={[0, 0, 0.06]}>
        <sphereGeometry args={[0.8, 24, 24]} />
        <meshStandardMaterial
          color="#f8fbff"
          transparent
          opacity={0.08}
          roughness={0.08}
          metalness={0.25}
        />
      </mesh>

      {isAccept && (
        <group>
          <mesh>
            <sphereGeometry args={[1, 40, 40]} />
            <meshBasicMaterial wireframe color="#ffffff" />
          </mesh>
          <mesh scale={[1.02, 1.02, 1.02]}>
            <sphereGeometry args={[1, 26, 26]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.06} />
          </mesh>
        </group>
      )}

      <Text
        position={[0, 0, 1.18]}
        fontSize={0.38}
        color="#f7fbff"
        outlineWidth={0.025}
        outlineColor="#08111d"
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>
    </group>
  );
}
