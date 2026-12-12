"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { VRM, VRMLoaderPlugin, VRMUtils, type VRMHumanBoneName } from "@pixiv/three-vrm";
import type { AvatarConfig, CoresAvatar, Parte } from "@/lib/avatar";

/* ---------- poses ---------- */

type V3 = [number, number, number];
type Ancora = "ombro" | "mao" | "cotovelo";

type Pose = {
  id: string;
  label: string;
  ancora: Ancora;
  perna: number; // altura da alça (m)
  recuo: number; // quanto a bolsa vai pra frente do corpo (m)
  punho: number; // 0 = mão solta, 1 = mão fechada
  // d = sinal do braço direito do avatar, e = sinal do esquerdo
  ossos: (d: number, e: number) => Record<string, V3>;
};

type Postura = {
  quad: number; // queda do quadril do lado livre
  giro: number; // giro do corpo
  olhar: number; // giro da cabeça (pra olhar pra frente)
  cab: number; // inclinação da cabeça
  livre: number; // dobra da perna livre
};

// Corpo inteiro: peso na perna esquerda, perna direita (livre) relaxada
function postura(d: number, e: number, o: Postura): Record<string, V3> {
  const q = o.quad;
  return {
    hips: [0, -d * o.giro, -d * q],
    spine: [0.015, d * o.giro * 0.5, d * q * 0.7],
    chest: [0, d * o.giro * 0.5, d * q * 0.4],
    neck: [0, d * o.olhar * 0.3, 0],
    head: [0.03, d * o.olhar, -d * o.cab],
    leftUpperLeg: [0, d * o.giro, d * q],
    leftLowerLeg: [0.02, 0, 0],
    leftFoot: [0, 0, 0],
    rightUpperLeg: [-o.livre * 0.6, d * o.giro - d * 0.04, d * q + d * 0.06],
    rightLowerLeg: [o.livre, 0, 0],
    rightFoot: [-o.livre * 0.4, d * 0.05, 0],
    leftShoulder: [0, 0, 0],
    rightShoulder: [0, 0, 0],
    // braço esquerdo solto, levemente dobrado
    leftUpperArm: [-0.08, 0, -e * 1.3],
    leftLowerArm: [0, -e * 0.4, 0],
  };
}

export const POSES: Pose[] = [
  {
    id: "ombro",
    label: "No ombro",
    ancora: "ombro",
    perna: 0.36,
    recuo: 0.1,
    punho: 0.5,
    ossos: (d, e) => ({
      ...postura(d, e, { quad: 0.045, giro: 0.1, olhar: 0.1, cab: 0.05, livre: 0.22 }),
      rightShoulder: [0, 0, -d * 0.05],
      rightUpperArm: [-0.1, -d * 0.1, -d * 1.22],
      rightLowerArm: [0, -d * 0.7, 0],
    }),
  },
  {
    id: "mao",
    label: "Na mão",
    ancora: "mao",
    perna: 0.12,
    recuo: 0,
    punho: 1,
    ossos: (d, e) => ({
      ...postura(d, e, { quad: 0.035, giro: 0.08, olhar: 0.08, cab: 0.03, livre: 0.18 }),
      rightShoulder: [0, 0, -d * 0.04],
      rightUpperArm: [-0.12, -d * 0.05, -d * 1.3],
      rightLowerArm: [0, -d * 0.35, 0],
    }),
  },
  {
    id: "braco",
    label: "No braço",
    ancora: "cotovelo",
    perna: 0.12,
    recuo: 0,
    punho: 0.7,
    ossos: (d, e) => ({
      ...postura(d, e, { quad: 0.04, giro: 0.14, olhar: 0.14, cab: 0.07, livre: 0.2 }),
      rightUpperArm: [-0.2, -d * 0.1, -d * 1.2],
      rightLowerArm: [0, -d * 1.5, 0],
      leftUpperArm: [-0.15, 0, -e * 1.25],
      leftLowerArm: [0, -e * 0.5, 0],
    }),
  },
  {
    id: "cintura",
    label: "Cintura",
    ancora: "ombro",
    perna: 0.36,
    recuo: 0.1,
    punho: 0.5,
    ossos: (d, e) => ({
      ...postura(d, e, { quad: 0.07, giro: 0.12, olhar: 0.12, cab: 0.07, livre: 0.28 }),
      rightShoulder: [0, 0, -d * 0.05],
      rightUpperArm: [-0.1, -d * 0.1, -d * 1.22],
      rightLowerArm: [0, -d * 0.7, 0],
      leftUpperArm: [0, e * 0.3, -e * 0.95],
      leftLowerArm: [0, -e * 0.3, -e * 1.75],
    }),
  },
];

const BRACOS = [
  "rightUpperArm",
  "rightLowerArm",
  "leftUpperArm",
  "leftLowerArm",
] as const;

const OSSOS_POSE = [
  ...BRACOS,
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "leftShoulder",
  "rightShoulder",
  "leftUpperLeg",
  "leftLowerLeg",
  "leftFoot",
  "rightUpperLeg",
  "rightLowerLeg",
  "rightFoot",
] as const;

/* ---------- cores do avatar ---------- */

type Mat = THREE.Material & {
  color: THREE.Color;
  map: THREE.Texture | null;
  shadeColorFactor: THREE.Color;
  shadeMultiplyTexture: THREE.Texture | null;
  isOutline?: boolean;
};

type Original = {
  color: THREE.Color;
  map: THREE.Texture | null;
  shade: THREE.Color;
  shadeMap: THREE.Texture | null;
};

// true = pinta tudo da cor escolhida (cor chapada); false = mantém o desenho
const ACHATAR: Record<Parte, boolean> = {
  skin: true,
  eyes: false,
  hair: true,
  tops: false,
  bottoms: true,
  shoes: true,
};

function parteDoMaterial(nome: string): Parte | null {
  const n = nome.toLowerCase();
  if (n.includes("outline")) return null;
  if (n.includes("skin")) return "skin";
  if (n.includes("eyeiris")) return "eyes";
  if (n.includes("hair")) return "hair";
  if (n.includes("tops")) return "tops";
  if (n.includes("bottoms")) return "bottoms";
  if (n.includes("shoes")) return "shoes";
  return null;
}

const cacheBranco = new Map<THREE.Texture, THREE.Texture>();

function brancoComAlpha(orig: THREE.Texture): THREE.Texture {
  const cached = cacheBranco.get(orig);
  if (cached) return cached;
  const img = orig.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement;
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = orig.flipY;
  tex.colorSpace = orig.colorSpace;
  tex.wrapS = orig.wrapS;
  tex.wrapT = orig.wrapT;
  tex.needsUpdate = true;
  cacheBranco.set(orig, tex);
  return tex;
}

/* ---------- bolsa ---------- */

const BOLSA_L = 0.25;
const BOLSA_A = 0.17;
const BOLSA_P = 0.08;
const UP = new THREE.Vector3(0, 1, 0);

function texturaCroche(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#8a8a8a";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const cx = x * 16 + (y % 2 ? 8 : 0) + 8;
      const cy = y * 16 + 8;
      const g = ctx.createRadialGradient(cx, cy - 2, 1, cx, cy, 10);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.55, "#bcbcbc");
      g.addColorStop(1, "#4a4a4a");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 8, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function criarBolsa(cor: string) {
  const textura = texturaCroche();
  const matCorpo = new THREE.MeshStandardMaterial({
    color: cor,
    map: textura,
    roughness: 1,
    metalness: 0,
  });
  const matAlca = new THREE.MeshStandardMaterial({ color: cor, roughness: 1 });
  const geoCorpo = new RoundedBoxGeometry(BOLSA_L, BOLSA_A, BOLSA_P, 4, 0.025);
  const geoAlca = new THREE.CylinderGeometry(0.0075, 0.0075, 1, 8);

  const grupo = new THREE.Group();
  const corpo = new THREE.Mesh(geoCorpo, matCorpo);
  const alcaE = new THREE.Mesh(geoAlca, matAlca);
  const alcaD = new THREE.Mesh(geoAlca, matAlca);
  grupo.add(corpo, alcaE, alcaD);

  const dispose = () => {
    textura.dispose();
    matCorpo.dispose();
    matAlca.dispose();
    geoCorpo.dispose();
    geoAlca.dispose();
  };
  return { grupo, corpo, alcaE, alcaD, dispose };
}

function ligar(cil: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  cil.position.copy(a).addScaledVector(dir, 0.5);
  cil.quaternion.setFromUnitVectors(UP, dir.normalize());
  cil.scale.set(1, len, 1);
}

/* ---------- cena ---------- */

function Cena({
  config,
  pose,
  onPronto,
}: {
  config: AvatarConfig;
  pose: Pose;
  onPronto: () => void;
}) {
  const [vrm, setVrm] = useState<VRM | null>(null);
  const originais = useRef(new Map<Mat, Original>());
  const lados = useRef({ d: 1, e: -1 });
  const atual = useRef<Record<string, V3>>({});
  const tempo = useRef(0);
  const est = useRef({
    perna: pose.perna,
    recuo: pose.recuo,
    punho: pose.punho,
    w: { ombro: 0, mao: 0, cotovelo: 0 } as Record<Ancora, number>,
    iniciado: false,
  });
  const bolsa = useMemo(() => criarBolsa(config.corBolsa), [config.corBolsa]);
  const tmp = useMemo(
    () => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      hang: new THREE.Vector3(),
      centro: new THREE.Vector3(),
      cantoE: new THREE.Vector3(),
      cantoD: new THREE.Vector3(),
      eul: new THREE.Euler(),
    }),
    []
  );

  useEffect(() => () => bolsa.dispose(), [bolsa]);

  // carrega o modelo
  useEffect(() => {
    let cancelado = false;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load(config.url, (gltf) => {
      if (cancelado) return;
      const v = gltf.userData.vrm as VRM;
      VRMUtils.rotateVRM0(v);
      v.scene.traverse((o) => {
        o.frustumCulled = false;
      });
      setVrm(v);
    });
    return () => {
      cancelado = true;
    };
  }, [config.url]);

  // descobre o lado de cada braço + ordem de rotação anatômica
  useEffect(() => {
    if (!vrm) return;
    vrm.scene.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    const lado = (n: "leftUpperArm" | "rightUpperArm") => {
      const osso = vrm.humanoid.getNormalizedBoneNode(n);
      if (!osso) return 0;
      osso.getWorldPosition(p);
      return Math.sign(p.x) || 1;
    };
    lados.current = { d: lado("rightUpperArm"), e: lado("leftUpperArm") };
    BRACOS.forEach((n) => {
      const o = vrm.humanoid.getNormalizedBoneNode(n);
      if (o) o.rotation.order = "ZYX";
    });
    onPronto();
  }, [vrm, onPronto]);

  // aplica as cores
  useEffect(() => {
    if (!vrm) return;
    const cores: CoresAvatar = config.cores;
    vrm.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const lista = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      lista.forEach((m) => {
        const mat = m as Mat;
        if (mat.isOutline) return;
        const parte = parteDoMaterial(mat.name);
        if (!parte || !mat.color || !mat.shadeColorFactor) return;
        if (!originais.current.has(mat)) {
          originais.current.set(mat, {
            color: mat.color.clone(),
            map: mat.map,
            shade: mat.shadeColorFactor.clone(),
            shadeMap: mat.shadeMultiplyTexture,
          });
        }
        const orig = originais.current.get(mat)!;
        const hex = cores[parte];
        if (hex === null) {
          mat.color.copy(orig.color);
          mat.map = orig.map;
          mat.shadeColorFactor.copy(orig.shade);
          mat.shadeMultiplyTexture = orig.shadeMap;
        } else {
          mat.color.set(hex);
          mat.shadeColorFactor.copy(mat.color).multiplyScalar(0.7);
          if (ACHATAR[parte]) {
            if (orig.map) mat.map = brancoComAlpha(orig.map);
            if (orig.shadeMap) mat.shadeMultiplyTexture = brancoComAlpha(orig.shadeMap);
          }
        }
        mat.needsUpdate = true;
      });
    });
  }, [vrm, config.cores]);

  useFrame((_, delta) => {
    if (!vrm) return;
    const dt = Math.min(delta, 0.05);
    tempo.current += dt;
    const t = tempo.current;
    const h = vrm.humanoid;
    const { d, e } = lados.current;
    const s = est.current;
    const k = 1 - Math.exp(-dt * 3.2);

    // piscadinha
    const ciclo = t % 4;
    const piscar = ciclo > 3.8 ? Math.sin(((ciclo - 3.8) / 0.2) * Math.PI) : 0;
    vrm.expressionManager?.setValue("blink", piscar);
    vrm.expressionManager?.setValue("happy", 0.25);

    // pose: vai suavemente até os ângulos alvo
    const alvo = pose.ossos(d, e);
    const respiro = Math.sin(t * 1.8);
    const balanco2 = Math.sin(t * 0.55);
    const extra: Record<string, V3> = {
      chest: [respiro * 0.014, 0, 0],
      spine: [respiro * 0.006, 0, d * balanco2 * 0.012],
      hips: [0, 0, -d * balanco2 * 0.012],
      leftShoulder: [0, 0, -e * respiro * 0.012],
      rightShoulder: [0, 0, -d * respiro * 0.012],
      head: [
        Math.sin(t * 0.8) * 0.02,
        Math.sin(t * 0.5) * 0.04 + Math.sin(t * 0.23) * 0.03,
        Math.sin(t * 0.37) * 0.015,
      ],
      leftUpperArm: [Math.sin(t * 0.7) * 0.015, 0, 0],
    };
    OSSOS_POSE.forEach((nome) => {
      const osso = h.getNormalizedBoneNode(nome);
      if (!osso) return;
      const a = alvo[nome] ?? [0, 0, 0];
      const c = (atual.current[nome] ??= [...a] as V3);
      if (!s.iniciado) {
        c[0] = a[0];
        c[1] = a[1];
        c[2] = a[2];
      }
      c[0] += (a[0] - c[0]) * k;
      c[1] += (a[1] - c[1]) * k;
      c[2] += (a[2] - c[2]) * k;
      const x = extra[nome] ?? [0, 0, 0];
      osso.rotation.set(c[0] + x[0], c[1] + x[1], c[2] + x[2]);
    });

    // dedos: soltos ou fechados na alça
    s.punho += (pose.punho - s.punho) * k;
    const falanges: [string, number][] = [
      ["Proximal", 0.3],
      ["Intermediate", 0.4],
      ["Distal", 0.2],
    ];
    (
      [
        ["right", d, s.punho],
        ["left", e, 0],
      ] as const
    ).forEach(([lado, sinal, fecha]) => {
      ["Index", "Middle", "Ring", "Little"].forEach((dedo) => {
        falanges.forEach(([f, curva]) => {
          const osso = h.getNormalizedBoneNode(`${lado}${dedo}${f}` as VRMHumanBoneName);
          if (osso) osso.rotation.z = -sinal * curva * (1 + fecha * 2.2);
        });
      });
    });

    vrm.scene.updateMatrixWorld(true);

    // âncoras da bolsa (posição no mundo)
    const pos = (n: VRMHumanBoneName, out: THREE.Vector3) => {
      const o = h.getNormalizedBoneNode(n);
      if (o) o.getWorldPosition(out);
      return out;
    };
    const ombro = pos("rightUpperArm", new THREE.Vector3()).add(tmp.a.set(0, 0.055, 0));
    const mao = pos("rightMiddleProximal", new THREE.Vector3());
    const cotovelo = pos("rightLowerArm", new THREE.Vector3()).lerp(
      pos("rightHand", tmp.b),
      0.7
    );

    (Object.keys(s.w) as Ancora[]).forEach((a) => {
      s.w[a] += ((pose.ancora === a ? 1 : 0) - s.w[a]) * k;
    });
    if (!s.iniciado) {
      (Object.keys(s.w) as Ancora[]).forEach((a) => (s.w[a] = pose.ancora === a ? 1 : 0));
      s.iniciado = true;
    }
    const wt = s.w.ombro + s.w.mao + s.w.cotovelo || 1;
    tmp.hang
      .set(0, 0, 0)
      .addScaledVector(ombro, s.w.ombro / wt)
      .addScaledVector(mao, s.w.mao / wt)
      .addScaledVector(cotovelo, s.w.cotovelo / wt);

    s.perna += (pose.perna - s.perna) * k;
    s.recuo += (pose.recuo - s.recuo) * k;

    // corpo da bolsa pendurado na âncora
    const balanco = Math.sin(t * 1.6) * 0.035 * (1 - s.w.ombro / wt * 0.6);
    tmp.centro.set(
      tmp.hang.x,
      tmp.hang.y - s.perna - BOLSA_A / 2,
      tmp.hang.z + s.recuo
    );
    bolsa.corpo.position.copy(tmp.centro);
    bolsa.corpo.rotation.set(0, 0, balanco);

    // alças: do topo da bolsa até a âncora
    tmp.eul.set(0, 0, balanco);
    tmp.cantoE.set(-(BOLSA_L / 2 - 0.035), BOLSA_A / 2 - 0.004, 0).applyEuler(tmp.eul).add(tmp.centro);
    tmp.cantoD.set(BOLSA_L / 2 - 0.035, BOLSA_A / 2 - 0.004, 0).applyEuler(tmp.eul).add(tmp.centro);
    ligar(bolsa.alcaE, tmp.cantoE, tmp.hang);
    ligar(bolsa.alcaD, tmp.cantoD, tmp.hang);

    vrm.update(dt);
  });

  return (
    <>
      {vrm && <primitive object={vrm.scene} />}
      {vrm && <primitive object={bolsa.grupo} />}
    </>
  );
}

function SombraChao() {
  const textura = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(60,45,30,0.45)");
    g.addColorStop(0.5, "rgba(60,45,30,0.18)");
    g.addColorStop(1, "rgba(60,45,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} scale={[1, 0.7, 1]}>
      <planeGeometry args={[1.4, 1.4]} />
      <meshBasicMaterial map={textura} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/* ---------- componente ---------- */

export default function AvatarProvador({
  config,
  ativo,
  poseInicial,
}: {
  config: AvatarConfig;
  ativo: boolean;
  poseInicial?: string;
}) {
  const [poseId, setPoseId] = useState(poseInicial ?? POSES[0].id);
  const [girar, setGirar] = useState(false);
  const [pronto, setPronto] = useState(false);
  const pose = POSES.find((p) => p.id === poseId) ?? POSES[0];
  const aoPronto = useCallback(() => setPronto(true), []);

  return (
    <div className="det-avatar">
      <Canvas
        flat
        dpr={[1, 1.5]}
        frameloop={ativo ? "always" : "never"}
        camera={{ position: [0, 0.97, 3.5], fov: 30 }}
      >
        <ambientLight intensity={1.2} color="#fffdf9" />
        <directionalLight position={[1.5, 2.5, 3]} intensity={1.4} color="#fffaf2" />
        <directionalLight position={[-2, 1.5, 2]} intensity={0.6} color="#ffffff" />
        <Cena config={config} pose={pose} onPronto={aoPronto} />
        <SombraChao />
        <OrbitControls
          makeDefault
          target={[0, 0.72, 0]}
          enablePan={false}
          enableZoom={false}
          minPolarAngle={1.5}
          maxPolarAngle={1.5}
          autoRotate={girar}
          autoRotateSpeed={3}
        />
      </Canvas>

      {!pronto && <span className="av-load">Carregando avatar…</span>}
      {pronto && <span className="av-hint">Arraste para girar</span>}

      <button
        type="button"
        className={`av-btn av-spin ${girar ? "on" : ""}`}
        onClick={() => setGirar((g) => !g)}
      >
        ↻ 360°
      </button>

      <div className="av-poses">
        {POSES.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`av-btn ${p.id === poseId ? "on" : ""}`}
            onClick={() => setPoseId(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}