import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { getThemeConfig } from '../../config/themes'
import {
  buildBoardEnvironment,
  createBurstSystem,
  createMiniTileProp,
  createRichTileTexture,
} from '../shared/boardEnvironment3D'
import { getPartyBoard } from './boards'

const TILE_SIZE = 1.62
const TILE_HEIGHT = 0.36
const TILE_TOP_OFFSET = TILE_HEIGHT / 2

const PARTY_TILE_THEME = {
  start: { bg: '#FACC15', accent: '#FEF08A', tag: 'GO' },
  blue: { bg: '#2563EB', accent: '#60A5FA', tag: '+3' },
  red: { bg: '#EF4444', accent: '#FCA5A5', tag: '-3' },
  shop: { bg: '#10B981', accent: '#A7F3D0', tag: 'SHOP' },
  item: { bg: '#06B6D4', accent: '#A5F3FC', tag: 'ITEM' },
  lucky: { bg: '#10B981', accent: '#6EE7B7', tag: 'LUCKY' },
  unlucky: { bg: '#F59E0B', accent: '#FDE68A', tag: 'OOPS' },
  event: { bg: '#8B5CF6', accent: '#DDD6FE', tag: 'EVENT' },
  chanceTime: { bg: '#EC4899', accent: '#FBCFE8', tag: 'CHANCE' },
  bowser: { bg: '#DC2626', accent: '#FCA5A5', tag: 'CHAOS' },
  vs: { bg: '#F97316', accent: '#FEF08A', tag: 'VS' },
  phantom: { bg: '#6D28D9', accent: '#DDD6FE', tag: 'PHANTOM' },
}

const BEACON_TYPES = new Set([
  'shop',
  'item',
  'event',
  'chanceTime',
  'bowser',
  'vs',
  'phantom',
])

function nodeToWorld(board, nodeId) {
  const n = board.nodeMap[nodeId] || board.nodes[0]
  return new THREE.Vector3(n.x, n.y + TILE_TOP_OFFSET, n.z)
}

function getPawnSlotOffset(slotIdx, total) {
  if (total <= 1) return { x: 0, z: 0 }
  if (total === 2) {
    return slotIdx === 0 ? { x: -0.35, z: 0.1 } : { x: 0.35, z: -0.1 }
  }
  if (total === 3) {
    const pts = [
      { x: -0.36, z: 0.22 },
      { x: 0.36, z: 0.22 },
      { x: 0, z: -0.3 },
    ]
    return pts[slotIdx] || { x: 0, z: 0 }
  }
  const pts = [
    { x: -0.32, z: -0.26 },
    { x: 0.32, z: -0.26 },
    { x: -0.32, z: 0.26 },
    { x: 0.32, z: 0.26 },
  ]
  return pts[slotIdx] || { x: 0, z: 0 }
}

function createPartyPawnMesh(variant, hexColor) {
  const group = new THREE.Group()
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    roughness: 0.28,
    metalness: 0.18,
  })
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.5,
    metalness: 0.25,
  })
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.24,
    metalness: 0.65,
  })
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  })

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.14, 18),
    bodyMat,
  )
  base.position.y = 0.07
  base.castShadow = true
  base.receiveShadow = true
  group.add(base)

  const trimRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.028, 8, 20),
    goldMat,
  )
  trimRing.rotation.x = Math.PI / 2
  trimRing.position.y = 0.14
  group.add(trimRing)

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.26, 0.48, 16),
    bodyMat,
  )
  torso.position.y = 0.38
  torso.castShadow = true
  group.add(torso)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), bodyMat)
  head.position.y = 0.78
  head.castShadow = true
  group.add(head)

  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8)
  const leftEye = new THREE.Mesh(eyeGeo, darkMat)
  leftEye.position.set(-0.07, 0.8, 0.19)
  const rightEye = new THREE.Mesh(eyeGeo, darkMat)
  rightEye.position.set(0.07, 0.8, 0.19)
  group.add(leftEye, rightEye)

  const v = variant % 4
  if (v === 0) {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.13, 0.14, 6),
      goldMat,
    )
    crown.position.y = 1.03
    group.add(crown)
  } else if (v === 1) {
    const earGeo = new THREE.ConeGeometry(0.075, 0.2, 6)
    const earL = new THREE.Mesh(earGeo, bodyMat)
    earL.position.set(-0.13, 1.01, 0)
    earL.rotation.z = 0.25
    const earR = new THREE.Mesh(earGeo, bodyMat)
    earR.position.set(0.13, 1.01, 0)
    earR.rotation.z = -0.25
    group.add(earL, earR)
  } else if (v === 2) {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.29, 0.04, 16),
      darkMat,
    )
    brim.position.y = 0.94
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 12), darkMat)
    cone.position.y = 1.13
    group.add(brim, cone)
  } else {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.1), glowMat)
    visor.position.set(0, 0.8, 0.18)
    group.add(visor)
  }

  const activeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.48, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf5b82e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    }),
  )
  activeRing.rotation.x = -Math.PI / 2
  activeRing.position.y = 0.02
  activeRing.name = 'activeRing'
  activeRing.visible = false
  group.add(activeRing)

  // Miniature hovering Ally companion orb (shown when player owns a Party Ally)
  const allyOrbGroup = new THREE.Group()
  const allyOrbCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    }),
  )
  allyOrbCore.name = 'allyOrbCore'
  const allyOrbRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.022, 8, 18),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  )
  allyOrbRing.rotation.x = Math.PI / 2.2
  allyOrbGroup.add(allyOrbCore, allyOrbRing)
  allyOrbGroup.position.set(0.42, 0.94, -0.18)
  allyOrbGroup.name = 'allyOrb'
  allyOrbGroup.visible = false
  group.add(allyOrbGroup)

  return group
}

function buildConnector(a, b, material, width = 0.42) {
  const start = new THREE.Vector3(a.x, a.y - 0.04, a.z)
  const end = new THREE.Vector3(b.x, b.y - 0.04, b.z)
  const dist = start.distanceTo(end)
  const mid = start.clone().add(end).multiplyScalar(0.5)
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.12, dist),
    material,
  )
  bridge.position.copy(mid)
  bridge.lookAt(end)
  bridge.receiveShadow = true
  return bridge
}

function buildPalmTree(x, z, scale = 1) {
  const group = new THREE.Group()
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.88,
  })
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x064e3b,
    emissiveIntensity: 0.25,
    roughness: 0.65,
  })
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.18, 2.2, 7),
    trunkMat,
  )
  trunk.position.y = 1.05
  trunk.rotation.z = 0.14
  trunk.castShadow = true
  group.add(trunk)

  for (let i = 0; i < 5; i += 1) {
    const frond = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 1.35, 5),
      leafMat,
    )
    const a = (i / 5) * Math.PI * 2
    frond.position.set(Math.cos(a) * 0.48 + 0.14, 2.1, Math.sin(a) * 0.48)
    frond.rotation.z = -1.1
    frond.rotation.y = -a
    group.add(frond)
  }
  group.position.set(x, -0.35, z)
  group.scale.setScalar(scale)
  return group
}

function disposeObjectTree(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose()
    if (child.material) {
      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material]
      for (const m of mats) {
        if (m.map) m.map.dispose()
        m.dispose()
      }
    }
  })
}

export default function PartyBoard3D({
  boardId = 'skylineSpire',
  players,
  activePlayerId,
  starNodeId,
  starDropTrigger = 0,
  roamingAlly = null,
  gimmickState = {},
  cameraMode,
  theme = 'obsidian',
  boardCoins = [],
  fxEvent = null,
}) {
  const containerRef = useRef(null)
  const sceneRef = useRef(null)
  const starGroupRef = useRef(null)
  const roamingAllyGroupRef = useRef(null)
  const surgeBridgeRef = useRef(null)
  const lagoonWaterRef = useRef(null)
  const burstRef = useRef(null)
  const shakeRef = useRef(0)
  const flyInActiveRef = useRef(true)
  const pawnEntriesRef = useRef(new Map())
  const coinEntriesRef = useRef(new Map())
  const starDropRef = useRef({ active: false, startMs: 0, burstFired: false })

  const cameraModeRef = useRef(cameraMode)
  const activePlayerIdRef = useRef(activePlayerId)
  const starNodeIdRef = useRef(starNodeId)
  const roamingAllyRef = useRef(roamingAlly)
  const gimmickRef = useRef(gimmickState)

  useEffect(() => {
    if (cameraModeRef.current !== cameraMode) {
      flyInActiveRef.current = false
    }
    if (cameraMode === 'panorama' || cameraMode === 'starFocus') {
      flyInActiveRef.current = false
    }
    cameraModeRef.current = cameraMode
  }, [cameraMode])

  useEffect(() => {
    activePlayerIdRef.current = activePlayerId
  }, [activePlayerId])

  useEffect(() => {
    starNodeIdRef.current = starNodeId
  }, [starNodeId])

  useEffect(() => {
    roamingAllyRef.current = roamingAlly
    if (roamingAllyGroupRef.current) {
      roamingAllyGroupRef.current.visible = Boolean(roamingAlly)
      if (roamingAlly) {
        const body = roamingAllyGroupRef.current.getObjectByName('roamingAllyBody')
        const head = roamingAllyGroupRef.current.getObjectByName('roamingAllyHead')
        const col = new THREE.Color(roamingAlly.color || '#38bdf8')
        if (body?.material) {
          body.material.color.copy(col)
          body.material.emissive.copy(col)
        }
        if (head?.material) {
          head.material.color.copy(col)
          head.material.emissive.copy(col)
        }
      }
    }
  }, [roamingAlly])

  useEffect(() => {
    if (!starDropTrigger) return
    starDropRef.current = {
      active: true,
      startMs: performance.now(),
      burstFired: false,
    }
  }, [starDropTrigger])

  useEffect(() => {
    gimmickRef.current = gimmickState
    if (surgeBridgeRef.current) {
      surgeBridgeRef.current.visible = Boolean(
        gimmickState?.powerSurgeRounds > 0,
      )
    }
  }, [gimmickState])

  // Build 3D Board Diorama for Skyline Spire / Tidepool Atoll / Gilded Express
  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const board = getPartyBoard(boardId)
    const pawnEntries = pawnEntriesRef.current
    const coinEntries = coinEntriesRef.current
    const cfg = getThemeConfig(theme)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(cfg.bgHex)
    scene.fog = new THREE.FogExp2(cfg.bgHex, cfg.fogDensity)
    sceneRef.current = scene

    const width = container.clientWidth || 560
    const height = container.clientHeight || 480

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 175)
    camera.position.set(16, 24, 20)
    flyInActiveRef.current = true
    const flyInStartMs = performance.now()
    const FLY_IN_MS = 1350

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.appendChild(renderer.domElement)

    // Lighting
    scene.add(new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, 0.88))
    const keyLight = new THREE.DirectionalLight(cfg.keyColor, cfg.keyIntensity)
    keyLight.position.set(12, 22, 14)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    const d = 15
    keyLight.shadow.camera.left = -d
    keyLight.shadow.camera.right = d
    keyLight.shadow.camera.top = d
    keyLight.shadow.camera.bottom = -d
    keyLight.shadow.bias = -0.0005
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(
      cfg.rimLightColor,
      cfg.rimLightIntensity,
    )
    rimLight.position.set(-13, 12, -13)
    scene.add(rimLight)

    // Surrounding 3D Diorama & Burst Pool
    const env = buildBoardEnvironment(scene, theme, boardId === 'gildedExpress' ? 12.2 : 10.8)
    const burstSystem = createBurstSystem(scene)
    burstRef.current = burstSystem

    // Board-Specific Animated Handles
    let railSleepers = []
    let steamPoints = null
    let steamPositions = null
    let oceanRingMesh = null

    // ===== BOARD 1: SKYLINE SPIRE =====
    if (boardId === 'skylineSpire') {
      const lowerDeck = new THREE.Mesh(
        new THREE.BoxGeometry(19.6, 0.65, 19.6),
        new THREE.MeshStandardMaterial({
          color: cfg.plinthColor,
          roughness: 0.78,
          metalness: 0.18,
        }),
      )
      lowerDeck.position.y = -0.52
      lowerDeck.receiveShadow = true
      lowerDeck.castShadow = true
      scene.add(lowerDeck)

      const upperDeck = new THREE.Mesh(
        new THREE.CylinderGeometry(6.3, 5.8, 0.36, 8),
        new THREE.MeshStandardMaterial({
          color: cfg.rimColor,
          roughness: 0.58,
          metalness: 0.28,
        }),
      )
      upperDeck.position.set(0, 1.96, -0.2)
      upperDeck.receiveShadow = true
      upperDeck.castShadow = true
      scene.add(upperDeck)

      const upperTrim = new THREE.Mesh(
        new THREE.TorusGeometry(6.25, 0.08, 8, 32),
        new THREE.MeshStandardMaterial({
          color: cfg.lanternColor,
          emissive: cfg.lanternColor,
          emissiveIntensity: 0.6,
        }),
      )
      upperTrim.rotation.x = Math.PI / 2
      upperTrim.position.set(0, 2.15, -0.2)
      scene.add(upperTrim)

      const spireColMat = new THREE.MeshStandardMaterial({
        color: cfg.pillarColor,
        roughness: 0.45,
        metalness: 0.4,
      })
      const spireColGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.4, 8)
      for (const [cx, cz] of [
        [-3.2, -3.2],
        [3.2, -3.2],
        [-3.2, 2.8],
        [3.2, 2.8],
      ]) {
        const col = new THREE.Mesh(spireColGeo, spireColMat)
        col.position.set(cx, 0.8, cz)
        col.castShadow = true
        scene.add(col)
      }

      const bridgeMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.68,
        roughness: 0.2,
        metalness: 0.5,
      })
      const liftMat = new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        emissive: 0xb45309,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.8,
        roughness: 0.2,
      })

      for (const node of board.nodes) {
        for (const nextId of node.next) {
          const target = board.nodeMap[nextId]
          if (!target) continue
          const isLift = node.isExpressLift && nextId === 18
          scene.add(buildConnector(node, target, isLift ? liftMat : bridgeMat))
        }
      }

      const surgeMat = new THREE.MeshStandardMaterial({
        color: 0xffe28a,
        emissive: 0xf5b82e,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.85,
        roughness: 0.15,
      })
      const surgeBridge = buildConnector(
        board.nodeMap[16],
        board.nodeMap[25],
        surgeMat,
        0.52,
      )
      surgeBridge.visible = Boolean(gimmickRef.current?.powerSurgeRounds > 0)
      scene.add(surgeBridge)
      surgeBridgeRef.current = surgeBridge
    }

    // ===== BOARD 2: TIDEPOOL ATOLL =====
    if (boardId === 'tidepoolAtoll') {
      // Shimmering turquoise outer sea disc
      oceanRingMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(14.5, 14.5, 0.3, 40),
        new THREE.MeshStandardMaterial({
          color: 0x0d4f5c,
          emissive: 0x082f3a,
          emissiveIntensity: 0.45,
          roughness: 0.22,
          metalness: 0.35,
        }),
      )
      oceanRingMesh.position.y = -0.68
      oceanRingMesh.receiveShadow = true
      scene.add(oceanRingMesh)

      // Coral sandbank atoll rim
      const sandRing = new THREE.Mesh(
        new THREE.TorusGeometry(8.3, 1.45, 10, 36),
        new THREE.MeshStandardMaterial({
          color: 0xb49567,
          roughness: 0.88,
          metalness: 0.05,
        }),
      )
      sandRing.rotation.x = Math.PI / 2
      sandRing.scale.set(1, 1, 0.32)
      sandRing.position.y = -0.35
      sandRing.receiveShadow = true
      scene.add(sandRing)

      // Central submerged shoal seabed
      const shoalBed = new THREE.Mesh(
        new THREE.CylinderGeometry(6.1, 6.6, 0.32, 28),
        new THREE.MeshStandardMaterial({
          color: 0x8a724d,
          roughness: 0.9,
        }),
      )
      shoalBed.position.y = -0.45
      shoalBed.receiveShadow = true
      scene.add(shoalBed)

      // Rising / Lowering Translucent Lagoon Tide Plane
      const isHigh = gimmickRef.current?.tide === 'high'
      const lagoonWater = new THREE.Mesh(
        new THREE.CylinderGeometry(6.35, 6.35, 0.14, 32),
        new THREE.MeshStandardMaterial({
          color: 0x2dd4bf,
          emissive: 0x0f766e,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: isHigh ? 0.64 : 0.28,
          roughness: 0.15,
          metalness: 0.3,
        }),
      )
      lagoonWater.position.y = isHigh ? 0.24 : -0.34
      scene.add(lagoonWater)
      lagoonWaterRef.current = lagoonWater

      // Stylized perimeter palm islets
      const isletGeo = new THREE.CylinderGeometry(1.1, 1.5, 0.45, 10)
      const isletMat = new THREE.MeshStandardMaterial({
        color: 0xa6895c,
        roughness: 0.88,
      })
      for (const [px, pz, sc] of [
        [-10.4, -7.2, 1.05],
        [10.2, -7.5, 0.95],
        [10.6, 6.8, 1.0],
        [-10.6, 7.6, 0.9],
      ]) {
        const islet = new THREE.Mesh(isletGeo, isletMat)
        islet.position.set(px, -0.45, pz)
        scene.add(islet)
        scene.add(buildPalmTree(px, pz, sc))
      }

      // Raised wooden boardwalk & sandy shoal bridges
      const woodMat = new THREE.MeshStandardMaterial({
        color: 0x7c512c,
        roughness: 0.85,
      })
      const sandBridgeMat = new THREE.MeshStandardMaterial({
        color: 0xd6ba8a,
        roughness: 0.9,
      })

      for (const node of board.nodes) {
        const targets = [...node.next]
        if (node.lowTideShortcutTo !== undefined) {
          targets.push(node.lowTideShortcutTo)
        }
        for (const nextId of targets) {
          const target = board.nodeMap[nextId]
          if (!target) continue
          const isShoal = node.zone === 'shoal' || target.zone === 'shoal'
          scene.add(
            buildConnector(
              node,
              target,
              isShoal ? sandBridgeMat : woodMat,
              isShoal ? 0.36 : 0.48,
            ),
          )
        }
      }
    }

    // ===== BOARD 3: GILDED EXPRESS =====
    if (boardId === 'gildedExpress') {
      const carBodyMat = new THREE.MeshStandardMaterial({
        color: 0x161924,
        roughness: 0.42,
        metalness: 0.45,
      })
      const goldTrimMat = new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        emissive: 0x925f07,
        emissiveIntensity: 0.42,
        roughness: 0.22,
        metalness: 0.8,
      })
      const windowMat = new THREE.MeshStandardMaterial({
        color: 0xffe49e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })

      // 3 Linked Luxury Train Cars: Caboose (-7.8), Lounge (0.0), Engine (+7.8)
      const carConfigs = [
        { cx: -7.8, len: 6.4 },
        { cx: 0.0, len: 6.8 },
        { cx: 7.8, len: 6.4 },
      ]

      for (const { cx, len } of carConfigs) {
        const chassis = new THREE.Mesh(
          new THREE.BoxGeometry(len, 1.05, 6.2),
          carBodyMat,
        )
        chassis.position.set(cx, -0.46, 0)
        chassis.receiveShadow = true
        chassis.castShadow = true
        scene.add(chassis)

        // Gold horizontal trim rails along both flanks
        for (const sz of [-3.12, 3.12]) {
          const stripe = new THREE.Mesh(
            new THREE.BoxGeometry(len + 0.08, 0.14, 0.08),
            goldTrimMat,
          )
          stripe.position.set(cx, -0.05, sz)
          scene.add(stripe)

          // Glowing amber carriage side-windows
          for (let w = -2; w <= 2; w += 1) {
            const win = new THREE.Mesh(
              new THREE.BoxGeometry(0.76, 0.38, 0.06),
              windowMat,
            )
            win.position.set(cx + w * 1.15, -0.48, sz)
            scene.add(win)
          }
        }
      }

      // Brass coupling links between cars
      for (const linkX of [-4.2, 4.2]) {
        const coupler = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.22, 1.4),
          goldTrimMat,
        )
        coupler.position.set(linkX, -0.25, 0)
        scene.add(coupler)
      }

      // Locomotive Nose Cone, Brass Headlamp & Smokestack at +X
      const nose = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.45, 1.8, 16),
        carBodyMat,
      )
      nose.rotation.z = -Math.PI / 2
      nose.position.set(11.6, -0.35, 0)
      nose.castShadow = true
      scene.add(nose)

      const headlamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.25, 16),
        windowMat,
      )
      headlamp.rotation.z = Math.PI / 2
      headlamp.position.set(12.52, -0.2, 0)
      scene.add(headlamp)

      const stack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.22, 1.35, 12),
        goldTrimMat,
      )
      stack.position.set(11.3, 0.85, 0)
      stack.castShadow = true
      scene.add(stack)

      // Glowing Sky-Rail Tracks & Moving Sleepers beneath train
      const railGeo = new THREE.BoxGeometry(34, 0.12, 0.16)
      for (const rz of [-2.4, 2.4]) {
        const rail = new THREE.Mesh(railGeo, goldTrimMat)
        rail.position.set(0, -1.12, rz)
        scene.add(rail)
      }
      const sleeperGeo = new THREE.BoxGeometry(0.36, 0.1, 5.6)
      const sleeperMat = new THREE.MeshStandardMaterial({
        color: 0x3b2f1d,
        emissive: 0x451a03,
        emissiveIntensity: 0.35,
      })
      for (let i = 0; i < 16; i += 1) {
        const sl = new THREE.Mesh(sleeperGeo, sleeperMat)
        sl.position.set(-16 + i * 2.2, -1.18, 0)
        scene.add(sl)
        railSleepers.push(sl)
      }

      // Puffing Locomotive Steam / Spark Motes
      const steamCount = 42
      steamPositions = new Float32Array(steamCount * 3)
      for (let i = 0; i < steamCount; i += 1) {
        steamPositions[i * 3] = 11.3 - Math.random() * 14
        steamPositions[i * 3 + 1] = 1.6 + Math.random() * 2.8
        steamPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.4
      }
      const steamGeo = new THREE.BufferGeometry()
      steamGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(steamPositions, 3),
      )
      steamPoints = new THREE.Points(
        steamGeo,
        new THREE.PointsMaterial({
          color: 0xffe8b6,
          size: 0.42,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        }),
      )
      scene.add(steamPoints)

      // Brass deck walkways connecting tiles
      const deckBridgeMat = new THREE.MeshStandardMaterial({
        color: 0xc2912b,
        roughness: 0.4,
        metalness: 0.55,
      })
      for (const node of board.nodes) {
        for (const nextId of node.next) {
          const target = board.nodeMap[nextId]
          if (!target) continue
          scene.add(buildConnector(node, target, deckBridgeMat, 0.38))
        }
      }
    }

    // ===== EXTRUDED 3D TILES + BEACONS + MINI 3D PROPS =====
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE)
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x151821,
      roughness: 0.72,
    })
    const beaconGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.42, 14, 1, true)
    const beacons = []
    const miniProps = []

    const eventTag =
      boardId === 'tidepoolAtoll'
        ? 'TIDE'
        : boardId === 'gildedExpress'
          ? 'TICKET'
          : 'SURGE'

    for (const node of board.nodes) {
      const themeTile = PARTY_TILE_THEME[node.type] || PARTY_TILE_THEME.blue
      const customTag = node.isExpressLift
        ? 'LIFT'
        : node.type === 'event'
          ? eventTag
          : themeTile.tag

      const topTex = createRichTileTexture({
        size: 192,
        tileNumber: null,
        tileType: node.type,
        bg: themeTile.bg,
        accent: themeTile.accent,
        tag: customTag,
      })
      const topMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.6,
        metalness: 0.08,
      })
      const mesh = new THREE.Mesh(tileGeo, [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ])
      mesh.position.set(node.x, node.y, node.z)
      mesh.receiveShadow = true
      mesh.castShadow = true
      scene.add(mesh)

      const topPos = new THREE.Vector3(node.x, node.y + TILE_TOP_OFFSET, node.z)
      if (BEACON_TYPES.has(node.type)) {
        const b = new THREE.Mesh(
          beaconGeo,
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(themeTile.accent),
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        )
        b.position.set(node.x, node.y + TILE_TOP_OFFSET + 0.21, node.z)
        scene.add(b)
        beacons.push(b)
      }

      const mp = createMiniTileProp(
        node.type,
        topPos,
        node.y + TILE_TOP_OFFSET,
        0.82,
      )
      if (mp) {
        scene.add(mp.mesh)
        miniProps.push(mp)
      }
    }

    // Pulsing 3D Golden Star Pedestal
    const starGroup = new THREE.Group()
    const starCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.85,
      }),
    )
    const starRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe28a }),
    )
    const starBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 2.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf5b82e,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    starBeacon.position.y = 0.2
    starGroup.add(starCore, starRing, starBeacon)
    scene.add(starGroup)
    starGroupRef.current = starGroup

    // Floating 3D Roaming Party Ally Companion + Pulsing Halo Ring
    const allyGroup = new THREE.Group()
    const allyMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.2,
    })
    const allyBody = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.62, 14),
      allyMat,
    )
    allyBody.position.y = 0.36
    allyBody.name = 'roamingAllyBody'
    const allyHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 14),
      allyMat.clone(),
    )
    allyHead.position.y = 0.84
    allyHead.name = 'roamingAllyHead'
    const allyHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.05, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
    )
    allyHalo.rotation.x = Math.PI / 2
    allyHalo.position.y = 0.14
    const allyGoldHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.035, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    )
    allyGoldHalo.position.y = 1.18
    allyGoldHalo.rotation.x = Math.PI / 2
    allyGroup.add(allyBody, allyHead, allyHalo, allyGoldHalo)
    allyGroup.visible = Boolean(roamingAllyRef.current)
    scene.add(allyGroup)
    roamingAllyGroupRef.current = allyGroup

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 320
      const h = container.clientHeight || 320
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    const lookTarget = new THREE.Vector3(0, 0.8, 0)
    const desiredCamPos = new THREE.Vector3(0, 19, 16)
    const desiredLook = new THREE.Vector3(0, 0.8, 0)

    let rafId = 0
    const clock = new THREE.Clock()

    function animate() {
      rafId = requestAnimationFrame(animate)
      const dt = Math.min(0.05, clock.getDelta())
      const elapsed = clock.elapsedTime
      const nowMs = performance.now()

      env.update(elapsed)
      burstSystem.update(dt)

      const beaconOpacity = 0.12 + Math.sin(elapsed * 2.3) * 0.06
      for (const b of beacons) b.material.opacity = beaconOpacity
      for (const mp of miniProps) {
        mp.mesh.rotation.y = elapsed * 1.9 + mp.phase
        mp.mesh.position.y = mp.baseY + Math.sin(elapsed * 2.8 + mp.phase) * 0.08
      }

      // Tidepool Atoll: smoothly rise/lower translucent lagoon water
      if (lagoonWaterRef.current) {
        const isHighTide = gimmickRef.current?.tide === 'high'
        const targetY = (isHighTide ? 0.24 : -0.34) + Math.sin(elapsed * 1.9) * 0.03
        lagoonWaterRef.current.position.y = THREE.MathUtils.lerp(
          lagoonWaterRef.current.position.y,
          targetY,
          0.06,
        )
        const targetOp = isHighTide ? 0.64 : 0.25
        lagoonWaterRef.current.material.opacity = THREE.MathUtils.lerp(
          lagoonWaterRef.current.material.opacity,
          targetOp,
          0.06,
        )
      }
      if (oceanRingMesh) {
        oceanRingMesh.position.y = -0.68 + Math.sin(elapsed * 1.3) * 0.04
      }

      // Gilded Express: scroll rail sleepers & puff locomotive steam
      if (railSleepers.length > 0) {
        for (const sl of railSleepers) {
          sl.position.x -= dt * 6.5
          if (sl.position.x < -17.6) sl.position.x += 35.2
        }
      }
      if (steamPoints && steamPositions) {
        const posAttr = steamPoints.geometry.getAttribute('position')
        for (let i = 0; i < steamPositions.length / 3; i += 1) {
          steamPositions[i * 3] -= dt * 3.8
          steamPositions[i * 3 + 1] += dt * 0.7
          if (steamPositions[i * 3] < -4.5) {
            steamPositions[i * 3] = 11.3
            steamPositions[i * 3 + 1] = 1.55 + Math.random() * 0.3
            steamPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.45
          }
        }
        posAttr.needsUpdate = true
      }

      // Position & animate 3D Golden Star (including float-down drop-in reveal!)
      if (starGroupRef.current && starNodeIdRef.current !== null) {
        const sp = nodeToWorld(board, starNodeIdRef.current)
        let dropOffset = 0
        let spinSpeed = 2.2
        const drop = starDropRef.current
        if (drop.active) {
          const DROP_MS = 1050
          const dtDrop = Math.min(1, (nowMs - drop.startMs) / DROP_MS)
          // Smooth ease-out with subtle landing bounce
          const ease = 1 - Math.pow(1 - dtDrop, 3)
          dropOffset = (1 - ease) * 9.5
          spinSpeed = 2.2 + (1 - ease) * 7.5
          if (dtDrop >= 0.92 && !drop.burstFired) {
            drop.burstFired = true
            burstSystem.spawnBurst(
              new THREE.Vector3(sp.x, sp.y + 0.95, sp.z),
              0xfacc15,
              28,
            )
          }
          if (dtDrop >= 1) {
            drop.active = false
          }
        }
        starGroupRef.current.position.set(
          sp.x,
          sp.y + 1.05 + dropOffset + Math.sin(elapsed * 3.1) * 0.16,
          sp.z,
        )
        starCore.rotation.y = elapsed * spinSpeed
        starRing.rotation.x = elapsed * 1.6
        starRing.rotation.y = elapsed * 1.1
      }

      // Animate Floating Roaming Ally
      if (roamingAllyGroupRef.current && roamingAllyRef.current) {
        const ap = nodeToWorld(board, roamingAllyRef.current.nodeId)
        roamingAllyGroupRef.current.visible = true
        roamingAllyGroupRef.current.position.set(
          ap.x,
          ap.y + 0.18 + Math.sin(elapsed * 3.4) * 0.16,
          ap.z,
        )
        roamingAllyGroupRef.current.rotation.y = elapsed * 1.65
      }

      // Spin Coin Shower 3D coins
      for (const coinEntry of coinEntries.values()) {
        const hover = Math.sin(elapsed * 3.6 + coinEntry.phase) * 0.07
        coinEntry.mesh.position.y = coinEntry.baseY + hover
        coinEntry.mesh.rotation.y = elapsed * 2.8 + coinEntry.phase
      }

      // Animate 3D Pawns
      let activePawnPos = null
      for (const [playerId, entry] of pawnEntries.entries()) {
        const isActive = playerId === activePlayerIdRef.current
        const ring = entry.mesh.getObjectByName('activeRing')
        if (ring) ring.visible = isActive

        const allyOrb = entry.mesh.getObjectByName('allyOrb')
        if (allyOrb && allyOrb.visible) {
          allyOrb.position.y = 0.94 + Math.sin(elapsed * 4.2) * 0.1
          allyOrb.rotation.y = elapsed * 2.4
        }

        const t =
          entry.duration > 0
            ? Math.min(1, (nowMs - entry.startTime) / entry.duration)
            : 1
        const ease = 1 - Math.pow(1 - t, 3)

        entry.currentPos.lerpVectors(entry.startPos, entry.targetPos, ease)
        const hopLift =
          t < 1
            ? Math.sin(t * Math.PI) * 0.8
            : isActive
              ? Math.abs(Math.sin(elapsed * 3.2)) * 0.12
              : 0

        entry.mesh.position.set(
          entry.currentPos.x,
          entry.currentPos.y + hopLift,
          entry.currentPos.z,
        )

        if (isActive) activePawnPos = entry.mesh.position
      }

      // Opening Fly-In -> Smooth StarFocus / Panorama / Follow / Overview Camera
      const isWideTrain = boardId === 'gildedExpress'
      if (cameraModeRef.current === 'starFocus' && starNodeIdRef.current !== null) {
        const sp = nodeToWorld(board, starNodeIdRef.current)
        const sway = Math.sin(elapsed * 0.9) * 1.4
        desiredCamPos.set(sp.x + sway, sp.y + 6.6, sp.z + 7.8)
        desiredLook.set(sp.x, sp.y + 1.15, sp.z)
        camera.position.lerp(desiredCamPos, 0.085)
        lookTarget.lerp(desiredLook, 0.11)
      } else if (cameraModeRef.current === 'panorama') {
        const orbitAngle = elapsed * 0.24
        const isPortrait = camera.aspect < 0.92
        const radius = isPortrait ? 23.5 : isWideTrain ? 22.5 : 19.8
        const camY = isPortrait ? 19.5 : isWideTrain ? 14.2 : 14.8
        desiredCamPos.set(
          Math.sin(orbitAngle) * radius,
          camY + Math.sin(elapsed * 0.55) * 0.75,
          Math.cos(orbitAngle) * radius,
        )
        desiredLook.set(0, 0.85, 0)
        camera.position.lerp(desiredCamPos, 0.06)
        lookTarget.lerp(desiredLook, 0.08)
      } else if (flyInActiveRef.current) {
        const ft = Math.min(1, (nowMs - flyInStartMs) / FLY_IN_MS)
        const ease = 1 - Math.pow(1 - ft, 3)
        const sweepAngle = (1 - ease) * 0.85
        const isPortrait = camera.aspect < 0.92
        const endY = isPortrait ? 25 : isWideTrain ? 17.5 : 18.8
        const endZ = isPortrait ? 20 : isWideTrain ? 18.5 : 15.5
        const r = THREE.MathUtils.lerp(26, endZ, ease)
        camera.position.set(
          Math.sin(sweepAngle) * r,
          THREE.MathUtils.lerp(25, endY, ease),
          Math.cos(sweepAngle) * r,
        )
        lookTarget.set(0, 0.6, 0)
        if (ft >= 1) flyInActiveRef.current = false
      } else {
        if (cameraModeRef.current === 'follow' && activePawnPos) {
          const cx = THREE.MathUtils.clamp(activePawnPos.x, -9.5, 9.5)
          const cz = THREE.MathUtils.clamp(activePawnPos.z, -7.8, 8.2)
          desiredCamPos.set(cx * 0.9, activePawnPos.y + 7.1, cz + 8.2)
          desiredLook.set(cx, activePawnPos.y + 0.45, cz - 0.5)
        } else {
          const isPortrait = camera.aspect < 0.92
          desiredCamPos.set(
            0,
            isPortrait ? 25 : isWideTrain ? 17.5 : 18.8,
            isPortrait ? 20 : isWideTrain ? 18.5 : 15.5,
          )
          desiredLook.set(0, 0.6, 0.1)
        }
        camera.position.lerp(desiredCamPos, 0.08)
        lookTarget.lerp(desiredLook, 0.1)
      }

      if (shakeRef.current > 0.005) {
        const mag = shakeRef.current * 0.36
        camera.position.x += (Math.random() - 0.5) * mag
        camera.position.y += (Math.random() - 0.5) * mag * 0.7
        shakeRef.current *= Math.pow(0.025, dt)
      } else {
        shakeRef.current = 0
      }

      camera.lookAt(lookTarget)
      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      pawnEntries.clear()
      coinEntries.clear()
      env.dispose()
      burstSystem.dispose()
      burstRef.current = null
      starGroupRef.current = null
      roamingAllyGroupRef.current = null
      surgeBridgeRef.current = null
      lagoonWaterRef.current = null
      disposeObjectTree(scene)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
      sceneRef.current = null
    }
  }, [boardId, theme])

  // Sync player pawns
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const board = getPartyBoard(boardId)
    const map = pawnEntriesRef.current
    const nowMs = performance.now()

    players.forEach((p, idx) => {
      const co = players.filter((o) => o.nodeId === p.nodeId)
      const slotIdx = co.findIndex((o) => o.id === p.id)
      const slot = getPawnSlotOffset(slotIdx, co.length)
      const base = nodeToWorld(board, p.nodeId)
      const nextTarget = new THREE.Vector3(base.x + slot.x, base.y, base.z + slot.z)

      let entry = map.get(p.id)
      if (!entry) {
        const mesh = createPartyPawnMesh(idx, p.color)
        mesh.position.copy(nextTarget)
        scene.add(mesh)
        entry = {
          mesh,
          currentPos: nextTarget.clone(),
          startPos: nextTarget.clone(),
          targetPos: nextTarget.clone(),
          startTime: nowMs,
          duration: 0,
        }
        map.set(p.id, entry)
      }

      // Sync hovering Ally companion orb
      const allyOrb = entry.mesh.getObjectByName('allyOrb')
      if (allyOrb) {
        allyOrb.visible = Boolean(p.ally)
        if (p.ally?.color) {
          const core = allyOrb.getObjectByName('allyOrbCore')
          if (core?.material) {
            const col = new THREE.Color(p.ally.color)
            core.material.color.copy(col)
            core.material.emissive.copy(col)
          }
        }
      }

      if (entry.targetPos.distanceTo(nextTarget) > 0.01) {
        const dx = nextTarget.x - entry.currentPos.x
        const dz = nextTarget.z - entry.currentPos.z
        if (Math.hypot(dx, dz) > 0.12) {
          entry.mesh.rotation.y = Math.atan2(dx, dz)
        }
        entry.startPos.copy(entry.currentPos)
        entry.targetPos.copy(nextTarget)
        entry.startTime = nowMs
        entry.duration = 230
      }
    })
  }, [boardId, players, theme])

  // Sync 3D Coin Shower coins
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const board = getPartyBoard(boardId)
    const map = coinEntriesRef.current
    const activeIds = new Set(boardCoins.map((c) => c.tileId))

    for (const [tileId, entry] of map.entries()) {
      if (!activeIds.has(tileId)) {
        if (burstRef.current) {
          burstRef.current.spawnBurst(entry.mesh.position, 0xf5b82e, 14)
        }
        scene.remove(entry.mesh)
        disposeObjectTree(entry.mesh)
        map.delete(tileId)
      }
    }

    for (const coin of boardCoins) {
      if (map.has(coin.tileId)) continue
      const pos = nodeToWorld(board, coin.tileId)
      const coinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.08, 20),
        new THREE.MeshStandardMaterial({
          color: 0xf5b82e,
          emissive: 0x5c3c00,
          emissiveIntensity: 0.38,
          roughness: 0.24,
          metalness: 0.72,
        }),
      )
      coinMesh.rotation.z = Math.PI / 2
      const baseY = pos.y + 0.45
      coinMesh.position.set(pos.x, baseY, pos.z)
      coinMesh.castShadow = true
      scene.add(coinMesh)
      map.set(coin.tileId, {
        mesh: coinMesh,
        baseY,
        phase: Math.random() * Math.PI * 2,
      })
    }
  }, [boardId, boardCoins, theme])

  // Trigger 3D burst + shake
  useEffect(() => {
    if (!fxEvent) return
    const board = getPartyBoard(boardId)
    if (fxEvent.nodeId !== undefined && burstRef.current) {
      burstRef.current.spawnBurst(
        nodeToWorld(board, fxEvent.nodeId),
        fxEvent.color || 0xf5b82e,
        fxEvent.count || 16,
      )
    }
    if (fxEvent.shake) {
      shakeRef.current = Math.min(1, shakeRef.current + fxEvent.shake)
    }
  }, [boardId, fxEvent])

  return (
    <div
      ref={containerRef}
      className="board-3d-canvas"
      aria-label={`3D ${getPartyBoard(boardId).name} Party board`}
    />
  )
}
