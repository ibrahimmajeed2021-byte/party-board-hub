import { mascot, makeIsland, scenery, starShape } from '../shared/ToyWorld'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { getThemeConfig } from '../../config/themes'
import {

  createBurstSystem,
  createCircularDiscTexture,

} from '../shared/boardEnvironment3D'
import { getPartyBoard } from './boards'

const TILE_RADIUS = 0.86
const TILE_HEIGHT = 0.24
const TILE_TOP_OFFSET = TILE_HEIGHT / 2 + 0.04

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

function buildMerchantStallNpc(x, y, z) {
  const group = new THREE.Group()
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 })
  const redMat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.4 })
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35 })
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.55 })

  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 0.58), woodMat)
  counter.position.y = 0.26
  counter.castShadow = true
  group.add(counter)

  // Posts + striped market awning
  const postGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6)
  for (const px of [-0.52, 0.52]) {
    const post = new THREE.Mesh(postGeo, woodMat)
    post.position.set(px, 0.68, -0.22)
    group.add(post)
  }
  for (let i = 0; i < 4; i += 1) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.72),
      i % 2 === 0 ? redMat : whiteMat,
    )
    stripe.position.set(-0.48 + i * 0.32, 1.24, 0.02)
    stripe.rotation.x = 0.22
    group.add(stripe)
  }

  // Cute Merchant figurine behind counter
  const merchant = new THREE.Group()
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.4, 10), greenMat)
  torso.position.y = 0.58
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skinMat)
  head.position.y = 0.88
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 10), greenMat)
  cap.position.y = 1.08
  merchant.add(torso, head, cap)
  merchant.position.z = -0.14
  group.add(merchant)

  group.position.set(x, y, z)
  return { mesh: merchant, baseY: 0, phase: Math.random() * Math.PI * 2, root: group }
}

function createRollNumberSprite(value, color = '#FACC15') {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  ctx.font = '900 156px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  // Crisp dark drop shadow + thick white border + bright candy fill
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)'
  ctx.fillText(String(value), 132, 140)

  ctx.lineWidth = 28
  ctx.strokeStyle = '#1E293B'
  ctx.strokeText(String(value), 128, 128)

  ctx.lineWidth = 18
  ctx.strokeStyle = '#FFFFFF'
  ctx.strokeText(String(value), 128, 128)

  ctx.fillStyle = color || '#FACC15'
  ctx.fillText(String(value), 128, 128)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(1.65, 1.65, 1)
  return sprite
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
  route,
  players,
  activePlayerId,
  starNodeId,
  starDropTrigger = 0,
  roamingAlly = null,
  rollPopEvent = null,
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
  const rollPopRef = useRef(null)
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
    const FLY_IN_MS = 750

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65))
    renderer.setSize(width, height)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    container.appendChild(renderer.domElement)

    // Lighting
    scene.add(new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, 1.6))
    const keyLight = new THREE.DirectionalLight(cfg.keyColor, cfg.keyIntensity)
    keyLight.position.set(12, 22, 14)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    const d = 15
    keyLight.shadow.camera.left = -d
    keyLight.shadow.camera.right = d
    keyLight.shadow.camera.top = d
    keyLight.shadow.camera.bottom = -d
    keyLight.shadow.normalBias = .035
    keyLight.shadow.bias = -0.0005
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(
      cfg.rimLightColor,
      cfg.rimLightIntensity,
    )
    rimLight.position.set(-13, 12, -13)
    scene.add(rimLight)

    // Surrounding 3D Diorama & Burst Pool
    const env = scenery(scene, {skylineSpire:'sky', tidepoolAtoll:'sea', gildedExpress:'alpine'}[boardId])
    const island = makeIsland(scene, board)
    lagoonWaterRef.current = island.water
    if (boardId === 'skylineSpire') {
      surgeBridgeRef.current = island.special
      island.special.visible = Boolean(gimmickRef.current.powerSurgeRounds > 0)
    }
    const burstSystem = createBurstSystem(scene)
    burstRef.current = burstSystem

    // Board-Specific Animated Handles
    let railSleepers = []
    let steamPoints = null
    let steamPositions = null
    if (boardId === 'gildedExpress') {
      const sleeperGeo = new THREE.BoxGeometry(0.36, 0.1, 7.7)
      const sleeperMat = new THREE.MeshStandardMaterial({
        color: 0x3b2f1d,
        emissive: 0x451a03,
        emissiveIntensity: 0.35,
      })
      for (let i = 0; i < 16; i += 1) {
        const sl = new THREE.Mesh(sleeperGeo, sleeperMat)
        sl.position.set(-16 + i * 2.2, -3.07, 0)
        scene.add(sl)
        railSleepers.push(sl)
      }

      // Puffing Locomotive Steam / Spark Motes
      const steamCount = 42
      steamPositions = new Float32Array(steamCount * 3)
      for (let i = 0; i < steamCount; i += 1) {
        steamPositions[i * 3] = 12.23 - Math.random() * 14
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

    }

    const tileGeo = new THREE.CylinderGeometry(
      TILE_RADIUS,
      TILE_RADIUS + 0.04,
      TILE_HEIGHT,
      28,
    )
    const rimGeo = new THREE.TorusGeometry(TILE_RADIUS + 0.01, 0.05, 8, 28)
    const whiteRimMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.08,
    })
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

      const topTex = createCircularDiscTexture({
        size: 256,
        tileType: node.type,
        bg: themeTile.bg,
        accent: themeTile.accent,
        tag: customTag,
      })
      const topMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.32,
        metalness: 0.08,
      })
      const mesh = new THREE.Mesh(tileGeo, [whiteRimMat, topMat, whiteRimMat])
      mesh.rotation.y = Math.PI / 2
      mesh.position.set(node.x, node.y + 0.04, node.z)
      mesh.receiveShadow = true
      mesh.castShadow = true
      scene.add(mesh)

      const outerRim = new THREE.Mesh(rimGeo, whiteRimMat)
      outerRim.rotation.x = Math.PI / 2
      outerRim.position.set(node.x, node.y + TILE_HEIGHT / 2 + 0.05, node.z)
      scene.add(outerRim)

      if (node.type === 'shop') {
        const stall = buildMerchantStallNpc(node.x + (node.x > 0 ? 1.16 : -1.16), node.y, node.z - 1.03)
        stall.root.scale.setScalar(.82)
        scene.add(stall.root)
      }
    }

    // Pulsing 3D Golden Star Pedestal
    const starGroup = new THREE.Group()
    const starCore = new THREE.Mesh(
      starShape(),
      new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.85,
      }),
    )
    const starRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.045, 8, 24),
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
      env.fit(camera.aspect)
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    const lookTarget = new THREE.Vector3(0, 0.8, 0)
    const desiredCamPos = new THREE.Vector3(0, 19, 16)
    const desiredLook = new THREE.Vector3(0, 0.8, 0)

    let rafId = 0
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const clock = new THREE.Clock()

    function animate() {
      rafId = requestAnimationFrame(animate)
      const dt = Math.min(0.05, clock.getDelta())
      const elapsed = reduceMotion ? 0 : clock.elapsedTime
      const nowMs = performance.now()

      env.update(elapsed)
      burstSystem.update(dt)

      if (island.water) island.special.visible = gimmickRef.current.tide !== 'high'

      // Animate Floating 3D Roll Number Sprite above active pawn
      if (rollPopRef.current) {
        const rp = rollPopRef.current
        const age = (nowMs - rp.startMs) / 1000
        if (age >= 1.55) {
          scene.remove(rp.sprite)
          rp.sprite.material.map?.dispose()
          rp.sprite.material.dispose()
          rollPopRef.current = null
        } else {
          const entry = pawnEntries.get(rp.playerId)
          if (entry) {
            const lift = Math.min(1, age * 4) * 0.65
            rp.sprite.position.set(
              entry.mesh.position.x,
              entry.mesh.position.y + 1.85 + lift,
              entry.mesh.position.z,
            )
          }
          const fade = age > 1.1 ? Math.max(0, 1 - (age - 1.1) / 0.45) : 1
          rp.sprite.material.opacity = fade
          const popScale = age < 0.22 ? 0.6 + (age / 0.22) * 1.15 : 1.65
          rp.sprite.scale.set(popScale, popScale, 1)
        }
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
            steamPositions[i * 3] = 12.23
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
        starCore.rotation.y = drop.active ? elapsed * spinSpeed : Math.sin(elapsed*2)*.4
        starCore.rotation.x = -.59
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

        if (t >= 1) entry.mesh.rotation.y *= Math.exp(-dt * 12)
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
        const orbitAngle = Math.sin(elapsed * .19) * .22
        const isPortrait = camera.aspect < 0.92
        const radius = isPortrait ? 25 : isWideTrain ? Math.max(20,46/camera.aspect) : Math.max(21,34/camera.aspect)
        const camY = isPortrait ? 26 : isWideTrain ? 16 : 23
        desiredCamPos.set(
          Math.sin(orbitAngle) * radius,
          camY + Math.sin(elapsed * 0.55) * 0.75,
          Math.cos(orbitAngle) * radius,
        )
        desiredLook.set(0, 0.85, isPortrait ? 4 : 1.7)
        camera.position.lerp(desiredCamPos, 0.06)
        lookTarget.lerp(desiredLook, 0.08)
      } else if (!reduceMotion && flyInActiveRef.current) {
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
          desiredCamPos.set(cx * 0.9, activePawnPos.y + 6.4, cz + 5.45)
          desiredLook.set(cx, activePawnPos.y + 0.55, cz - 0.12)
        } else {
          const h = Math.max(isWideTrain ? 20 : 28 + 3300 / Math.max(300,container.clientHeight), (isWideTrain ? 35 : 31)/camera.aspect)
          desiredCamPos.set(0, h, h * (isWideTrain ? .68 : .37))
          desiredLook.set(0, 0.6, .94)
        }
        camera.position.lerp(desiredCamPos, 1 - Math.exp(-dt * 8))
        lookTarget.lerp(desiredLook, 1 - Math.exp(-dt * 9))
      }

      if (!reduceMotion && shakeRef.current > 0.005) {
        const mag = shakeRef.current * 0.36
        camera.position.x += (Math.random() - 0.5) * mag
        camera.position.y += (Math.random() - 0.5) * mag * 0.7
        shakeRef.current *= Math.pow(0.025, dt)
      } else {
        shakeRef.current = 0
      }

      // Leave the left third clear for the landscape introduction.
      if (cameraModeRef.current === 'panorama' && camera.aspect > 1.25 && container.clientHeight && container.clientWidth) {
        camera.setViewOffset(container.clientWidth,container.clientHeight,-container.clientWidth*.17,0,container.clientWidth,container.clientHeight)
      } else if (camera.view?.enabled) camera.clearViewOffset()
      camera.lookAt(lookTarget)
      if (!document.querySelector('.festival-game')) renderer.render(scene, camera)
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

  // Breadcrumbs follow the affordable route, never crossing a closed bridge.
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !route?.length) return
    const board = getPartyBoard(boardId)
    const path = new THREE.Group()
    const geo = new THREE.SphereGeometry(.117,10,7)
    const material = new THREE.MeshBasicMaterial({ color:0xffed41 })
    for (let i=1;i<route.length;i++) {
      const a = nodeToWorld(board,route[i-1])
      const b = nodeToWorld(board,route[i])
      const n = Math.ceil(a.distanceTo(b)/.4)
      for (let j=1;j<n;j++) {
        const dot = new THREE.Mesh(geo,material)
        dot.position.lerpVectors(a,b,j/n)
        dot.position.y += .21
        path.add(dot)
      }
    }
    scene.add(path)
    return () => {
      scene.remove(path)
      geo.dispose()
      material.dispose()
    }
  }, [route,boardId,theme])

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
        const mesh = mascot(idx, p.color)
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

      entry.mesh.scale.setScalar(co.length > 1 ? .74 : 1.07)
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

  // Trigger large bold outlined floating 3D roll number above pawn
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !rollPopEvent) return
    if (rollPopRef.current) {
      scene.remove(rollPopRef.current.sprite)
      rollPopRef.current.sprite.material.map?.dispose()
      rollPopRef.current.sprite.material.dispose()
      rollPopRef.current = null
    }
    const entry = pawnEntriesRef.current.get(rollPopEvent.playerId)
    if (!entry) return
    const sprite = createRollNumberSprite(rollPopEvent.value, rollPopEvent.color)
    sprite.position.set(
      entry.mesh.position.x,
      entry.mesh.position.y + 1.9,
      entry.mesh.position.z,
    )
    scene.add(sprite)
    if (burstRef.current) {
      burstRef.current.spawnBurst(entry.mesh.position, 0xfacc15, 16)
    }
    rollPopRef.current = {
      sprite,
      playerId: rollPopEvent.playerId,
      startMs: performance.now(),
    }
  }, [rollPopEvent])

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
