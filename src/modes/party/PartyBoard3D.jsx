import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { getThemeConfig } from '../../config/themes'
import {
  buildBoardEnvironment,
  createBurstSystem,
  createMiniTileProp,
  createRichTileTexture,
} from '../shared/boardEnvironment3D'
import { SKYLINE_NODE_MAP, SKYLINE_SPIRE_NODES } from './boards/skylineSpire'

const TILE_SIZE = 1.68
const TILE_HEIGHT = 0.36
const TILE_TOP_OFFSET = TILE_HEIGHT / 2

const PARTY_TILE_THEME = {
  start: { bg: '#183329', accent: '#3ecf8e', tag: 'GO' },
  blue: { bg: '#192c47', accent: '#4ba3e3', tag: '+3' },
  red: { bg: '#381c21', accent: '#f26457', tag: '-3' },
  shop: { bg: '#143336', accent: '#2dd4bf', tag: 'SHOP' },
  item: { bg: '#162b3d', accent: '#38bdf8', tag: 'ITEM' },
  lucky: { bg: '#173324', accent: '#3ecf8e', tag: 'LUCKY' },
  unlucky: { bg: '#362516', accent: '#f59e0b', tag: 'OOPS' },
  event: { bg: '#261f3d', accent: '#a78bfa', tag: 'SURGE' },
  chanceTime: { bg: '#381c33', accent: '#f472b6', tag: 'CHANCE' },
  bowser: { bg: '#3d1518', accent: '#ef4444', tag: 'BOWSER' },
}

const BEACON_TYPES = new Set(['shop', 'item', 'event', 'chanceTime', 'bowser'])

function nodeToWorld(nodeId) {
  const n = SKYLINE_NODE_MAP[nodeId] || SKYLINE_SPIRE_NODES[0]
  return new THREE.Vector3(n.x, n.y + TILE_TOP_OFFSET, n.z)
}

function getPawnSlotOffset(slotIdx, total) {
  if (total <= 1) return { x: 0, z: 0 }
  if (total === 2) {
    return slotIdx === 0 ? { x: -0.36, z: 0.1 } : { x: 0.36, z: -0.1 }
  }
  if (total === 3) {
    const pts = [
      { x: -0.38, z: 0.22 },
      { x: 0.38, z: 0.22 },
      { x: 0, z: -0.32 },
    ]
    return pts[slotIdx] || { x: 0, z: 0 }
  }
  const pts = [
    { x: -0.34, z: -0.28 },
    { x: 0.34, z: -0.28 },
    { x: -0.34, z: 0.28 },
    { x: 0.34, z: 0.28 },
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

  const v = variant % 4
  if (v === 0) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), bodyMat)
    head.position.y = 0.78
    head.castShadow = true
    group.add(head)
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.13, 6),
      goldMat,
    )
    crown.position.y = 1.0
    group.add(crown)
  } else if (v === 1) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), bodyMat)
    head.position.y = 0.78
    head.castShadow = true
    group.add(head)
    const earGeo = new THREE.ConeGeometry(0.08, 0.23, 8)
    const earL = new THREE.Mesh(earGeo, bodyMat)
    earL.position.set(-0.12, 1.0, 0)
    earL.rotation.z = 0.28
    const earR = new THREE.Mesh(earGeo, bodyMat)
    earR.position.set(0.12, 1.0, 0)
    earR.rotation.z = -0.28
    group.add(earL, earR)
  } else if (v === 2) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), bodyMat)
    head.position.y = 0.76
    head.castShadow = true
    group.add(head)
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.04, 16),
      bodyMat,
    )
    brim.position.y = 0.9
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.4, 14), bodyMat)
    hat.position.y = 1.12
    group.add(brim, hat)
  } else {
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.32, 0.34),
      bodyMat,
    )
    head.position.y = 0.8
    head.castShadow = true
    group.add(head)
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.12, 0.08),
      glowMat,
    )
    visor.position.set(0, 0.81, 0.16)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), goldMat)
    bulb.position.y = 1.04
    group.add(visor, bulb)
  }

  if (v !== 3) {
    const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8)
    const eyeL = new THREE.Mesh(eyeGeo, darkMat)
    eyeL.position.set(-0.07, 0.8, 0.19)
    const eyeR = new THREE.Mesh(eyeGeo, darkMat)
    eyeR.position.set(0.07, 0.8, 0.19)
    group.add(eyeL, eyeR)
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.5, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf5b82e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.03
  ring.name = 'activeRing'
  ring.visible = false
  group.add(ring)

  return group
}

function buildSkybridge(fromNode, toNode, material) {
  const start = new THREE.Vector3(fromNode.x, fromNode.y, fromNode.z)
  const end = new THREE.Vector3(toNode.x, toNode.y, toNode.z)
  const dir = new THREE.Vector3().subVectors(end, start)
  const len = dir.length()
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5)

  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.12, len),
    material,
  )
  bridge.position.copy(mid)
  bridge.lookAt(end)
  bridge.receiveShadow = true
  return bridge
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
  players,
  activePlayerId,
  starNodeId,
  powerSurgeActive,
  cameraMode,
  theme = 'obsidian',
  boardCoins = [],
  fxEvent = null,
}) {
  const containerRef = useRef(null)
  const sceneRef = useRef(null)
  const starGroupRef = useRef(null)
  const surgeBridgeRef = useRef(null)
  const burstRef = useRef(null)
  const shakeRef = useRef(0)
  const flyInActiveRef = useRef(true)
  const pawnEntriesRef = useRef(new Map())
  const coinEntriesRef = useRef(new Map())

  const cameraModeRef = useRef(cameraMode)
  const activePlayerIdRef = useRef(activePlayerId)
  const starNodeIdRef = useRef(starNodeId)
  const powerSurgeRef = useRef(powerSurgeActive)

  useEffect(() => {
    if (cameraModeRef.current !== cameraMode) {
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
    powerSurgeRef.current = powerSurgeActive
    if (surgeBridgeRef.current) {
      surgeBridgeRef.current.visible = Boolean(powerSurgeActive)
    }
  }, [powerSurgeActive])

  // Build 2-tier 3D Skyline Spire scene
  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const pawnEntries = pawnEntriesRef.current
    const coinEntries = coinEntriesRef.current
    const cfg = getThemeConfig(theme)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(cfg.bgHex)
    scene.fog = new THREE.FogExp2(cfg.bgHex, cfg.fogDensity)
    sceneRef.current = scene

    const width = container.clientWidth || 560
    const height = container.clientHeight || 480

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 160)
    camera.position.set(16, 24, 20)
    flyInActiveRef.current = true
    const flyInStartMs = performance.now()
    const FLY_IN_MS = 1400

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
    scene.add(new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, 0.85))
    const keyLight = new THREE.DirectionalLight(cfg.keyColor, cfg.keyIntensity)
    keyLight.position.set(12, 22, 14)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    const d = 14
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

    // Lower Plaza Deck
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

    // Floating Upper Rooftop Deck + 4 Sleek Support Columns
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

    // Surrounding 3D Diorama & Burst Pool
    const env = buildBoardEnvironment(scene, theme, 10.6)
    const burstSystem = createBurstSystem(scene)
    burstRef.current = burstSystem

    // Glass Skybridges connecting all Skyline Spire edges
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

    for (const node of SKYLINE_SPIRE_NODES) {
      for (const nextId of node.next) {
        const target = SKYLINE_NODE_MAP[nextId]
        if (!target) continue
        const isLift = node.isExpressLift && nextId === 18
        scene.add(buildSkybridge(node, target, isLift ? liftMat : bridgeMat))
      }
    }

    // Shimmering Golden Power Surge Bridge (Node 16 -> Node 25)
    const surgeMat = new THREE.MeshStandardMaterial({
      color: 0xffe28a,
      emissive: 0xf5b82e,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.85,
      roughness: 0.15,
    })
    const surgeBridge = buildSkybridge(
      SKYLINE_NODE_MAP[16],
      SKYLINE_NODE_MAP[25],
      surgeMat,
    )
    surgeBridge.visible = Boolean(powerSurgeRef.current)
    scene.add(surgeBridge)
    surgeBridgeRef.current = surgeBridge

    // 28 Extruded 3D Tiles + Beacons + Mini 3D Props
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE)
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x151821,
      roughness: 0.72,
    })
    const beaconGeo = new THREE.CylinderGeometry(0.7, 0.78, 0.42, 14, 1, true)
    const beacons = []
    const miniProps = []

    for (const node of SKYLINE_SPIRE_NODES) {
      const themeTile = PARTY_TILE_THEME[node.type] || PARTY_TILE_THEME.blue
      const topTex = createRichTileTexture({
        size: 192,
        tileNumber: null,
        tileType: node.type,
        bg: themeTile.bg,
        accent: themeTile.accent,
        tag: node.isExpressLift ? 'LIFT' : themeTile.tag,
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

      const mp = createMiniTileProp(node.type, topPos, node.y + TILE_TOP_OFFSET, 0.85)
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

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 320
      const h = container.clientHeight || 320
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    const lookTarget = new THREE.Vector3(0, 1.0, 0)
    const desiredCamPos = new THREE.Vector3(0, 19, 16)
    const desiredLook = new THREE.Vector3(0, 1.0, 0)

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

      // Position & animate 3D Golden Star above active Star node
      if (starGroupRef.current && starNodeIdRef.current !== null) {
        const sp = nodeToWorld(starNodeIdRef.current)
        starGroupRef.current.position.set(
          sp.x,
          sp.y + 1.05 + Math.sin(elapsed * 3.1) * 0.18,
          sp.z,
        )
        starCore.rotation.y = elapsed * 2.2
        starRing.rotation.x = elapsed * 1.6
        starRing.rotation.y = elapsed * 1.1
      }

      // Spin Coin Shower 3D coins
      for (const coinEntry of coinEntries.values()) {
        const hover = Math.sin(elapsed * 3.6 + coinEntry.phase) * 0.07
        coinEntry.mesh.position.y = coinEntry.baseY + hover
        coinEntry.mesh.rotation.y = elapsed * 2.8 + coinEntry.phase
      }

      // Animate 3D Pawns across both elevation tiers
      let activePawnPos = null
      for (const [playerId, entry] of pawnEntries.entries()) {
        const isActive = playerId === activePlayerIdRef.current
        const ring = entry.mesh.getObjectByName('activeRing')
        if (ring) ring.visible = isActive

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

      // Opening Fly-In -> Smooth Follow / Overview Camera
      if (flyInActiveRef.current) {
        const ft = Math.min(1, (nowMs - flyInStartMs) / FLY_IN_MS)
        const ease = 1 - Math.pow(1 - ft, 3)
        const sweepAngle = (1 - ease) * 0.9
        const isPortrait = camera.aspect < 0.92
        const endY = isPortrait ? 24 : 18.8
        const endZ = isPortrait ? 18 : 15
        const r = THREE.MathUtils.lerp(25, endZ, ease)
        camera.position.set(
          Math.sin(sweepAngle) * r,
          THREE.MathUtils.lerp(25, endY, ease),
          Math.cos(sweepAngle) * r,
        )
        lookTarget.set(0, 1.0, 0)
        if (ft >= 1) flyInActiveRef.current = false
      } else {
        if (cameraModeRef.current === 'follow' && activePawnPos) {
          const cx = THREE.MathUtils.clamp(activePawnPos.x, -7.8, 7.8)
          const cz = THREE.MathUtils.clamp(activePawnPos.z, -7.8, 8.2)
          desiredCamPos.set(cx * 0.88, activePawnPos.y + 7.2, cz + 8.0)
          desiredLook.set(cx, activePawnPos.y + 0.5, cz - 0.5)
        } else {
          const isPortrait = camera.aspect < 0.92
          desiredCamPos.set(0, isPortrait ? 24 : 18.8, isPortrait ? 18 : 15)
          desiredLook.set(0, 1.0, 0.2)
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
      surgeBridgeRef.current = null
      disposeObjectTree(scene)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
      sceneRef.current = null
    }
  }, [theme])

  // Sync player pawns
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const map = pawnEntriesRef.current
    const nowMs = performance.now()

    players.forEach((p, idx) => {
      const co = players.filter((o) => o.nodeId === p.nodeId)
      const slotIdx = co.findIndex((o) => o.id === p.id)
      const slot = getPawnSlotOffset(slotIdx, co.length)
      const base = nodeToWorld(p.nodeId)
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
        return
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
  }, [players, theme])

  // Sync 3D Coin Shower coins
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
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
      const pos = nodeToWorld(coin.tileId)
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
  }, [boardCoins, theme])

  // Trigger 3D burst + shake
  useEffect(() => {
    if (!fxEvent) return
    if (fxEvent.nodeId !== undefined && burstRef.current) {
      burstRef.current.spawnBurst(
        nodeToWorld(fxEvent.nodeId),
        fxEvent.color || 0xf5b82e,
        fxEvent.count || 16,
      )
    }
    if (fxEvent.shake) {
      shakeRef.current = Math.min(1, shakeRef.current + fxEvent.shake)
    }
  }, [fxEvent])

  return (
    <div
      ref={containerRef}
      className="board-3d-canvas"
      aria-label="3D Skyline Spire Party board"
    />
  )
}
