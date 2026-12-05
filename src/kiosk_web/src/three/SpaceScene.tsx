import { Component, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { SERVICES, SERVICE_BY_ID, type ServiceId, type ServiceInfo } from "@/lib/services";
import { useKiosk } from "@/lib/store";
import { prefersReducedMotion, shouldUseLiteMode } from "@/lib/hooks";
import { createPlanetMaterial, createStarMaterial, getGlowTexture, SURFACE_INDEX } from "./materials";

const ORBIT_TILT_X = 0.42;
const ORBIT_TILT_Z = -0.14;

/** Computes a planet's live position in the tilted orbital plane. */
function planetPosition(service: ServiceInfo, time: number, out: THREE.Vector3) {
  const angle = service.phase + time * service.speed;
  const x = Math.cos(angle) * service.orbit;
  const z = Math.sin(angle) * service.orbit;
  out.set(x, 0, z);
  return out;
}

function Starfield({ reduced }: { reduced: boolean }) {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry } = useMemo(() => {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color("#eceffe"),
      new THREE.Color("#b6c6ff"),
      new THREE.Color("#ffe3b3"),
      new THREE.Color("#d0b4ff"),
    ];
    for (let i = 0; i < count; i++) {
      const r = 14 + Math.random() * 28;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
      const col = palette[i % palette.length];
      const bright = 0.45 + Math.random() * 0.55;
      colors[i * 3] = col.r * bright;
      colors[i * 3 + 1] = col.g * bright;
      colors[i * 3 + 2] = col.b * bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return { geometry: geo };
  }, []);

  useFrame((_, delta) => {
    if (!reduced && pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.012;
      pointsRef.current.rotation.x += delta * 0.004;
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial size={0.09} vertexColors transparent opacity={0.88} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function NebulaBackdrop() {
  const texture = useMemo(() => getGlowTexture(), []);
  return (
    <group position={[0, 0, -9]}>
      <sprite position={[-3.2, 4.5, -2]} scale={[16, 16, 1]}>
        <spriteMaterial map={texture} color="#1e2472" transparent opacity={0.42} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <sprite position={[4.0, -2.8, -3]} scale={[18, 18, 1]}>
        <spriteMaterial map={texture} color="#421d6b" transparent opacity={0.34} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <sprite position={[-1.5, -4.5, -4]} scale={[14, 14, 1]}>
        <spriteMaterial map={texture} color="#0d4a57" transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
}

function OrchestratorStar({ reduced }: { reduced: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Sprite>(null);
  const material = useMemo(() => createStarMaterial(), []);
  const glow = useMemo(() => getGlowTexture(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    material.uniforms.uTime.value = reduced ? 0 : t;
    if (!reduced && meshRef.current) {
      meshRef.current.rotation.y += delta * 0.14;
    }
    if (glowRef.current) {
      const screen = useKiosk.getState().screen;
      const base = screen === "docking" ? 3.5 : 2.8;
      const breath = reduced ? 0 : Math.sin(t * 1.8) * 0.18;
      const s = base + breath;
      glowRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group>
      <mesh ref={meshRef} material={material}>
        <sphereGeometry args={[0.62, 40, 32]} />
      </mesh>
      <sprite ref={glowRef} scale={[2.8, 2.8, 1]}>
        <spriteMaterial map={glow} color="#ffb547" transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight color="#ffd699" intensity={2.2} distance={18} decay={1.2} />
    </group>
  );
}

function OrbitRing({ radius, color, highlighted }: { radius: number; color: string; highlighted: boolean }) {
  const line = useMemo(() => {
    const segments = 96;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: highlighted ? 0.55 : 0.18 });
    return new THREE.LineLoop(geo, mat);
  }, [radius, color, highlighted]);

  return <primitive object={line} />;
}

interface PlanetProps {
  service: ServiceInfo;
  reduced: boolean;
  onSelect: (id: ServiceId) => void;
  worldPositions: React.MutableRefObject<Record<ServiceId, THREE.Vector3>>;
}

function ServicePlanet({ service, reduced, onSelect, worldPositions }: PlanetProps) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () => createPlanetMaterial(service.hue, service.hueDeep, SURFACE_INDEX[service.surface], service.size),
    [service.hue, service.hueDeep, service.surface, service.size],
  );
  const glow = useMemo(() => getGlowTexture(), []);
  const localPos = useMemo(() => new THREE.Vector3(), []);

  const serviceState = useKiosk((s) => s.states[service.id]);
  const isTarget = useKiosk((s) => s.target === service.id || s.active === service.id);
  const isReady = serviceState === "READY" || serviceState === "BUSY";

  useFrame((state, delta) => {
    const t = reduced ? 0 : state.clock.elapsedTime;
    const { voice, active, screen } = useKiosk.getState();

    planetPosition(service, t, localPos);
    if (groupRef.current) {
      groupRef.current.position.copy(localPos);
      groupRef.current.getWorldPosition(worldPositions.current[service.id]);
    }
    if (meshRef.current && !reduced) {
      meshRef.current.rotation.y += delta * (service.surface === "crystal" ? 0.35 : 0.22);
    }
    if (beaconRef.current && !reduced) {
      const orbitA = t * 2.1;
      const r = service.size * 1.65;
      beaconRef.current.position.set(Math.cos(orbitA) * r, Math.sin(orbitA * 0.7) * 0.12, Math.sin(orbitA) * r);
    }

    material.uniforms.uTime.value = t;
    let pulse = 0;
    if (active === service.id && screen === "service") {
      if (voice === "speaking") pulse = 0.55 + Math.sin(t * 10) * 0.35;
      else if (voice === "listening") pulse = 0.4 + Math.sin(t * 5) * 0.25;
      else if (voice === "thinking") pulse = 0.25 + Math.sin(t * 3) * 0.15;
    } else if (isTarget) {
      pulse = 0.3 + Math.sin(t * 3) * 0.12;
    }
    material.uniforms.uPulse.value = THREE.MathUtils.lerp(material.uniforms.uPulse.value, pulse, 0.12);
  });

  return (
    <>
      <OrbitRing radius={service.orbit} color={service.hue} highlighted={isTarget || isReady} />
      <group ref={groupRef}>
        <mesh
          ref={meshRef}
          material={material}
          onClick={(e) => {
            if (useKiosk.getState().screen !== "hub") return;
            e.stopPropagation();
            onSelect(service.id);
          }}
        >
          {service.surface === "crystal" ? (
            <icosahedronGeometry args={[service.size, 2]} />
          ) : (
            <sphereGeometry args={[service.size, 36, 28]} />
          )}
        </mesh>

        {/* Atmospheric halo */}
        <sprite scale={[service.size * 4.4, service.size * 4.4, 1]}>
          <spriteMaterial
            map={glow}
            color={service.hue}
            transparent
            opacity={isTarget ? 0.65 : isReady ? 0.45 : 0.25}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        {/* Planetary ring for AI Photobooth */}
        {service.surface === "ringed" && (
          <mesh rotation={[Math.PI * 0.44, 0.28, 0]}>
            <ringGeometry args={[service.size * 1.38, service.size * 2.05, 64]} />
            <meshBasicMaterial
              color={service.hue}
              transparent
              opacity={0.42}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Orbiting status moon when the service is loaded in GPU memory */}
        {isReady && (
          <mesh ref={beaconRef}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        )}
      </group>
    </>
  );
}

function SolarSystem({ reduced }: { reduced: boolean }) {
  const dock = useKiosk((s) => s.dock);
  const { camera } = useThree();

  const worldPositions = useRef<Record<ServiceId, THREE.Vector3>>({
    speech_llm: new THREE.Vector3(),
    fashion_recommender: new THREE.Vector3(),
    virtual_tryon: new THREE.Vector3(),
    ai_photobooth: new THREE.Vector3(),
  });

  const desiredPos = useMemo(() => new THREE.Vector3(0, 3.2, 8.6), []);
  const desiredLook = useMemo(() => new THREE.Vector3(0, -0.3, 0), []);
  const currentLook = useRef(new THREE.Vector3(0, -0.3, 0));

  useFrame((state, delta) => {
    const t = reduced ? 0 : state.clock.elapsedTime;
    const { screen, target, active } = useKiosk.getState();
    const damp = 1 - Math.exp(-3.4 * Math.min(delta, 0.08));

    if (screen === "standby") {
      desiredPos.set(Math.sin(t * 0.12) * 1.6, 2.9 + Math.cos(t * 0.16) * 0.35, 8.6);
      desiredLook.set(0, -0.2, 0);
    } else if (screen === "hub") {
      desiredPos.set(Math.sin(t * 0.08) * 0.6, 4.4, 7.6);
      desiredLook.set(0, -1.35, 0);
    } else if (screen === "docking" && target) {
      const p = worldPositions.current[target];
      const radial = p.clone().normalize();
      if (radial.lengthSq() < 0.01) radial.set(0, 0, 1);
      desiredPos.copy(p).addScaledVector(radial, 2.1).add(new THREE.Vector3(0, 0.65, 0.8));
      desiredLook.copy(p);
    } else if (screen === "service" && active) {
      const p = worldPositions.current[active];
      const info = SERVICE_BY_ID[active];
      const radial = p.clone().normalize();
      if (radial.lengthSq() < 0.01) radial.set(0, 0, 1);
      desiredPos.copy(p).addScaledVector(radial, 2.7 + info.size).add(new THREE.Vector3(-0.35, 0.4, 0.9));
      desiredLook.copy(p).add(new THREE.Vector3(0, -0.85, 0));
    }

    camera.position.lerp(desiredPos, damp);
    currentLook.current.lerp(desiredLook, damp);
    camera.lookAt(currentLook.current);
  });

  return (
    <>
      <color attach="background" args={["#04050d"]} />
      <ambientLight intensity={0.28} color="#9aa8ff" />
      <Starfield reduced={reduced} />
      <NebulaBackdrop />
      <group rotation={[ORBIT_TILT_X, 0, ORBIT_TILT_Z]}>
        <OrchestratorStar reduced={reduced} />
        {SERVICES.map((service) => (
          <ServicePlanet
            key={service.id}
            service={service}
            reduced={reduced}
            onSelect={(id) => void dock(id)}
            worldPositions={worldPositions}
          />
        ))}
      </group>
    </>
  );
}

/** Graceful CSS/SVG fallback when WebGL is unavailable or `?lite` is enabled. */
function LiteBackdrop() {
  const active = useKiosk((s) => s.active ?? s.target);
  const hue = active ? SERVICE_BY_ID[active].hue : "#ffb547";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-void"
      style={{
        backgroundImage: `
          radial-gradient(circle at 50% 34%, color-mix(in oklab, ${hue} 24%, transparent), transparent 48%),
          radial-gradient(circle at 20% 18%, rgba(30, 36, 114, 0.5), transparent 46%),
          radial-gradient(circle at 82% 76%, rgba(66, 29, 107, 0.42), transparent 50%)
        `,
      }}
    >
      <svg viewBox="0 0 540 960" className="h-full w-full opacity-35">
        <g transform="translate(270 330) scale(1 0.56)" fill="none" stroke="currentColor" className="text-starlight/40">
          <circle r="90" strokeWidth="1" />
          <circle r="140" strokeWidth="1" />
          <circle r="190" strokeWidth="1" />
          <circle r="240" strokeWidth="1" />
        </g>
        <circle cx="270" cy="330" r="24" fill="#ffb547" opacity="0.85" />
      </svg>
    </div>
  );
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <LiteBackdrop /> : this.props.children;
  }
}

export function SpaceScene() {
  const cameraLive = useKiosk((s) => s.cameraLive);
  const lite = useMemo(() => shouldUseLiteMode(), []);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  if (lite) return <LiteBackdrop />;

  return (
    <SceneBoundary>
      <div className="absolute inset-0">
        <Canvas
          dpr={[1, 1.5]}
          frameloop={cameraLive ? "demand" : "always"}
          camera={{ position: [0, 3.2, 8.6], fov: 44, near: 0.1, far: 100 }}
          gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
        >
          <SolarSystem reduced={reduced} />
        </Canvas>
      </div>
    </SceneBoundary>
  );
}
