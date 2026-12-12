'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'

type Parte = 'hair' | 'tops' | 'bottoms' | 'shoes'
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

const ACHATAR: Record<Parte, boolean> = {
  hair: true,
  tops: false,
  bottoms: true,
  shoes: true,
}

type Cor = { nome: string; hex: string | null }

const ORIGINAL: Cor = { nome: 'Original', hex: null }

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
  { parte: 'hair', label: 'Cabelo', cores: [ORIGINAL, ...PALETA_CABELO] },
  { parte: 'tops', label: 'Blusa', cores: [ORIGINAL, ...PALETA_ROUPA] },
  { parte: 'bottoms', label: 'Calça', cores: [ORIGINAL, ...PALETA_ROUPA] },
  { parte: 'shoes', label: 'Sapato', cores: [ORIGINAL, ...PALETA_ROUPA] },
]

function parteDoMaterial(nome: string): Parte | null {
  const n = nome.toLowerCase()
  if (n.includes('outline')) return null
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

function Avatar({ url, cores }: { url: string; cores: Cores }) {
  const [vrm, setVrm] = useState<VRM | null>(null)
  const originais = useRef(new Map<Mat, Original>())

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

  useFrame((_, delta) => {
    vrm?.update(delta)
  })

  return vrm ? <primitive object={vrm.scene} /> : null
}

export default function ProvadorTeste() {
  const [cores, setCores] = useState<Cores>({
    hair: null,
    tops: null,
    bottoms: null,
    shoes: null,
  })

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        background: '#0a0a0a',
      }}
    >
      <Canvas flat camera={{ position: [0, 0.9, 4.2], fov: 30 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[1, 2, 2]} intensity={1} />
        <Avatar url="/models/avatar-teste.vrm" cores={cores} />
        <OrbitControls target={[0, 0.85, 0]} enablePan={false} />
      </Canvas>

      <div
        style={{
          position: 'absolute',
          top: 24,
          left: 24,
          padding: 16,
          background: 'rgba(20,20,20,0.85)',
          borderRadius: 12,
          color: '#fff',
          fontFamily: 'sans-serif',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {OPCOES.map((o) => (
          <div key={o.parte}>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>
              {o.label}
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                maxWidth: 260,
                alignItems: 'center',
              }}
            >
              {o.cores.map((c) => (
                <button
                  key={c.nome}
                  title={c.nome}
                  onClick={() =>
                    setCores((prev) => ({ ...prev, [o.parte]: c.hex }))
                  }
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    cursor: 'pointer',
                    background: c.hex ?? 'transparent',
                    color: '#fff',
                    fontSize: 12,
                    border:
                      cores[o.parte] === c.hex
                        ? '2px solid #c9a24d'
                        : '1px solid #666',
                  }}
                >
                  {c.hex === null ? '↺' : ''}
                </button>
              ))}
              <label
                title="Cor personalizada"
                style={{
                  position: 'relative',
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  border: '1px dashed #c9a24d',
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
      </div>
    </div>
  )
}