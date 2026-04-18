import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

type MovingDotProps = {
  start: THREE.Vector3;
  end: THREE.Vector3;
  control?: THREE.Vector3;
  progress: number;
};

export default function MovingDot({
  start,
  end,
  control,
  progress,
}: MovingDotProps) {
  const ref = useRef<THREE.Mesh>(null!);
  const haloRef = useRef<THREE.Mesh>(null!);

  const getPoint = (t: number) => {
    if (!control) {
      return start.clone().lerp(end, t);
    }

    return new THREE.Vector3()
      .add(start.clone().multiplyScalar((1 - t) * (1 - t)))
      .add(control.clone().multiplyScalar(2 * (1 - t) * t))
      .add(end.clone().multiplyScalar(t * t));
  };

  useFrame(({ clock }) => {
    const pos = getPoint(progress);
    const pulse = 1 + Math.sin(clock.getElapsedTime() * 8) * 0.08;

    ref.current.position.set(pos.x, pos.y, pos.z);
    haloRef.current.position.set(pos.x, pos.y, pos.z);
    haloRef.current.scale.setScalar(pulse);
  });

  return (
    <group>
      <mesh ref={haloRef}>
        <sphereGeometry args={[0.23, 18, 18]} />
        <meshBasicMaterial color="#fff4ab" transparent opacity={0.22} />
      </mesh>
      <mesh ref={ref}>
        <sphereGeometry args={[0.13, 20, 20]} />
        <meshStandardMaterial
          color="#ffea84"
          emissive="#ffd54a"
          emissiveIntensity={0.95}
          roughness={0.12}
          metalness={0.08}
        />
      </mesh>
    </group>
  );
}
