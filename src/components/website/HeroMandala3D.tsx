import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Sparkles } from "@react-three/drei";
import type { Group } from "three";

function FestiveMandalaMesh() {
  const groupRef = useRef<Group>(null);

  useFrame(({ pointer, clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.rotation.z = t * 0.1;
    groupRef.current.rotation.x = pointer.y * 0.25;
    groupRef.current.rotation.y = pointer.x * 0.3;
  });

  return (
    <Float speed={1.4} rotationIntensity={0.18} floatIntensity={0.3}>
      <group ref={groupRef}>
        <mesh>
          <torusGeometry args={[1.35, 0.025, 16, 72]} />
          <meshStandardMaterial color="#e6b655" metalness={0.75} roughness={0.22} transparent opacity={0.65} />
        </mesh>
        <mesh rotation={[Math.PI / 4, Math.PI / 4, 0]}>
          <torusGeometry args={[1.05, 0.02, 16, 64]} />
          <meshStandardMaterial color="#c94b7c" metalness={0.65} roughness={0.28} transparent opacity={0.55} />
        </mesh>
        <mesh rotation={[-Math.PI / 4, Math.PI / 3, 0]}>
          <octahedronGeometry args={[0.32, 0]} />
          <meshStandardMaterial color="#f5d076" metalness={0.8} roughness={0.2} transparent opacity={0.7} />
        </mesh>
        <Sparkles count={18} scale={3.2} size={2.2} speed={0.35} color="#ffd77a" />
      </group>
    </Float>
  );
}

export default function HeroMandala3D() {
  const isLowEnd =
    typeof window !== "undefined" &&
    (window.innerWidth < 768 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2));

  if (isLowEnd) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: "0.75rem",
        right: "1rem",
        width: "clamp(120px, 12vw, 175px)",
        height: "clamp(120px, 12vw, 175px)",
        pointerEvents: "none",
        zIndex: 2,
        opacity: 0.78,
      }}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 4.6], fov: 42 }}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[4, 5, 5]} intensity={1.4} color="#fff5e0" />
        <FestiveMandalaMesh />
      </Canvas>
    </div>
  );
}
