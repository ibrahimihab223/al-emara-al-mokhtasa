"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";

interface ColumnDef {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** لون موحّد */
  color?: string;
  /** مفتاح خامة خشابية */
  wood?: "espresso" | "walnut" | "honey" | "oak";
  roughness?: number;
  metalness?: number;
}

const WOOD_URLS: Record<NonNullable<ColumnDef["wood"]>, string> = {
  espresso: "/images/wood-espresso.jpg",
  walnut: "/images/wood-walnut.jpg",
  honey: "/images/wood-honey.jpg",
  oak: "/images/wood-oak.jpg",
};

/** تركيبة الأعمدة المستوحاة من غلاف الهوية: ألومنيوم مطلي بألوان موحدة وخشابية */
const COLUMNS: ColumnDef[] = [
  { x: -0.42, z: 0.08, w: 0.74, d: 0.74, h: 4.75, color: "#F2B300", roughness: 0.36, metalness: 0.2 },
  { x: 0.6, z: -0.62, w: 0.62, d: 0.62, h: 3.55, color: "#24272C", roughness: 0.42, metalness: 0.3 },
  { x: -1.24, z: 0.26, w: 0.62, d: 0.62, h: 2.95, color: "#2B2F35", roughness: 0.45, metalness: 0.28 },
  { x: 0.05, z: 0.64, w: 0.58, d: 0.58, h: 3.25, wood: "honey", roughness: 0.5 },
  { x: 0.84, z: 0.16, w: 0.66, d: 0.66, h: 2.92, color: "#C7B08E", roughness: 0.56, metalness: 0.12 },
  { x: 1.44, z: -0.32, w: 0.54, d: 0.54, h: 2.25, color: "#1F2227", roughness: 0.44, metalness: 0.3 },
  { x: -0.56, z: 0.84, w: 0.5, d: 0.5, h: 1.65, wood: "walnut", roughness: 0.5 },
  { x: 0.64, z: 0.88, w: 0.66, d: 0.66, h: 1.18, color: "#23262B", roughness: 0.42, metalness: 0.3 },
  { x: -1.08, z: 0.9, w: 0.48, d: 0.48, h: 0.98, color: "#2A2D33", roughness: 0.42, metalness: 0.3 },
  { x: -0.98, z: -0.5, w: 0.5, d: 0.5, h: 2.5, color: "#DED4C2", roughness: 0.52, metalness: 0.1 },
  { x: 1.06, z: 0.64, w: 0.46, d: 0.46, h: 0.9, color: "#26292E", roughness: 0.42, metalness: 0.3 },
  { x: 1.7, z: 0.14, w: 0.42, d: 0.42, h: 1.45, wood: "espresso", roughness: 0.5 },
];

function roundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + d - r);
  shape.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  shape.lineTo(x + r, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

/** مقطع أنبوب ألومنيوم مجوّف بزوايا ناعمة */
function makeTubeGeometry(w: number, d: number, h: number, wall = 0.055): THREE.ExtrudeGeometry {
  const outer = roundedRectShape(w, d, Math.min(w, d) * 0.1);
  const inner = roundedRectShape(w - wall * 2, d - wall * 2, Math.min(w, d) * 0.045);
  outer.holes.push(new THREE.Path(inner.getPoints(10)));
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function Column({ def, textures }: { def: ColumnDef; textures: Record<string, THREE.Texture> }) {
  const geometry = useMemo(() => makeTubeGeometry(def.w, def.d, def.h), [def.w, def.d, def.h]);

  const materials = useMemo(() => {
    const cap = new THREE.MeshPhysicalMaterial({
      color: "#C2C6CC",
      metalness: 0.96,
      roughness: 0.28,
      envMapIntensity: 1.35,
    });
    const side = def.wood
      ? new THREE.MeshPhysicalMaterial({
          map: textures[def.wood],
          color: "#ffffff",
          roughness: def.roughness ?? 0.5,
          metalness: 0.06,
          clearcoat: 0.22,
          clearcoatRoughness: 0.4,
          envMapIntensity: 0.75,
        })
      : new THREE.MeshPhysicalMaterial({
          color: def.color ?? "#24272C",
          roughness: def.roughness ?? 0.42,
          metalness: def.metalness ?? 0.25,
          clearcoat: 0.32,
          clearcoatRoughness: 0.3,
          envMapIntensity: 0.95,
        });
    return [cap, side];
  }, [def, textures]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      materials.forEach((m) => m.dispose());
    };
  }, [geometry, materials]);

  return <mesh geometry={geometry} material={materials} position={[def.x, 0, def.z]} />;
}

function Scene({
  locale,
  onReady,
  reduced,
}: {
  locale: "ar" | "en";
  onReady?: () => void;
  reduced: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const { viewport, camera } = useThree();

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const map: Record<string, THREE.Texture> = {};
    (Object.keys(WOOD_URLS) as Array<keyof typeof WOOD_URLS>).forEach((key) => {
      const tex = loader.load(WOOD_URLS[key]);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(0.6, 0.15);
      tex.anisotropy = 4;
      map[key] = tex;
    });
    return map;
  }, []);

  const wide = viewport.width > 6.6;
  const targetX = wide ? (locale === "ar" ? -viewport.width * 0.185 : viewport.width * 0.185) : 0;
  const targetScale = wide ? 1 : Math.max(0.52, Math.min(0.8, viewport.width / 4.5));
  const targetY = wide ? 0 : 0.92;

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const isReduced = reduced;
    const px = isReduced ? 0 : state.pointer.x;
    const py = isReduced ? 0 : state.pointer.y;

    g.position.x = THREE.MathUtils.damp(g.position.x, targetX, 3.2, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, targetY, 3.2, dt);
    const s = THREE.MathUtils.damp(g.scale.x, targetScale, 3.2, dt);
    g.scale.setScalar(s);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, isReduced ? 0 : Math.sin(t * 0.16) * 0.06 + px * 0.2, 2.4, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, isReduced ? 0 : py * -0.03, 2.4, dt);

    camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.32, 2.2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.95 + py * 0.16, 2.2, dt);
    camera.lookAt(targetX * 0.72, wide ? 2.2 : 2.45, 0);
  });

  return (
    <>
      <ambientLight intensity={0.38} />
      <directionalLight position={[5, 9, 6]} intensity={1.7} color="#fff0d2" />
      <directionalLight position={[-7, 4, 3]} intensity={0.65} color="#b8d0ff" />
      <spotLight position={[0, 9, 2]} angle={0.5} penumbra={1} intensity={1.6} color="#ffd98a" />

      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={5} color="#ffe3b8" scale={[12, 5, 1]} position={[2, 6, -9]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#cfdcff" scale={[9, 2.5, 1]} position={[-9, 2.5, 3]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={3} color="#f2b300" scale={4.5} position={[8, 1.5, 4]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.9} color="#ffffff" scale={[14, 14, 1]} position={[0, -7, 0]} target={[0, 0, 0]} />
      </Environment>

      <group ref={group} position={[targetX, targetY, 0]} scale={targetScale}>
        {COLUMNS.map((def, i) => (
          <Column key={i} def={def} textures={textures} />
        ))}
      </group>

      <ContactShadows
        position={[0, -0.01, 0.2]}
        scale={30}
        far={6}
        blur={2.4}
        opacity={0.72}
        resolution={256}
        frames={1}
        color="#000000"
      />
    </>
  );
}

export default function HeroCanvas({
  locale,
  onReady,
  active = true,
  reduced = false,
}: {
  locale: "ar" | "en";
  onReady?: () => void;
  active?: boolean;
  reduced?: boolean;
}) {
  return (
    <Canvas
      frameloop={reduced ? "demand" : active ? "always" : "never"}
      dpr={[1, 1.5]}
      camera={{ fov: 30, position: [0, 2.95, 10.6], near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      aria-label="مجسّم ثلاثي الأبعاد لأنابيب ألومنيوم مطلية بألوان موحدة وتشطيبات خشابية"
      role="img"
      style={{ position: "absolute", inset: 0 }}
    >
      <Scene locale={locale} onReady={onReady} reduced={reduced} />
    </Canvas>
  );
}
