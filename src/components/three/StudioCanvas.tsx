"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { FINISHES, getFinish, type Finish } from "@/lib/finishes";

const TEXTURE_URLS = FINISHES.filter((f) => f.texture).map((f) => f.texture as string);

function makeStoneTexture(): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#D8C8AE";
  ctx.fillRect(0, 0, 512, 512);
  // طبقات حجرية أفقية ناعمة
  for (let y = 0; y < 512; y += 2) {
    const shade = 200 + Math.round(Math.sin(y * 0.05) * 8 + Math.random() * 10 - 5);
    ctx.fillStyle = `rgba(${shade - 14}, ${shade - 28}, ${shade - 48}, 0.35)`;
    ctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * 0.07;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,246,228,${a})` : `rgba(70,55,35,${a})`;
    ctx.fillRect(x, y, 1 + Math.random() * 3, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function ResponsiveCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const persp = camera as THREE.PerspectiveCamera;
    persp.fov = aspect < 0.9 ? 41 : aspect < 1.2 ? 35 : 31;
    persp.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function Scene({
  finishId,
  gloss,
  onReady,
}: {
  finishId: string;
  gloss: "matt" | "gloss";
  onReady?: () => void;
}) {
  const finish = (getFinish(finishId) ?? FINISHES[0]) as Finish;
  const textures = useLoader(THREE.TextureLoader, TEXTURE_URLS);
  const stoneTex = useMemo(() => makeStoneTexture(), []);
  const textureMap = useMemo(() => {
    const map: Record<string, THREE.Texture> = {};
    FINISHES.forEach((f, i) => {
      if (f.texture) {
        const tex = textures[TEXTURE_URLS.indexOf(f.texture)];
        if (tex) {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = 8;
          map[f.id] = tex;
        }
      }
      void i;
    });
    return map;
  }, [textures]);

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  const finMaterial = useMemo(() => {
    const glossy = gloss === "gloss";
    if (finish.type === "wood") {
      return new THREE.MeshPhysicalMaterial({
        map: textureMap[finish.id] ?? null,
        color: textureMap[finish.id] ? "#ffffff" : finish.color,
        roughness: glossy ? 0.22 : 0.55,
        metalness: 0.05,
        clearcoat: glossy ? 0.65 : 0.12,
        clearcoatRoughness: glossy ? 0.18 : 0.45,
        envMapIntensity: glossy ? 1.15 : 0.75,
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: finish.color,
      roughness: glossy ? 0.16 : 0.52,
      metalness: 0.2,
      clearcoat: glossy ? 0.75 : 0.14,
      clearcoatRoughness: glossy ? 0.14 : 0.5,
      envMapIntensity: glossy ? 1.2 : 0.85,
    });
  }, [finish, gloss, textureMap]);

  useEffect(() => {
    return () => finMaterial.dispose();
  }, [finMaterial]);

  const finPositions = [-0.86, -0.43, 0, 0.43, 0.86];

  return (
    <>
      <ResponsiveCamera />
      <ambientLight intensity={0.4} />
      <directionalLight
        castShadow
        position={[3.5, 5.5, 4.5]}
        intensity={2.2}
        color="#fff1d8"
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-3.2}
        shadow-camera-right={3.2}
        shadow-camera-top={4.2}
        shadow-camera-bottom={-1.5}
        shadow-camera-near={0.5}
        shadow-camera-far={16}
      />
      <directionalLight position={[-4, 2.5, 3]} intensity={0.55} color="#bcd2ff" />
      <spotLight position={[-2.5, 4.5, 1.5]} angle={0.55} penumbra={1} intensity={1.4} color="#ffd489" />

      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={5} color="#ffe4bd" scale={[9, 4, 1]} position={[3, 5, 6]} target={[0, 1.3, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#cfdcff" scale={[7, 3, 1]} position={[-6, 3, 2]} target={[0, 1.3, 0]} />
        <Lightformer form="circle" intensity={2.6} color="#f2b300" scale={3} position={[5, 1.5, -4]} target={[0, 1.3, 0]} />
        <Lightformer form="rect" intensity={0.7} color="#ffffff" scale={[10, 10, 1]} position={[0, -4, 0]} target={[0, 1.3, 0]} />
      </Environment>

      <group position={[0, 0, 0]}>
        {/* قاعدة العرض */}
        <mesh position={[0, 0.06, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.7, 1.78, 0.12, 72]} />
          <meshPhysicalMaterial color="#131417" roughness={0.5} metalness={0.45} clearcoat={0.2} />
        </mesh>
        <mesh position={[0, 0.123, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.62, 0.012, 12, 96]} />
          <meshStandardMaterial color="#E0A800" metalness={1} roughness={0.28} envMapIntensity={1.2} />
        </mesh>

        {/* الجدار الحجري */}
        <mesh position={[0, 1.42, -0.42]} castShadow receiveShadow>
          <boxGeometry args={[2.52, 2.56, 0.16]} />
          <meshStandardMaterial map={stoneTex ?? undefined} color={stoneTex ? "#ffffff" : "#D6C6AD"} roughness={0.9} metalness={0.02} />
        </mesh>
        {/* غطاء علوي داكن للجدار */}
        <mesh position={[0, 2.74, -0.42]} castShadow>
          <boxGeometry args={[2.62, 0.06, 0.24]} />
          <meshStandardMaterial color="#1B1C1F" roughness={0.45} metalness={0.5} />
        </mesh>

        {/* شرائح الألومنيوم */}
        {finPositions.map((x) => (
          <RoundedBox
            key={x}
            args={[0.155, 2.56, 0.13]}
            radius={0.028}
            smoothness={4}
            position={[x, 1.42, 0.02]}
            castShadow
            receiveShadow
            material={finMaterial}
          />
        ))}

        {/* دعامات خلفية تربط الشرائح بالجدار */}
        {finPositions.map((x) => (
          <mesh key={`b-${x}`} position={[x, 1.42, -0.12]}>
            <boxGeometry args={[0.06, 2.4, 0.18]} />
            <meshStandardMaterial color="#17181B" roughness={0.5} metalness={0.5} />
          </mesh>
        ))}
      </group>

      <ContactShadows position={[0, 0.005, 0]} scale={12} far={3.2} blur={2.2} opacity={0.55} resolution={256} frames={1} color="#000000" />

      <OrbitControls
        makeDefault
        target={[0, 1.38, 0]}
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={Math.PI / 2 - 0.42}
        maxPolarAngle={Math.PI / 2 - 0.02}
        autoRotate
        autoRotateSpeed={0.55}
      />
    </>
  );
}

/** يوقف الدوران التلقائي عند احترام المستخدم لتقليل الحركة */
function AutoRotateGuard({ reduced }: { reduced: boolean }) {
  const controls = useThree((s) => s.controls) as { autoRotate?: boolean; update?: () => void } | null;
  useEffect(() => {
    if (!controls) return;
    controls.autoRotate = !reduced;
    controls.update?.();
  }, [controls, reduced]);
  return null;
}

/** في وضع الرسم عند الطلب (تقليل الحركة): يعيد الرسم عند تغيير التشطيب أو اللمعان */
function RedrawOnChange({ finishId, gloss, active }: { finishId: string; gloss: string; active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (active) invalidate();
  }, [finishId, gloss, active, invalidate]);
  return null;
}

function Spin() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.position.y = 0;
  });
  return <group ref={ref} />;
}

export default function StudioCanvas({
  finishId,
  gloss,
  onReady,
  active = true,
}: {
  finishId: string;
  gloss: "matt" | "gloss";
  onReady?: () => void;
  active?: boolean;
}) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <Canvas
      shadows
      frameloop={reduced ? "demand" : active ? "always" : "never"}
      dpr={[1, 1.5]}
      camera={{ fov: 32, position: [4.1, 3.0, 6.0], near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
      }}
      style={{ position: "absolute", inset: 0 }}
      aria-label="عرض ثلاثي الأبعاد لشرائح ألومنيوم مغطاة بالتشطيب المختار"
      role="img"
    >
      <Suspense fallback={null}>
        <Scene finishId={finishId} gloss={gloss} onReady={onReady} />
        <AutoRotateGuard reduced={reduced} />
        <RedrawOnChange finishId={finishId} gloss={gloss} active={reduced || active} />
        <Spin />
      </Suspense>
    </Canvas>
  );
}
