import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { getThemeConfig } from '../../config/themes'
import {
  buildBoardEnvironment,
  createBurstSystem,
  createMiniTileProp,
  createRichTileTexture,
} from '../shared/boardEnvironment3D'
import {
  FINISH_PROGRESS,
  getTokenGridCoords,
  getTrackTileType,
  OUTER_TRACK,
  SEAT_CONFIG,
} from './ludoBoardData'

const TILE_SIZE = 1.18
const TILE_GAP = 0.14
const CELL_STEP = TILE_SIZE + TILE_GAP
const TILE_HEIGHT = 0.36
const BOARD_TOP_Y = TILE_HEIGHT / 2

const LUDO_TILE_THEME = {
  normal: { bg: '#3B82F6', accent: '#BFDBFE', tag: '' },
  start: { bg: '#FACC15', accent: '#FEF08A', tag: 'GO' },
  safe: { bg: '#10B981', accent: '#FEF08A', tag: '★' },
  blue: { bg: '#2563EB', accent: '#93C5FD', tag: '+3' },
  red: { bg: '#EF4444', accent: '#FCA5A5', tag: '-3' },
  shop: { bg: '#10B981', accent: '#A7F3D0', tag: 'SHOP' },
  item: { bg: '#06B6D4', accent: '#A5F3FC', tag: 'ITEM' },
  lucky: { bg: '#10B981', accent: '#6EE7B7', tag: 'LUCKY' },
  unlucky: { bg: '#F59E0B', accent: '#FDE68A', tag: 'OOPS' },
  event: { bg: '#8B5CF6', accent: '#DDD6FE', tag: 'EVENT' },
  chanceTime: { bg: '#EC4899', accent: '#FBCFE8', tag: 'CHANCE' },
  bowser: { bg: '#DC2626', accent: '#FCA5A5', tag: 'BOWSER' },
}

const PULSE_TYPES = new Set([
  'shop',
  'item',
  'lucky',
  'event',
  'chanceTime',
  'bowser',
  'safe',
])

const BEACON_TYPES = new Set(['shop', 'item', 'event', 'chanceTime', 'bowser'])

function gridToWorld(row, col) {
  return new THREE.Vector3(
    (col - 7) * CELL_STEP,
    BOARD_TOP_Y,
    (row - 7) * CELL_STEP,
  )
}

function getSharedTileOffset(slotIdx, total) {
  if (total <= 1) return { x: 0, z: 0 }
  if (total === 2) {
    return slotIdx === 0 ? { x: -0.26, z: 0.08 } : { x: 0.26, z: -0.08 }
  }
  if (total === 3) {
    const pts = [
      { x: -0.27, z: 0.18 },
      { x: 0.27, z: 0.18 },
      { x: 0, z: -0.24 },
    ]
    return pts[slotIdx] || { x: 0, z: 0 }
  }
  const pts = [
    { x: -0.26, z: -0.22 },
    { x: 0.26, z: -0.22 },
    { x: -0.26, z: 0.22 },
    { x: 0.26, z: 0.22 },
  ]
  return pts[slotIdx] || { x: 0, z: 0 }
}

function createLudoTileTexture(type, customAccent = null) {
  const theme = LUDO_TILE_THEME[type] || LUDO_TILE_THEME.normal
  return createRichTileTexture({
    size: 192,
    tileNumber: null,
    tileType: type,
    bg: theme.bg,
    accent: customAccent || theme.accent,
    tag: theme.tag,
  })
}

function createCenterGoalTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 256, 256)
  grad.addColorStop(0, '#FEF08A')
  grad.addColorStop(0.55, '#FACC15')
  grad.addColorStop(1, '#F59E0B')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 12
  ctx.strokeRect(12, 12, 232, 232)

  ctx.fillStyle = '#451A03'
  ctx.font = '900 46px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('HOME', 128, 128)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createLudoPawnMesh(variant, hexColor, playerId, tokenIdx) {
  const group = new THREE.Group()
  group.userData = { playerId, tokenIdx }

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
    new THREE.CylinderGeometry(0.24, 0.29, 0.13, 18),
    bodyMat,
  )
  base.position.y = 0.065
  base.castShadow = true
  base.receiveShadow = true
  group.add(base)

  const trimRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.024, 8, 20),
    goldMat,
  )
  trimRing.rotation.x = Math.PI / 2
  trimRing.position.y = 0.13
  group.add(trimRing)

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, 0.42, 16),
    bodyMat,
  )
  torso.position.y = 0.34
  torso.castShadow = true
  group.add(torso)

  const v = variant % 4
  if (v === 0) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), bodyMat)
    head.position.y = 0.66
    head.castShadow = true
    group.add(head)

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.12, 6),
      goldMat,
    )
    crown.position.y = 0.86
    crown.castShadow = true
    group.add(crown)
  } else if (v === 1) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), bodyMat)
    head.position.y = 0.66
    head.castShadow = true
    group.add(head)

    const earGeo = new THREE.ConeGeometry(0.075, 0.21, 8)
    const earL = new THREE.Mesh(earGeo, bodyMat)
    earL.position.set(-0.11, 0.85, 0)
    earL.rotation.z = 0.28
    group.add(earL)
    const earR = new THREE.Mesh(earGeo, bodyMat)
    earR.position.set(0.11, 0.85, 0)
    earR.rotation.z = -0.28
    group.add(earR)
  } else if (v === 2) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), bodyMat)
    head.position.y = 0.65
    head.castShadow = true
    group.add(head)

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.04, 16),
      bodyMat,
    )
    brim.position.y = 0.77
    group.add(brim)

    const hatBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.022, 8, 18),
      goldMat,
    )
    hatBand.rotation.x = Math.PI / 2
    hatBand.position.y = 0.81
    group.add(hatBand)

    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.35, 14), bodyMat)
    hat.position.y = 0.96
    hat.castShadow = true
    group.add(hat)
  } else {
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.28, 0.3),
      bodyMat,
    )
    head.position.y = 0.68
    head.castShadow = true
    group.add(head)

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.11, 0.07),
      glowMat,
    )
    visor.position.set(0, 0.69, 0.14)
    group.add(visor)

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.12, 8),
      darkMat,
    )
    stem.position.y = 0.86
    group.add(stem)

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), goldMat)
    bulb.position.y = 0.93
    group.add(bulb)
  }

  // Selectable highlight ring
  const selectRing = new THREE.Mesh(
    new THREE.RingGeometry(0.33, 0.46, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf5b82e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    }),
  )
  selectRing.rotation.x = -Math.PI / 2
  selectRing.position.y = 0.025
  selectRing.name = 'selectRing'
  selectRing.visible = false
  group.add(selectRing)

  // Invisible larger hit cylinder for effortless mobile touch raycasting
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 1.15, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  hitMesh.position.y = 0.55
  hitMesh.userData = { playerId, tokenIdx, isHitProxy: true }
  group.add(hitMesh)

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

export default function LudoBoard3D({
  players,
  activePlayerId,
  focusTokenIdx,
  selectableTokenIndices,
  cameraMode,
  onSelectToken,
  boardCoins = [],
  theme = 'obsidian',
  fxEvent = null,
}) {
  const containerRef = useRef(null)
  const sceneRef = useRef(null)
  const cameraRef = useRef(null)
  const burstRef = useRef(null)
  const shakeRef = useRef(0)
  const flyInActiveRef = useRef(true)
  const tokenEntriesRef = useRef(new Map())
  const coinEntriesRef = useRef(new Map())

  const cameraModeRef = useRef(cameraMode)
  const activePlayerIdRef = useRef(activePlayerId)
  const focusTokenIdxRef = useRef(focusTokenIdx)
  const selectableSetRef = useRef(new Set(selectableTokenIndices || []))
  const onSelectTokenRef = useRef(onSelectToken)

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
    focusTokenIdxRef.current = focusTokenIdx
  }, [focusTokenIdx])

  useEffect(() => {
    selectableSetRef.current = new Set(selectableTokenIndices || [])
  }, [selectableTokenIndices])

  useEffect(() => {
    onSelectTokenRef.current = onSelectToken
  }, [onSelectToken])

  // Build 3D Ludo board (rebuilds cleanly when theme changes)
  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const tokenEntries = tokenEntriesRef.current
    const coinEntries = coinEntriesRef.current
    const cfg = getThemeConfig(theme)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(cfg.bgHex)
    scene.fog = new THREE.FogExp2(cfg.bgHex, cfg.fogDensity)
    sceneRef.current = scene

    const width = container.clientWidth || 560
    const height = container.clientHeight || 480

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 160)
    camera.position.set(16, 24, 20)
    cameraRef.current = camera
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

    // Themed Lighting
    scene.add(new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, 0.84))

    const keyLight = new THREE.DirectionalLight(cfg.keyColor, cfg.keyIntensity)
    keyLight.position.set(12, 22, 14)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.near = 2
    keyLight.shadow.camera.far = 56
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
    rimLight.position.set(-13, 10, -13)
    scene.add(rimLight)

    // Tabletop Base Slab
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(21.4, 0.72, 21.4),
      new THREE.MeshStandardMaterial({
        color: cfg.plinthColor,
        roughness: 0.8,
        metalness: 0.16,
      }),
    )
    plinth.position.y = -0.46
    plinth.receiveShadow = true
    plinth.castShadow = true
    scene.add(plinth)

    const rimSlab = new THREE.Mesh(
      new THREE.BoxGeometry(20.6, 0.22, 20.6),
      new THREE.MeshStandardMaterial({
        color: cfg.rimColor,
        roughness: 0.7,
        metalness: 0.18,
      }),
    )
    rimSlab.position.y = -0.05
    rimSlab.receiveShadow = true
    scene.add(rimSlab)

    // 4 Sculpted Corner Diorama Lantern Pillars
    const pillarMat = new THREE.MeshStandardMaterial({
      color: cfg.pillarColor,
      roughness: 0.55,
      metalness: 0.25,
    })
    const lanternMat = new THREE.MeshStandardMaterial({
      color: cfg.lanternColor,
      emissive: cfg.lanternColor,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    })
    const pillarGeo = new THREE.CylinderGeometry(0.32, 0.42, 1.35, 8)
    const capGeo = new THREE.CylinderGeometry(0.4, 0.34, 0.16, 8)
    const orbGeo = new THREE.SphereGeometry(0.24, 14, 12)

    const corners = [
      [-10.45, -10.45],
      [10.45, -10.45],
      [-10.45, 10.45],
      [10.45, 10.45],
    ]
    for (const [cx, cz] of corners) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat)
      pillar.position.set(cx, 0.28, cz)
      pillar.castShadow = true
      scene.add(pillar)

      const cap = new THREE.Mesh(capGeo, pillarMat)
      cap.position.set(cx, 1.0, cz)
      scene.add(cap)

      const orb = new THREE.Mesh(orbGeo, lanternMat)
      orb.position.set(cx, 1.24, cz)
      scene.add(orb)
    }

    // Shared 3D Surrounding Diorama Environment & Burst Particle Pool
    const env = buildBoardEnvironment(scene, theme, 10.7)
    const burstSystem = createBurstSystem(scene)
    burstRef.current = burstSystem

    // Seat colour lookup for yards, home columns, and start squares
    const seatColors = {}
    for (const p of players) {
      seatColors[p.seat] = p.color
    }

    // 4 Corner Home Yard Pads (6x6 cell footprints)
    const yardSize = CELL_STEP * 5.75
    const yardGeo = new THREE.BoxGeometry(yardSize, 0.32, yardSize)
    const padSlotGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.06, 20)
    const padSlotMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.85,
    })

    for (const cfg of SEAT_CONFIG) {
      const hex = seatColors[cfg.seat] || '#232836'
      const yardColor = new THREE.Color(hex).multiplyScalar(0.32)
      const yardMesh = new THREE.Mesh(
        yardGeo,
        new THREE.MeshStandardMaterial({
          color: yardColor,
          roughness: 0.68,
          metalness: 0.12,
        }),
      )
      const centerRow = cfg.yardBounds.rowStart + 2.5
      const centerCol = cfg.yardBounds.colStart + 2.5
      const center = gridToWorld(centerRow, centerCol)
      yardMesh.position.set(center.x, 0.02, center.z)
      yardMesh.receiveShadow = true
      yardMesh.castShadow = true
      scene.add(yardMesh)

      // Yard accent border frame
      if (seatColors[cfg.seat]) {
        const borderMesh = new THREE.Mesh(
          new THREE.BoxGeometry(yardSize + 0.12, 0.06, yardSize + 0.12),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(hex),
            roughness: 0.45,
          }),
        )
        borderMesh.position.set(center.x, -0.1, center.z)
        scene.add(borderMesh)
      }

      // 4 token slot pads
      for (const slot of cfg.yardSlots) {
        const sp = gridToWorld(slot.row, slot.col)
        const pad = new THREE.Mesh(padSlotGeo, padSlotMat)
        pad.position.set(sp.x, BOARD_TOP_Y + 0.01, sp.z)
        pad.receiveShadow = true
        scene.add(pad)
      }
    }

    // 52 Outer Track Extruded Tiles
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE)
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x151821,
      roughness: 0.75,
    })
    const pulseRings = []
    const beacons = []
    const miniProps = []
    const beaconGeo = new THREE.CylinderGeometry(0.48, 0.54, 0.38, 14, 1, true)

    const startSeatByTrack = { 0: 0, 13: 1, 26: 2, 39: 3 }

    OUTER_TRACK.forEach((coord, trackIdx) => {
      const type = getTrackTileType(trackIdx)
      const startSeat = startSeatByTrack[trackIdx]
      const customAccent =
        startSeat !== undefined ? seatColors[startSeat] || null : null

      const topTex = createLudoTileTexture(type, customAccent)
      const topMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.62,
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
      const pos = gridToWorld(coord.row, coord.col)
      mesh.position.set(pos.x, 0, pos.z)
      mesh.receiveShadow = true
      mesh.castShadow = true
      scene.add(mesh)

      if (PULSE_TYPES.has(type)) {
        const themeTile = LUDO_TILE_THEME[type]
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.49, 0.56, 4),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(customAccent || themeTile.accent),
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
          }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.rotation.z = Math.PI / 4
        ring.position.set(pos.x, BOARD_TOP_Y + 0.012, pos.z)
        scene.add(ring)
        pulseRings.push(ring)
      }

      if (BEACON_TYPES.has(type)) {
        const themeTile = LUDO_TILE_THEME[type]
        const beacon = new THREE.Mesh(
          beaconGeo,
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(customAccent || themeTile.accent),
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        )
        beacon.position.set(pos.x, BOARD_TOP_Y + 0.19, pos.z)
        scene.add(beacon)
        beacons.push(beacon)
      }

      const miniProp = createMiniTileProp(type, pos, BOARD_TOP_Y, 0.72)
      if (miniProp) {
        scene.add(miniProp.mesh)
        miniProps.push(miniProp)
      }
    })

    // 4 Private 5-Space Home Columns
    for (const cfg of SEAT_CONFIG) {
      const hex = seatColors[cfg.seat] || '#334155'
      const colColor = new THREE.Color(hex).multiplyScalar(0.55)
      const colMat = new THREE.MeshStandardMaterial({
        color: colColor,
        roughness: 0.58,
        metalness: 0.12,
      })
      for (const cell of cfg.homeColumn) {
        const mesh = new THREE.Mesh(tileGeo, colMat)
        const pos = gridToWorld(cell.row, cell.col)
        mesh.position.set(pos.x, 0, pos.z)
        mesh.receiveShadow = true
        mesh.castShadow = true
        scene.add(mesh)
      }
    }

    // Center 3x3 Finish Goal Pedestal
    const goalSize = CELL_STEP * 2.85
    const goalTex = createCenterGoalTexture()
    const goalTopMat = new THREE.MeshStandardMaterial({
      map: goalTex,
      roughness: 0.45,
      metalness: 0.2,
    })
    const goalMesh = new THREE.Mesh(
      new THREE.BoxGeometry(goalSize, TILE_HEIGHT + 0.08, goalSize),
      [sideMat, sideMat, goalTopMat, sideMat, sideMat, sideMat],
    )
    goalMesh.position.set(0, 0.04, 0)
    goalMesh.receiveShadow = true
    goalMesh.castShadow = true
    scene.add(goalMesh)

    // Spinning golden trophy crown hovering above the central HOME goal
    const homeProp = createMiniTileProp(
      'finish',
      new THREE.Vector3(0, BOARD_TOP_Y, 0),
      BOARD_TOP_Y + 0.12,
      1.1,
    )
    if (homeProp) {
      scene.add(homeProp.mesh)
      miniProps.push(homeProp)
    }

    // Raycaster for clicking/tapping selectable 3D tokens
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()

    function handlePointerDown(e) {
      if (selectableSetRef.current.size === 0 || !onSelectTokenRef.current) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)

      const activeId = activePlayerIdRef.current
      const targets = []
      for (const entry of tokenEntries.values()) {
        if (
          entry.playerId === activeId &&
          selectableSetRef.current.has(entry.tokenIdx)
        ) {
          targets.push(entry.mesh)
        }
      }

      const hits = raycaster.intersectObjects(targets, true)
      if (hits.length > 0) {
        let obj = hits[0].object
        while (obj && obj.userData?.tokenIdx === undefined) {
          obj = obj.parent
        }
        if (obj && obj.userData?.tokenIdx !== undefined) {
          onSelectTokenRef.current(obj.userData.tokenIdx)
        }
      }
    }

    renderer.domElement.addEventListener('pointerdown', handlePointerDown)

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 320
      const h = container.clientHeight || 320
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    const lookTarget = new THREE.Vector3(0, 0.25, 0)
    const desiredCamPos = new THREE.Vector3(0, 20.5, 15)
    const desiredLook = new THREE.Vector3(0, 0.25, 0)

    let rafId = 0
    const clock = new THREE.Clock()

    function animate() {
      rafId = requestAnimationFrame(animate)
      const dt = Math.min(0.05, clock.getDelta())
      const elapsed = clock.elapsedTime
      const nowMs = performance.now()

      env.update(elapsed)
      burstSystem.update(dt)

      const pulse = 0.3 + Math.sin(elapsed * 2.8) * 0.14
      for (const r of pulseRings) {
        r.material.opacity = pulse
      }
      const beaconOpacity = 0.11 + Math.sin(elapsed * 2.3) * 0.06
      for (const b of beacons) {
        b.material.opacity = beaconOpacity
      }

      // Spin & bob miniature 3D tile icons & center HOME trophy
      for (const mp of miniProps) {
        mp.mesh.rotation.y = elapsed * 1.9 + mp.phase
        mp.mesh.position.y = mp.baseY + Math.sin(elapsed * 2.8 + mp.phase) * 0.07
      }

      // Spin & bounce physical 3D Coin Shower coins
      for (const coinEntry of coinEntries.values()) {
        const ageSec = (nowMs - coinEntry.spawnTime) / 1000
        const dropOffset =
          ageSec < 0.42
            ? Math.abs(Math.cos((ageSec / 0.42) * Math.PI * 1.5)) *
              (1 - ageSec / 0.42) *
              1.4
            : 0
        const hover = Math.sin(elapsed * 3.6 + coinEntry.phase) * 0.06
        coinEntry.mesh.position.y = BOARD_TOP_Y + 0.38 + dropOffset + hover
        coinEntry.mesh.rotation.y = elapsed * 2.8 + coinEntry.phase
      }

      let followPos = null
      const activeId = activePlayerIdRef.current
      const focusIdx = focusTokenIdxRef.current

      for (const entry of tokenEntries.values()) {
        const isActivePlayer = entry.playerId === activeId
        const isSelectable =
          isActivePlayer && selectableSetRef.current.has(entry.tokenIdx)

        const ring = entry.mesh.getObjectByName('selectRing')
        if (ring) {
          ring.visible = isSelectable
          if (isSelectable) {
            const s = 1 + Math.sin(elapsed * 6) * 0.12
            ring.scale.set(s, s, 1)
          }
        }

        const t =
          entry.duration > 0
            ? Math.min(1, (nowMs - entry.startTime) / entry.duration)
            : 1
        const ease = 1 - Math.pow(1 - t, 3)

        entry.currentPos.lerpVectors(entry.startPos, entry.targetPos, ease)

        let yLift = 0
        if (t < 1) {
          if (entry.mode === 'hop') {
            yLift = Math.sin(t * Math.PI) * 0.65
          } else if (entry.mode === 'knockback') {
            yLift = Math.sin(t * Math.PI) * 2.15
          } else if (entry.mode === 'exit') {
            yLift = Math.sin(t * Math.PI) * 1.1
          }
        } else if (isSelectable) {
          yLift = Math.abs(Math.sin(elapsed * 4.4)) * 0.24
        } else if (isActivePlayer && entry.tokenIdx === focusIdx) {
          yLift = Math.abs(Math.sin(elapsed * 3.0)) * 0.1
        }

        entry.mesh.position.set(
          entry.currentPos.x,
          BOARD_TOP_Y + yLift,
          entry.currentPos.z,
        )

        if (isActivePlayer && entry.tokenIdx === focusIdx) {
          followPos = entry.mesh.position
        }
      }

      // Cinematic Opening Fly-In (~1.4s) -> Smooth Follow / Overview Camera
      if (flyInActiveRef.current) {
        const ft = Math.min(1, (nowMs - flyInStartMs) / FLY_IN_MS)
        const ease = 1 - Math.pow(1 - ft, 3)
        const sweepAngle = (1 - ease) * 0.85
        const isPortrait = camera.aspect < 0.92
        const endY = isPortrait ? 26 : 20.5
        const endZ = isPortrait ? 17.5 : 14.8
        const r = THREE.MathUtils.lerp(26, endZ, ease)
        camera.position.set(
          Math.sin(sweepAngle) * r,
          THREE.MathUtils.lerp(26, endY, ease),
          Math.cos(sweepAngle) * r,
        )
        lookTarget.set(0, 0.2, 0.2)
        if (ft >= 1) {
          flyInActiveRef.current = false
        }
      } else {
        if (cameraModeRef.current === 'follow' && followPos) {
          const cx = THREE.MathUtils.clamp(followPos.x, -7.8, 7.8)
          const cz = THREE.MathUtils.clamp(followPos.z, -7.8, 8.2)
          desiredCamPos.set(cx * 0.86, 8.2, cz + 8.4)
          desiredLook.set(cx, 0.4, cz - 0.5)
        } else {
          const isPortrait = camera.aspect < 0.92
          desiredCamPos.set(
            0,
            isPortrait ? 26 : 20.5,
            isPortrait ? 17.5 : 14.8,
          )
          desiredLook.set(0, 0, 0.35)
        }

        camera.position.lerp(desiredCamPos, 0.085)
        lookTarget.lerp(desiredLook, 0.1)
      }

      // Subtle decaying impact camera shake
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
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown)
      resizeObserver.disconnect()
      tokenEntries.clear()
      coinEntries.clear()
      env.dispose()
      burstSystem.dispose()
      burstRef.current = null
      disposeObjectTree(scene)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
      sceneRef.current = null
      cameraRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme])

  // Sync all 3D tokens & trigger smooth hops / yard exits / capture knockback arcs
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const map = tokenEntriesRef.current
    const nowMs = performance.now()

    // Group active tokens sharing the exact same board coordinate so they offset cleanly
    const cellGroups = new Map()
    players.forEach((p) => {
      p.tokens.forEach((prog, tokenIdx) => {
        const coord = getTokenGridCoords(p.seat, tokenIdx, prog)
        const key =
          prog < 0
            ? `yard-${p.id}-${tokenIdx}`
            : prog === FINISH_PROGRESS
              ? `finish-${p.seat}`
              : `${coord.row}-${coord.col}`
        if (!cellGroups.has(key)) cellGroups.set(key, [])
        cellGroups.get(key).push(`${p.id}-${tokenIdx}`)
      })
    })

    players.forEach((p, pIdx) => {
      p.tokens.forEach((prog, tokenIdx) => {
        const entryKey = `${p.id}-${tokenIdx}`
        const coord = getTokenGridCoords(p.seat, tokenIdx, prog)
        const cellKey =
          prog < 0
            ? `yard-${p.id}-${tokenIdx}`
            : prog === FINISH_PROGRESS
              ? `finish-${p.seat}`
              : `${coord.row}-${coord.col}`

        const groupIds = cellGroups.get(cellKey) || [entryKey]
        const slotIdx = groupIds.indexOf(entryKey)
        const offset = getSharedTileOffset(slotIdx, groupIds.length)
        const base = gridToWorld(coord.row, coord.col)
        const nextTarget = new THREE.Vector3(
          base.x + offset.x,
          BOARD_TOP_Y,
          base.z + offset.z,
        )

        let entry = map.get(entryKey)
        if (!entry) {
          const mesh = createLudoPawnMesh(pIdx, p.color, p.id, tokenIdx)
          mesh.position.copy(nextTarget)
          scene.add(mesh)
          entry = {
            mesh,
            playerId: p.id,
            tokenIdx,
            lastProg: prog,
            currentPos: nextTarget.clone(),
            startPos: nextTarget.clone(),
            targetPos: nextTarget.clone(),
            startTime: nowMs,
            duration: 0,
            mode: 'idle',
          }
          map.set(entryKey, entry)
          return
        }

        const movedDist = entry.targetPos.distanceTo(nextTarget)
        if (movedDist > 0.01) {
          const wasInYard = entry.lastProg === -1
          const sentToYard = prog === -1 && entry.lastProg >= 0
          const delta = prog - entry.lastProg

          const dx = nextTarget.x - entry.currentPos.x
          const dz = nextTarget.z - entry.currentPos.z
          if (Math.hypot(dx, dz) > 0.12) {
            entry.mesh.rotation.y = Math.atan2(dx, dz)
          }

          entry.startPos.copy(entry.currentPos)
          entry.targetPos.copy(nextTarget)
          entry.startTime = nowMs
          if (sentToYard) {
            entry.mode = 'knockback'
            entry.duration = 560
          } else if (wasInYard && prog === 0) {
            entry.mode = 'exit'
            entry.duration = 320
          } else if (delta === 1 || delta === -1) {
            entry.mode = 'hop'
            entry.duration = 190
          } else {
            entry.mode = 'hop'
            entry.duration = 340
          }
          entry.lastProg = prog
        }
      })
    })
  }, [players, theme])

  // Sync physical 3D Coin Shower coins on outer track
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

    const nowMs = performance.now()
    for (const coin of boardCoins) {
      if (map.has(coin.tileId)) continue
      const coord = OUTER_TRACK[coin.tileId]
      if (!coord) continue
      const pos = gridToWorld(coord.row, coord.col)
      const coinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.07, 20),
        new THREE.MeshStandardMaterial({
          color: 0xf5b82e,
          emissive: 0x5c3c00,
          emissiveIntensity: 0.35,
          roughness: 0.24,
          metalness: 0.72,
        }),
      )
      coinMesh.rotation.z = Math.PI / 2
      coinMesh.position.set(pos.x, BOARD_TOP_Y + 0.4, pos.z)
      coinMesh.castShadow = true
      scene.add(coinMesh)
      map.set(coin.tileId, {
        mesh: coinMesh,
        spawnTime: nowMs,
        phase: Math.random() * Math.PI * 2,
      })
    }
  }, [boardCoins, theme])

  // Trigger 3D burst particles + impact shake on captures / finishes / Bowser
  useEffect(() => {
    if (!fxEvent) return
    if (burstRef.current) {
      let pos = new THREE.Vector3(0, BOARD_TOP_Y, 0)
      if (fxEvent.trackIdx !== null && fxEvent.trackIdx !== undefined) {
        const coord = OUTER_TRACK[fxEvent.trackIdx]
        if (coord) pos = gridToWorld(coord.row, coord.col)
      }
      burstRef.current.spawnBurst(
        pos,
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
      aria-label="3D Ludo tabletop board"
    />
  )
}
