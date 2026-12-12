'use client'

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ElementRef,
} from 'react'
import * as THREE from 'three'
import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from '@react-three/fiber'
import {
  OrbitControls,
  GizmoHelper,
  GizmoViewport,
} from '@react-three/drei'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {
  VRM,
  VRMLoaderPlugin,
  VRMUtils,
  type VRMHumanBoneName,
} from '@pixiv/three-vrm'

type Parte = 'skin' | 'eyes' | 'hair' | 'tops' | 'bottoms' | 'shoes'
type Cores = Record<Parte, string | null>

type Mat = THREE.Material & {
  color: THREE.Color
  map: THREE.Texture | null
  shadeColorFactor: THREE.Color
  shadeMultiplyTexture: THREE.Texture | null
  isOutline?: boolean
}

type Original = {
  color: THREE.Color
  map: THREE.Texture | null
  shade: THREE.Color
  shadeMap: THREE.Texture | null
}

// true = tira o desenho da textura e pinta tudo da cor escolhida (cor "chapada")
// false = mantém o desenho e só dá uma tonalizada por cima
const ACHATAR: Record<Parte, boolean> = {
  skin: true,
  eyes: false,
  hair: true,
  tops: false,
  bottoms: true,
  shoes: true,
}

type Cor = { nome: string; hex: string | null }

const ORIGINAL: Cor = { nome: 'Original', hex: null }

const PALETA_PELE: Cor[] = [
  { nome: 'Porcelana', hex: '#f6dccb' },
  { nome: 'Clara', hex: '#efc9a8' },
  { nome: 'Média', hex: '#d9a57b' },
  { nome: 'Morena', hex: '#b97b50' },
  { nome: 'Parda escura', hex: '#8d5a3b' },
  { nome: 'Negra', hex: '#5a3825' },
  { nome: 'Retinta', hex: '#3e2518' },
]

const PALETA_OLHOS: Cor[] = [
  { nome: 'Castanho', hex: '#5a3a22' },
  { nome: 'Mel', hex: '#a9703a' },
  { nome: 'Verde', hex: '#4f7a4a' },
  { nome: 'Azul', hex: '#3f6fa8' },
  { nome: 'Cinza', hex: '#7d8a96' },
  { nome: 'Preto', hex: '#1a1a1a' },
  { nome: 'Violeta', hex: '#7a4fa8' },
]

const PALETA_CABELO: Cor[] = [
  { nome: 'Preto', hex: '#1a1a1a' },
  { nome: 'Castanho escuro', hex: '#3b2417' },
  { nome: 'Castanho', hex: '#6b4226' },
  { nome: 'Caramelo', hex: '#a56a3a' },
  { nome: 'Ruivo', hex: '#a8481f' },
  { nome: 'Loiro mel', hex: '#c9954d' },
  { nome: 'Loiro dourado', hex: '#e6c27a' },
  { nome: 'Platinado', hex: '#f0e2b8' },
  { nome: 'Cinza', hex: '#9a9a9a' },
]

const PALETA_ROUPA: Cor[] = [
  { nome: 'Branco', hex: '#ffffff' },
  { nome: 'Off-white', hex: '#f4efe6' },
  { nome: 'Creme', hex: '#eadfc8' },
  { nome: 'Bege', hex: '#d6bf9a' },
  { nome: 'Areia', hex: '#c4a77d' },
  { nome: 'Dourado', hex: '#c9a24d' },
  { nome: 'Caramelo', hex: '#a9703a' },
  { nome: 'Terra', hex: '#8a6a43' },
  { nome: 'Marrom', hex: '#5c4033' },
  { nome: 'Vinho', hex: '#6d2b3a' },
  { nome: 'Oliva', hex: '#6b6b3a' },
  { nome: 'Marinho', hex: '#1f2a44' },
  { nome: 'Cinza', hex: '#8a8a8a' },
  { nome: 'Preto', hex: '#1a1a1a' },
]

const OPCOES: { parte: Parte; label: string; cores: Cor[] }[] = [
  { parte: 'skin', label: 'Pele', cores: [ORIGINAL, ...PALETA_PELE] },
  { parte: 'eyes', label: 'Olhos', cores: [ORIGINAL, ...PALETA_OLHOS] },
  { parte: 'hair', label: 'Cabelo', cores: [ORIGINAL, ...PALETA_CABELO] },
  { parte: 'tops', label: 'Blusa', cores: [ORIGINAL, ...PALETA_ROUPA] },
  { parte: 'bottoms', label: 'Calça', cores: [ORIGINAL, ...PALETA_ROUPA] },
  { parte: 'shoes', label: 'Sapato', cores: [ORIGINAL, ...PALETA_ROUPA] },
]

// Expressões que já vêm dentro do modelo
const EXPRESSOES: { id: string; label: string }[] = [
  { id: 'neutral', label: 'Neutro' },
  { id: 'happy', label: 'Feliz' },
  { id: 'relaxed', label: 'Relaxado' },
  { id: 'sad', label: 'Triste' },
  { id: 'angry', label: 'Bravo' },
  { id: 'surprised', label: 'Surpreso' },
]

function parteDoMaterial(nome: string): Parte | null {
  const n = nome.toLowerCase()
  if (n.includes('outline')) return null
  if (n.includes('skin')) return 'skin'
  if (n.includes('eyeiris')) return 'eyes'
  if (n.includes('hair')) return 'hair'
  if (n.includes('tops')) return 'tops'
  if (n.includes('bottoms')) return 'bottoms'
  if (n.includes('shoes')) return 'shoes'
  return null
}

const cacheBranco = new Map<THREE.Texture, THREE.Texture>()

function brancoComAlpha(orig: THREE.Texture): THREE.Texture {
  const cached = cacheBranco.get(orig)
  if (cached) return cached
  const img = orig.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.flipY = orig.flipY
  tex.colorSpace = orig.colorSpace
  tex.wrapS = orig.wrapS
  tex.wrapT = orig.wrapT
  tex.needsUpdate = true
  cacheBranco.set(orig, tex)
  return tex
}

function Avatar({
  url,
  cores,
  expressao,
}: {
  url: string
  cores: Cores
  expressao: string
}) {
  const [vrm, setVrm] = useState<VRM | null>(null)
  const originais = useRef(new Map<Mat, Original>())
  const tempo = useRef(0)
  const bracos = useRef({ esq: 0, dir: 0 })
  // Troque pra false se quiser voltar pra pose de braços abertos (T)
  const animarParado = true
  const reacao = useRef<{ id: string; inicio: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))
    loader.load(url, (gltf) => {
      if (cancelled) return
      const loaded = gltf.userData.vrm as VRM
      VRMUtils.rotateVRM0(loaded)
      setVrm(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [url])

  // Aplica as cores
  useEffect(() => {
    if (!vrm) return

    vrm.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const lista = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      lista.forEach((m) => {
        const mat = m as Mat
        if (mat.isOutline) return
        const parte = parteDoMaterial(mat.name)
        if (!parte || !mat.color || !mat.shadeColorFactor) return

        if (!originais.current.has(mat)) {
          originais.current.set(mat, {
            color: mat.color.clone(),
            map: mat.map,
            shade: mat.shadeColorFactor.clone(),
            shadeMap: mat.shadeMultiplyTexture,
          })
        }
        const orig = originais.current.get(mat)!
        const hex = cores[parte]

        if (hex === null) {
          mat.color.copy(orig.color)
          mat.map = orig.map
          mat.shadeColorFactor.copy(orig.shade)
          mat.shadeMultiplyTexture = orig.shadeMap
        } else {
          mat.color.set(hex)
          mat.shadeColorFactor.copy(mat.color).multiplyScalar(0.7)
          if (ACHATAR[parte]) {
            if (orig.map) mat.map = brancoComAlpha(orig.map)
            if (orig.shadeMap)
              mat.shadeMultiplyTexture = brancoComAlpha(orig.shadeMap)
          }
        }
        mat.needsUpdate = true
      })
    })
  }, [vrm, cores])

  // Aplica a expressão do rosto
  useEffect(() => {
    if (!vrm?.expressionManager) return
    EXPRESSOES.forEach((e) => vrm.expressionManager!.setValue(e.id, 0))
    if (expressao !== 'neutral') {
      vrm.expressionManager.setValue(expressao, 1)
    }
  }, [vrm, expressao])

  // Descobre de que lado cada braço está (pra baixar pro lado certo)
  useEffect(() => {
    if (!vrm) return
    vrm.scene.updateMatrixWorld(true)
    const pos = new THREE.Vector3()
    const lado = (nome: 'leftUpperArm' | 'rightUpperArm') => {
      const osso = vrm.humanoid.getNormalizedBoneNode(nome)
      if (!osso) return 0
      osso.getWorldPosition(pos)
      return Math.sign(pos.x)
    }
    bracos.current = {
      esq: lado('leftUpperArm'),
      dir: lado('rightUpperArm'),
    }
  }, [vrm])

  useFrame((_, delta) => {
    if (!vrm) return
    tempo.current += delta
    const t = tempo.current

    // Piscadinha automática a cada 4 segundos
    const ciclo = t % 4
    const piscar = ciclo > 3.8 ? Math.sin(((ciclo - 3.8) / 0.2) * Math.PI) : 0
    vrm.expressionManager?.setValue('blink', piscar)

    // Reação ao clique (sorrir ou se assustar)
    let intensidade = 0
    let reacaoId = ''
    let tempoReacao = 0
    const r = reacao.current
    if (r) {
      tempoReacao = t - r.inicio
      const duracao = 1.8
      if (tempoReacao >= duracao) {
        reacao.current = null
      } else {
        reacaoId = r.id
        intensidade =
          tempoReacao < 0.15
            ? tempoReacao / 0.15
            : Math.min(1, (duracao - tempoReacao) / 0.4)
      }
    }

    // Mistura a expressão escolhida no painel com a reação
    EXPRESSOES.forEach((e) => {
      const base = e.id === expressao ? 1 : 0
      const valor =
        e.id === reacaoId
          ? Math.max(intensidade, base * (1 - intensidade))
          : base * (1 - intensidade)
      vrm.expressionManager?.setValue(e.id, valor)
    })

    // Pulinho: de alegria (sorrindo) ou de susto (assustada)
    let pulo = 0
    if (reacaoId === 'happy') {
      pulo = Math.abs(Math.sin(tempoReacao * 7)) * 0.03 * intensidade
    } else if (reacaoId === 'surprised' && tempoReacao < 0.3) {
      pulo = Math.sin((tempoReacao / 0.3) * Math.PI) * 0.06
    }
    vrm.scene.position.setY(pulo)

    if (animarParado) {
      const h = vrm.humanoid
      const respiro = Math.sin(t * 1.8)

      // Braços baixados, balançando de leve junto com a respiração
      const bracoEsq = h.getNormalizedBoneNode('leftUpperArm')
      const bracoDir = h.getNormalizedBoneNode('rightUpperArm')
      const abaixar = 1.4 + respiro * 0.015
      if (bracoEsq) bracoEsq.rotation.z = -bracos.current.esq * abaixar
      if (bracoDir) bracoDir.rotation.z = -bracos.current.dir * abaixar

      // Cotovelos dobrados de leve (braço solto, relaxado)
      const antebracoEsq = h.getNormalizedBoneNode('leftLowerArm')
      const antebracoDir = h.getNormalizedBoneNode('rightLowerArm')
      if (antebracoEsq) antebracoEsq.rotation.y = -bracos.current.esq * 0.3
      if (antebracoDir) antebracoDir.rotation.y = -bracos.current.dir * 0.3

      // Dedos meio curvados (mão solta)
      const falanges: [string, number][] = [
        ['Proximal', 0.3],
        ['Intermediate', 0.4],
        ['Distal', 0.2],
      ]
      const maos: ['left' | 'right', number][] = [
        ['left', bracos.current.esq],
        ['right', bracos.current.dir],
      ]
      maos.forEach(([lado, sinal]) => {
        ['Index', 'Middle', 'Ring', 'Little'].forEach((dedo) => {
          falanges.forEach(([falange, curva]) => {
            const nome = `${lado}${dedo}${falange}` as VRMHumanBoneName
            const osso = h.getNormalizedBoneNode(nome)
            if (osso) osso.rotation.z = -sinal * curva
          })
        })
      })

      // Peito sobe e desce (respiração)
      const peito = h.getNormalizedBoneNode('chest') ?? h.getNormalizedBoneNode('spine')
      if (peito) {
        // Se assusta: o corpo joga pra trás por um instante
        const recuo = reacaoId === 'surprised' ? -0.15 * intensidade : 0
        peito.rotation.x = respiro * 0.012 + recuo
      }

      // Cabeça balançando de leve, como se olhasse em volta
      const cabeca = h.getNormalizedBoneNode('head')
      if (cabeca) {
        cabeca.rotation.y = Math.sin(t * 0.5) * 0.08
        cabeca.rotation.x = Math.sin(t * 0.8) * 0.03
        // Sorrindo: inclina a cabecinha
        cabeca.rotation.z = reacaoId === 'happy' ? 0.1 * intensidade : 0
      }
    }

    vrm.update(delta)
  })

  // Clique: no rosto ela sorri, no corpo ela se assusta
  const reagir = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (!vrm) return
    const pescoco = vrm.humanoid.getNormalizedBoneNode('neck')
    const alturaPescoco = pescoco
      ? pescoco.getWorldPosition(new THREE.Vector3()).y
      : 1.3
    const id = e.point.y > alturaPescoco ? 'happy' : 'surprised'
    reacao.current = { id, inicio: tempo.current }
  }

  return vrm ? (
    <primitive
      object={vrm.scene}
      onClick={reagir}
    />
  ) : null
}

type Vista = { id: string; n: number }

const VISTAS: Record<
  string,
  { label: string; pos: [number, number, number]; alvo: [number, number, number] }
> = {
  corpo: { label: 'Corpo todo', pos: [0, 0.9, 4.2], alvo: [0, 0.85, 0] },
  rosto: { label: 'Rosto', pos: [0, 1.4, 1.3], alvo: [0, 1.35, 0] },
  pes: { label: 'Pés', pos: [0, 0.25, 2.2], alvo: [0, 0.1, 0] },
}

function Controles({ vista }: { vista: Vista }) {
  const ref = useRef<ElementRef<typeof OrbitControls>>(null)
  const camera = useThree((state) => state.camera)

  // Sempre que clicar num botão de vista, a câmera vai pra lá
  useEffect(() => {
    const v = VISTAS[vista.id]
    camera.position.set(...v.pos)
    if (ref.current) {
      ref.current.target.set(...v.alvo)
      ref.current.update()
    }
  }, [vista, camera])

  return (
    <OrbitControls
      ref={ref}
      makeDefault
      enablePan
      enableZoom
      mouseButtons={{
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      }}
      minDistance={0.4}
      maxDistance={12}
    />
  )
}

function SombraChao() {
  const textura = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const ctx = canvas.getContext('2d')!
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, 'rgba(60,45,30,0.55)')
    g.addColorStop(0.5, 'rgba(60,45,30,0.22)')
    g.addColorStop(1, 'rgba(60,45,30,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(canvas)
  }, [])

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} scale={[1, 0.7, 1]}>
      <planeGeometry args={[1.4, 1.4]} />
      <meshBasicMaterial
        map={textura}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}

// Cores do site da Ahava
const TINTA = '#2b2927'
const MARFIM = '#faf7f2'
const OURO = '#e0c095'
const OURO_ESCURO = '#9a7b4f'
const LINHA = '#ede7de'

const SEM_COR: Cores = {
  skin: null,
  eyes: null,
  hair: null,
  tops: null,
  bottoms: null,
  shoes: null,
}

function estiloPilula(ativo: boolean): CSSProperties {
  return {
    padding: '6px 14px',
    borderRadius: 999,
    cursor: 'pointer',
    fontFamily: 'var(--font-label), sans-serif',
    fontSize: 12,
    letterSpacing: '0.04em',
    background: ativo ? TINTA : 'rgba(255,255,255,0.75)',
    color: ativo ? MARFIM : TINTA,
    border: `1px solid ${ativo ? TINTA : OURO}`,
    transition: 'all 0.2s ease',
  }
}

function estiloBolinha(hex: string | null, ativo: boolean): CSSProperties {
  return {
    width: 26,
    height: 26,
    padding: 0,
    borderRadius: '50%',
    cursor: 'pointer',
    background: hex ?? '#ffffff',
    color: TINTA,
    fontSize: 13,
    lineHeight: 1,
    border: '1px solid rgba(43,41,39,0.15)',
    boxShadow: ativo ? `0 0 0 2px ${MARFIM}, 0 0 0 4px ${OURO_ESCURO}` : 'none',
    transition: 'box-shadow 0.15s ease',
  }
}

const estiloRotulo: CSSProperties = {
  fontFamily: 'var(--font-label), sans-serif',
  fontSize: 11,
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  color: OURO_ESCURO,
  marginBottom: 8,
}

export default function ProvadorTeste() {
  const [cores, setCores] = useState<Cores>(SEM_COR)
  const [expressao, setExpressao] = useState('neutral')
  const [vista, setVista] = useState<Vista>({ id: 'corpo', n: 0 })

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background:
          'radial-gradient(ellipse at 50% 38%, #fffdf9 0%, #f3ece2 55%, #e6dccb 100%)',
      }}
    >
      <style>{`.painel-ahava{scrollbar-width:thin;scrollbar-color:${OURO} transparent}`}</style>

      <Canvas flat dpr={[1, 1.5]} camera={{ position: [0, 0.9, 4.2], fov: 30 }}>
        <ambientLight intensity={1.2} color="#fffdf9" />
        <directionalLight position={[1.5, 2.5, 3]} intensity={1.4} color="#fffaf2" />
        <directionalLight position={[-2, 1.5, 2]} intensity={0.6} color="#ffffff" />
        <Avatar
          url="/models/avatar-teste.vrm"
          cores={cores}
          expressao={expressao}
        />
        <SombraChao />
        <Controles vista={vista} />
        <GizmoHelper alignment="bottom-left" margin={[140, 90]}>
          <GizmoViewport
            axisColors={['#c2563f', '#6f9a52', '#4a7ab0']}
            labelColor="#ffffff"
            hideNegativeAxes
          />
        </GizmoHelper>
      </Canvas>

      <div
        style={{
          position: 'absolute',
          top: 24,
          left: 24,
          display: 'flex',
          gap: 8,
        }}
      >
        {Object.entries(VISTAS).map(([id, v]) => (
          <button
            key={id}
            onClick={() => setVista((prev) => ({ id, n: prev.n + 1 }))}
            style={estiloPilula(false)}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div
        className="painel-ahava"
        style={{
          position: 'absolute',
          top: 24,
          right: 24,
          width: 300,
          maxHeight: 'calc(100vh - 48px)',
          overflowY: 'auto',
          padding: 20,
          background: 'rgba(250,247,242,0.95)',
          border: `1px solid ${LINHA}`,
          borderRadius: 20,
          boxShadow: '0 12px 40px rgba(43,41,39,0.12)',
          color: TINTA,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              fontFamily: 'var(--font-display), serif',
              fontSize: 22,
              letterSpacing: '0.28em',
              paddingLeft: '0.28em',
            }}
          >
            AHAVA
          </div>
          <div
            style={{
              fontFamily: 'var(--font-label), sans-serif',
              fontSize: 11,
              letterSpacing: '0.22em',
              textTransform: 'uppercase',
              color: OURO_ESCURO,
              marginTop: 2,
            }}
          >
            Provador
          </div>
        </div>

        <div style={{ height: 1, background: LINHA }} />

        <div>
          <div style={estiloRotulo}>Expressão</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {EXPRESSOES.map((e) => (
              <button
                key={e.id}
                onClick={() => setExpressao(e.id)}
                style={estiloPilula(expressao === e.id)}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>

        {OPCOES.map((o) => (
          <div key={o.parte}>
            <div style={estiloRotulo}>{o.label}</div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 9,
                alignItems: 'center',
                padding: 3,
              }}
            >
              {o.cores.map((c) => (
                <button
                  key={c.nome}
                  title={c.nome}
                  onClick={() =>
                    setCores((prev) => ({ ...prev, [o.parte]: c.hex }))
                  }
                  style={estiloBolinha(c.hex, cores[o.parte] === c.hex)}
                >
                  {c.hex === null ? '↺' : ''}
                </button>
              ))}
              <label
                title="Cor personalizada"
                style={{
                  position: 'relative',
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  border: `1px solid ${OURO}`,
                  background:
                    'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)',
                }}
              >
                <input
                  type="color"
                  value={cores[o.parte] ?? '#ffffff'}
                  onChange={(e) =>
                    setCores((prev) => ({ ...prev, [o.parte]: e.target.value }))
                  }
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer',
                  }}
                />
              </label>
            </div>
          </div>
        ))}

        <div style={{ height: 1, background: LINHA }} />

        <button
          onClick={() => {
            setCores(SEM_COR)
            setExpressao('neutral')
          }}
          style={{ ...estiloPilula(false), alignSelf: 'center' }}
        >
          Limpar tudo
        </button>
      </div>
    </div>
  )
}