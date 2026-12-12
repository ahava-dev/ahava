"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRM, VRMLoaderPlugin, VRMUtils, type VRMHumanBoneName } from "@pixiv/three-vrm";
import { VRMAnimationLoaderPlugin, createVRMAnimationClip } from "@pixiv/three-vrm-animation";
import { createClient } from "@/lib/supabase/client";
import { POSES } from "@/app/[categoria]/[slug]/AvatarProvador";

type V3 = [number, number, number];
type Ossos = Record<string, V3>;
type Lados = { d: number; e: number };

type PoseSalva = {
  id: string;
  nome: string;
  cliente_nome: string | null;
  modelo_url: string;
  ossos: Ossos;
  punho_d: number;
  punho_e: number;
  expressao: string | null;
  expressao_forca: number | null;
};

const BONES: { id: string; label: string }[] = [
  { id: "head", label: "Cabeça" },
  { id: "neck", label: "Pescoço" },
  { id: "chest", label: "Peito" },
  { id: "spine", label: "Coluna" },
  { id: "hips", label: "Quadril" },
  { id: "leftShoulder", label: "Ombro E" },
  { id: "rightShoulder", label: "Ombro D" },
  { id: "leftUpperArm", label: "Braço E" },
  { id: "rightUpperArm", label: "Braço D" },
  { id: "leftLowerArm", label: "Antebraço E" },
  { id: "rightLowerArm", label: "Antebraço D" },
  { id: "leftUpperLeg", label: "Coxa E" },
  { id: "rightUpperLeg", label: "Coxa D" },
  { id: "leftLowerLeg", label: "Canela E" },
  { id: "rightLowerLeg", label: "Canela D" },
  { id: "leftFoot", label: "Pé E" },
  { id: "rightFoot", label: "Pé D" },
];

const ARTICULACOES_ZYX = ["leftUpperArm", "leftLowerArm", "rightUpperArm", "rightLowerArm"];
const FALANGES: [string, number][] = [
  ["Proximal", 0.3],
  ["Intermediate", 0.4],
  ["Distal", 0.2],
];
const URL_PADRAO = "/models/avatar-teste.vrm";

const EXPRESSOES = [
  { id: "neutral", label: "Neutro", emoji: "😐" },
  { id: "happy", label: "Feliz", emoji: "😊" },
  { id: "relaxed", label: "Relaxada", emoji: "😌" },
  { id: "surprised", label: "Surpresa", emoji: "😮" },
  { id: "sad", label: "Triste", emoji: "😢" },
  { id: "angry", label: "Brava", emoji: "😠" },
  { id: "blinkLeft", label: "Piscadinha", emoji: "😉" },
  { id: "blink", label: "Olhos fechados", emoji: "😑" },
];

type Base = { id: string; label: string; ossos: (d: number, e: number) => Ossos };

const BASES: Base[] = [
  ...POSES,
  {
    id: "passeio",
    label: "Passeio (foto)",
    ossos: (d, e) => ({
      hips: [0, -d * 0.08, -d * 0.04],
      spine: [0.02, d * 0.04, d * 0.03],
      chest: [0, d * 0.04, d * 0.02],
      neck: [0, 0, 0],
      head: [0.02, 0, -d * 0.03],
      leftShoulder: [0, 0, 0],
      rightShoulder: [0, 0, -d * 0.05],
      // andando: perna esquerda à frente, direita atrás
      leftUpperLeg: [-0.14, d * 0.08, d * 0.05],
      leftLowerLeg: [0.04, 0, 0],
      leftFoot: [0.1, 0, 0],
      rightUpperLeg: [0.1, d * 0.05, d * 0.09],
      rightLowerLeg: [0.14, 0, 0],
      rightFoot: [-0.14, 0, 0],
      // braço da bolsa: dobrado, mão perto do peito
      rightUpperArm: [-0.25, -d * 0.25, -d * 1.3],
      rightLowerArm: [0, -d * 1.75, 0],
      // braço livre: mão no quadril
      leftUpperArm: [0, e * 0.3, -e * 1.0],
      leftLowerArm: [0, -e * 0.3, -e * 1.75],
    }),
  },
];

const zerado = (): Ossos => Object.fromEntries(BONES.map((b) => [b.id, [0, 0, 0] as V3]));
const graus = (r: number) => Math.round((r * 180) / Math.PI);

function espelhar(o: Ossos): Ossos {
  const out: Ossos = {};
  Object.entries(o).forEach(([nome, [x, y, z]]) => {
    const par = nome.startsWith("left")
      ? "right" + nome.slice(4)
      : nome.startsWith("right")
        ? "left" + nome.slice(5)
        : nome;
    out[par] = [x, -y, -z];
  });
  return out;
}

/* ---------- cena ---------- */

type Dados = { ossos: Ossos; punhoD: number; punhoE: number; sel: string; expressao: string; forca: number };
type Vrma = { url: string; tempo: number };

function Cena({
  url,
  dados,
  vrma,
  onLido,
  onSel,
  onPronto,
  onErro,
}: {
  url: string;
  dados: Dados;
  vrma: Vrma | null;
  onLido: (o: Ossos | null) => void;
  onSel: (id: string) => void;
  onPronto: (l: Lados) => void;
  onErro: () => void;
}) {
  const [vrm, setVrm] = useState<VRM | null>(null);
  const lados = useRef<Lados>({ d: 1, e: -1 });
  const ref = useRef(dados);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    ref.current = dados;
  });

  const marcadores = useMemo(() => {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.022, 16, 16);
    BONES.forEach((b) => {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: "#9a7b4f", transparent: true, opacity: 0.9, depthTest: false })
      );
      m.renderOrder = 10;
      m.userData.bone = b.id;
      g.add(m);
    });
    return g;
  }, []);

  useEffect(() => {
    let cancelado = false;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load(
      url,
      (gltf) => {
        if (cancelado) return;
        const v = gltf.userData.vrm as VRM;
        VRMUtils.rotateVRM0(v);
        v.scene.traverse((o) => {
          o.frustumCulled = false;
        });
        setVrm(v);
      },
      undefined,
      () => {
        if (!cancelado) onErro();
      }
    );
    return () => {
      cancelado = true;
    };
  }, [url, onErro]);

  useEffect(() => {
    if (!vrm) return;
    vrm.scene.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    const lado = (n: "leftUpperArm" | "rightUpperArm") => {
      vrm.humanoid.getNormalizedBoneNode(n)?.getWorldPosition(p);
      return Math.sign(p.x) || 1;
    };
    lados.current = { d: lado("rightUpperArm"), e: lado("leftUpperArm") };
    ARTICULACOES_ZYX.forEach((n) => {
      const o = vrm.humanoid.getNormalizedBoneNode(n as VRMHumanBoneName);
      if (o) o.rotation.order = "ZYX";
    });
    onPronto(lados.current);
  }, [vrm, onPronto]);

  useEffect(() => {
    if (!vrm || !vrma) return;
    let cancelado = false;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
    loader.load(
      vrma.url,
      (gltf) => {
        if (cancelado) return;
        const anim = gltf.userData.vrmAnimations?.[0];
        if (!anim) {
          onLido(null);
          return;
        }
        const clip = createVRMAnimationClip(anim, vrm);
        const mixer = new THREE.AnimationMixer(vrm.scene);
        mixer.clipAction(clip).play();
        mixer.setTime(Math.min(vrma.tempo, clip.duration));
        const out: Ossos = {};
        BONES.forEach((b) => {
          const o = vrm.humanoid.getNormalizedBoneNode(b.id as VRMHumanBoneName);
          if (!o) return;
          const eu = new THREE.Euler().setFromQuaternion(o.quaternion, o.rotation.order);
          out[b.id] = [eu.x, eu.y, eu.z];
        });
        mixer.stopAllAction();
        mixer.uncacheRoot(vrm.scene);
        onLido(out);
      },
      undefined,
      () => onLido(null)
    );
    return () => {
      cancelado = true;
    };
  }, [vrm, vrma, onLido]);

  useFrame((_, delta) => {
    if (!vrm) return;
    const h = vrm.humanoid;
    const { ossos, punhoD, punhoE, sel, expressao, forca } = ref.current;
    const { d, e } = lados.current;

    BONES.forEach((b) => {
      const o = h.getNormalizedBoneNode(b.id as VRMHumanBoneName);
      const v = ossos[b.id];
      if (o && v) o.rotation.set(v[0], v[1], v[2]);
    });

    (
      [
        ["right", d, punhoD],
        ["left", e, punhoE],
      ] as const
    ).forEach(([lado, sinal, fecha]) => {
      ["Index", "Middle", "Ring", "Little"].forEach((dedo) => {
        FALANGES.forEach(([f, curva]) => {
          const o = h.getNormalizedBoneNode(`${lado}${dedo}${f}` as VRMHumanBoneName);
          if (o) o.rotation.z = -sinal * curva * (1 + fecha * 2.2);
        });
      });
    });

    const em = vrm.expressionManager;
    if (em) EXPRESSOES.forEach((x) => em.setValue(x.id, x.id === expressao ? forca : 0));

    vrm.update(Math.min(delta, 0.05));
    vrm.scene.updateMatrixWorld(true);

    marcadores.children.forEach((c) => {
      const m = c as THREE.Mesh;
      const o = h.getNormalizedBoneNode(m.userData.bone as VRMHumanBoneName);
      if (o) m.position.copy(o.getWorldPosition(tmp));
      const on = m.userData.bone === sel;
      m.scale.setScalar(on ? 1.5 : 1);
      (m.material as THREE.MeshBasicMaterial).color.set(on ? "#e0c095" : "#9a7b4f");
    });
  });

  return (
    <>
      {vrm && <primitive object={vrm.scene} />}
      {vrm && (
        <primitive
          object={marcadores}
          onPointerDown={(ev: ThreeEvent<PointerEvent>) => {
            const id = ev.object.userData.bone as string | undefined;
            if (id) {
              ev.stopPropagation();
              onSel(id);
            }
          }}
        />
      )}
    </>
  );
}

/* ---------- editor ---------- */

export default function EditorPose() {
  const supabase = useRef(createClient()).current;

  const [url, setUrl] = useState(URL_PADRAO);
  const [ossos, setOssos] = useState<Ossos>(zerado);
  const [punhoD, setPunhoD] = useState(0);
  const [punhoE, setPunhoE] = useState(0);
  const [expressao, setExpressao] = useState("neutral");
  const [forca, setForca] = useState(1);
  const [sel, setSel] = useState("rightUpperArm");
  const [lados, setLados] = useState<Lados>({ d: 1, e: -1 });
  const [pronto, setPronto] = useState(false);
  const [erroModelo, setErroModelo] = useState(false);

  const [id, setId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [cliente, setCliente] = useState("");
  const [salvas, setSalvas] = useState<PoseSalva[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState("");
  const [base, setBase] = useState(BASES[0].id);

  async function recarregar() {
    const { data } = await supabase.from("poses").select("*").order("created_at", { ascending: false });
    setSalvas((data ?? []) as PoseSalva[]);
  }

  useEffect(() => {
    let vivo = true;
    supabase
      .from("poses")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (vivo) setSalvas((data ?? []) as PoseSalva[]);
      });
    return () => {
      vivo = false;
    };
  }, [supabase]);

  const aoPronto = useCallback((l: Lados) => {
    setLados(l);
    setPronto(true);
  }, []);
  const aoErro = useCallback(() => setErroModelo(true), []);
  const [vrma, setVrma] = useState<Vrma | null>(null);
  const [tempoVrma, setTempoVrma] = useState(0);
  const aoLer = useCallback((o: Ossos | null) => {
    setVrma(null);
    if (o) {
      setOssos({ ...zerado(), ...o });
      setMsg("");
    } else setMsg("Não consegui ler esse .vrma");
  }, []);

  const dados: Dados = { ossos, punhoD, punhoE, sel, expressao, forca };
  const valor = ossos[sel] ?? [0, 0, 0];

  function mudar(eixo: 0 | 1 | 2, v: number) {
    setOssos((o) => {
      const c = [...(o[sel] ?? [0, 0, 0])] as V3;
      c[eixo] = v;
      return { ...o, [sel]: c };
    });
  }

  function carregarBase() {
    const p = BASES.find((x) => x.id === base);
    if (p) setOssos({ ...zerado(), ...p.ossos(lados.d, lados.e) });
  }

  function nova() {
    setId(null);
    setNome("");
    setCliente("");
    setOssos(zerado());
    setPunhoD(0);
    setPunhoE(0);
    setExpressao("neutral");
    setForca(1);
    setMsg("");
  }

  function abrir(p: PoseSalva) {
    setId(p.id);
    setNome(p.nome);
    setCliente(p.cliente_nome ?? "");
    setUrl(p.modelo_url);
    setOssos({ ...zerado(), ...p.ossos });
    setPunhoD(p.punho_d);
    setPunhoE(p.punho_e);
    setExpressao(p.expressao ?? "neutral");
    setForca(p.expressao_forca ?? 1);
    setMsg("");
  }

  async function salvar() {
    if (!nome.trim()) {
      setMsg("Dá um nome pra pose.");
      return;
    }
    setSalvando(true);
    setMsg("");
    const linha = {
      nome: nome.trim(),
      cliente_nome: cliente.trim() || null,
      modelo_url: url,
      ossos,
      punho_d: punhoD,
      punho_e: punhoE,
      expressao,
      expressao_forca: forca,
    };
    if (id) {
      const { error } = await supabase.from("poses").update(linha).eq("id", id);
      setMsg(error ? error.message : "Salvo.");
    } else {
      const { data, error } = await supabase.from("poses").insert(linha).select("id").single();
      if (error) setMsg(error.message);
      else {
        setId(data.id);
        setMsg("Salvo.");
      }
    }
    setSalvando(false);
    recarregar();
  }

  async function apagar(p: PoseSalva) {
    if (!confirm(`Apagar a pose "${p.nome}"?`)) return;
    await supabase.from("poses").delete().eq("id", p.id);
    if (p.id === id) nova();
    recarregar();
  }

  return (
    <div className="pe">
      <div className="pe-view">
        <Canvas flat dpr={[1, 1.5]} camera={{ position: [0, 0.97, 3.5], fov: 30 }}>
          <ambientLight intensity={1.2} color="#fffdf9" />
          <directionalLight position={[1.5, 2.5, 3]} intensity={1.4} color="#fffaf2" />
          <directionalLight position={[-2, 1.5, 2]} intensity={0.6} color="#ffffff" />
          <Cena
            key={url}
            url={url}
            dados={dados}
            vrma={vrma}
            onLido={aoLer}
            onSel={setSel}
            onPronto={aoPronto}
            onErro={aoErro}
          />
          <OrbitControls makeDefault target={[0, 0.72, 0]} />
        </Canvas>
        {!pronto && !erroModelo && <span className="av-load">Carregando avatar…</span>}
        {erroModelo && <span className="av-load ad-erro">Não achei o modelo {url}</span>}
        {pronto && <span className="av-hint">Clica numa bolinha pra escolher o osso</span>}
      </div>

      <div className="pe-panel">
        <label className="ad-label">
          Modelo (.vrm)
          <input
            key={url}
            className="ad-input"
            defaultValue={url}
            onBlur={(ev) => {
              const v = ev.target.value.trim();
              if (v && v !== url) {
                setPronto(false);
                setErroModelo(false);
                setUrl(v);
              }
            }}
          />
        </label>

        <div className="pe-bones">
          {BONES.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`av-btn ${b.id === sel ? "on" : ""}`}
              onClick={() => setSel(b.id)}
            >
              {b.label}
            </button>
          ))}
        </div>

        {(["X", "Y", "Z"] as const).map((eixo, i) => (
          <div key={eixo} className="pe-sl">
            <span>{eixo}</span>
            <input
              type="range"
              min={-Math.PI}
              max={Math.PI}
              step={0.01}
              value={valor[i]}
              onChange={(ev) => mudar(i as 0 | 1 | 2, Number(ev.target.value))}
            />
            <output>{graus(valor[i])}°</output>
          </div>
        ))}

        <div className="pe-bar">
          <button type="button" className="av-btn" onClick={() => setOssos((o) => ({ ...o, [sel]: [0, 0, 0] }))}>
            Zerar osso
          </button>
          <button type="button" className="av-btn" onClick={() => setOssos((o) => ({ ...o, ...espelhar(o) }))}>
            Espelhar pose
          </button>
          <button type="button" className="av-btn" onClick={() => setOssos(zerado())}>
            Zerar tudo
          </button>
        </div>

        <div className="pe-sl">
          <span>Mão D</span>
          <input type="range" min={0} max={1} step={0.01} value={punhoD} onChange={(ev) => setPunhoD(Number(ev.target.value))} />
          <output>{Math.round(punhoD * 100)}%</output>
        </div>
        <div className="pe-sl">
          <span>Mão E</span>
          <input type="range" min={0} max={1} step={0.01} value={punhoE} onChange={(ev) => setPunhoE(Number(ev.target.value))} />
          <output>{Math.round(punhoE * 100)}%</output>
        </div>

        <div className="pe-expr">
          {EXPRESSOES.map((x) => (
            <button
              key={x.id}
              type="button"
              className={`pe-expr-btn ${x.id === expressao ? "on" : ""}`}
              onClick={() => setExpressao(x.id)}
            >
              <span className="pe-expr-emoji">{x.emoji}</span>
              <span>{x.label}</span>
            </button>
          ))}
        </div>
        <div className="pe-sl">
          <span>Força</span>
          <input type="range" min={0} max={1} step={0.01} value={forca} onChange={(ev) => setForca(Number(ev.target.value))} />
          <output>{Math.round(forca * 100)}%</output>
        </div>

        <div className="pe-bar">
          <select className="ad-input" value={base} onChange={(ev) => setBase(ev.target.value)}>
            {BASES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button type="button" className="av-btn" onClick={carregarBase}>
            Partir desta pose
          </button>
        </div>

        <label className="ad-label">
          Importar pose (.vrma)
          <input
            type="file"
            accept=".vrma"
            className="ad-input"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              if (f) setVrma({ url: URL.createObjectURL(f), tempo: tempoVrma });
              ev.target.value = "";
            }}
          />
        </label>
        <label className="ad-label">
          Segundo do movimento <span className="ad-dica">(0 = primeiro quadro)</span>
          <input
            type="number"
            min={0}
            step={0.1}
            className="ad-input"
            value={tempoVrma}
            onChange={(ev) => setTempoVrma(Number(ev.target.value))}
          />
        </label>

        <label className="ad-label">
          Nome da pose
          <input className="ad-input" value={nome} onChange={(ev) => setNome(ev.target.value)} />
        </label>
        <label className="ad-label">
          Cliente VIP <span className="ad-dica">(opcional)</span>
          <input className="ad-input" value={cliente} onChange={(ev) => setCliente(ev.target.value)} />
        </label>

        {msg && <p className="ad-erro">{msg}</p>}
        <div className="pe-bar">
          <button type="button" className="close-btn ad-btn" disabled={salvando} onClick={salvar}>
            {salvando ? "Salvando…" : id ? "Atualizar" : "Salvar"}
          </button>
          <button type="button" className="av-btn" onClick={nova}>
            Nova
          </button>
        </div>

        <ul className="pe-salvas">
          {salvas.map((p) => (
            <li key={p.id}>
              <span>
                {p.nome}
                {p.cliente_nome ? ` · ${p.cliente_nome}` : ""}
              </span>
              <span className="ad-item-acoes">
                <button type="button" className="ad-link ad-sair" onClick={() => abrir(p)}>
                  Abrir
                </button>
                <button type="button" className="ad-link ad-sair ad-danger" onClick={() => apagar(p)}>
                  Apagar
                </button>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}