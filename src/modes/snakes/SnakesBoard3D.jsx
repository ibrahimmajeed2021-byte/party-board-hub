import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import {
  BOARD_GRID,
  getActiveConnections,
  getTileCoords,
} from './boardData'

const TILE_SIZE = 2.0
const TILE_GAP = 0.24
const CELL_STEP = TILE_SIZE + TILE_GAP
const TILE_HEIGHT = 0.44
const BOARD_TOP_Y = TILE_HEIGHT / 2

const TILE_THEME = {
  normal: { bg: '#1e232e', accent: '#64748b', tag: '' },
  start: { bg: '#183329', accent: '#3ecf8e', tag: 'GO' },
  finish: { bg: '#3b2f13', accent: '#f5b82e', tag: 'WIN' },
  blue: { bg: '#192c47', accent: '#4ba3e3', tag: '+3' },
  red: { bg: '#381c21', accent: '#f26457', tag: '-3' },
  shop: { bg: '#143336', accent: '#2dd4bf', tag: 'SHOP' },
  item: { bg: '#162b3d', accent: '#38bdf8', tag: 'ITEM' },
  lucky: { bg: '#173324', accent: '#3ecf8e', tag: 'LUCKY' },
  unlucky: { bg: '#362516', accent: '#f59e0b', tag: 'OOPS' },
  event: { bg: '#261f3d', accent: '#a78bfa', tag: 'EVENT' },
  chanceTime: { bg: '#381c33', accent: '#f472b6', tag: 'CHANCE' },
  bowser: { bg: '#3d1518', accent: '#ef4444', tag: 'BOWSER' },
}

const GLOW_RING_TYPES = new Set([
  'shop',
  'item',
  'lucky',
  'chanceTime',
  'bowser',
  'finish',
])

function tileToWorld(tileNumber) {
  const { row, col } = getTileCoords(tileNumber)
  return new THREE.Vector3(
    (col - 3.5) * CELL_STEP,
    BOARD_TOP_Y,
    (row - 3.5) * CELL_STEP,
  )
}

function getPawnSlotOffset(slotIdx, total) {
  if (total <= 1) return { x: 0, z: 0 }
  if (total === 2) {
    return slotIdx === 0 ? { x: -0.42, z: 0.12 } : { x: 0.42, z: -0.12 }
  }
  if (total === 3) {
    const pts = [
      { x: -0.44, z: 0.28 },
      { x: 0.44, z: 0.28 },
      { x: 0, z: -0.4 },
    ]
    return pts[slotIdx] || { x: 0, z: 0 }
  }
  const pts = [
    { x: -0.42, z: -0.36 },
    { x: 0.42, z: -0.36 },
    { x: -0.42, z: 0.36 },
    { x: 0.42, z: 0.36 },
  ]
  return pts[slotIdx] || { x: 0, z: 0 }
}

function createTileTexture(tileNumber, tileType) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const theme = TILE_THEME[tileType] || TILE_THEME.normal

  // Base fill
  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, 256, 256)

  // Subtle inner frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, 236, 236)

  // Accent top bar for special spaces
  if (tileType !== 'normal') {
    ctx.fillStyle = theme.accent
    ctx.fillRect(10, 10, 236, 12)
  }

  // Tile number (top-left)
  ctx.fillStyle = 'rgba(243, 244, 246, 0.88)'
  ctx.font = '700 44px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(String(tileNumber), 24, 30)

  // Center tag / emblem
  if (theme.tag) {
    ctx.fillStyle = theme.accent
    ctx.font =
      theme.tag.length <= 3
        ? '800 58px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
        : '800 40px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(theme.tag, 128, 154)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createPawnMesh(variant, hexColor) {
  const group = new THREE.Group()
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    roughness: 0.38,
    metalness: 0.12,
  })
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.6,
    metalness: 0.2,
  })
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.3,
    metalness: 0.55,
  })

  // Ground pedestal
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.16, 18),
    bodyMat,
  )
  base.position.y = 0.08
  base.castShadow = true
  base.receiveShadow = true
  group.add(base)

  // Tapered torso
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 0.56, 16),
    bodyMat,
  )
  torso.position.y = 0.44
  torso.castShadow = true
  group.add(torso)

  const v = variant % 4

  if (v === 0) {
    // Crowned Knight
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), bodyMat)
    head.position.y = 0.88
    head.castShadow = true
    group.add(head)

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.16, 0.14, 6),
      goldMat,
    )
    crown.position.y = 1.13
    crown.castShadow = true
    group.add(crown)
  } else if (v === 1) {
    // Cat / Fox ears
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), bodyMat)
    head.position.y = 0.88
    head.castShadow = true
    group.add(head)

    const earGeo = new THREE.ConeGeometry(0.09, 0.24, 8)
    const earL = new THREE.Mesh(earGeo, bodyMat)
    earL.position.set(-0.14, 1.12, 0)
    earL.rotation.z = 0.25
    earL.castShadow = true
    group.add(earL)

    const earR = new THREE.Mesh(earGeo, bodyMat)
    earR.position.set(0.14, 1.12, 0)
    earR.rotation.z = -0.25
    earR.castShadow = true
    group.add(earR)
  } else if (v === 2) {
    // Star Mage Hat
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), bodyMat)
    head.position.y = 0.86
    head.castShadow = true
    group.add(head)

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.05, 16),
      bodyMat,
    )
    brim.position.y = 1.02
    brim.castShadow = true
    group.add(brim)

    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 14), bodyMat)
    hat.position.y = 1.24
    hat.castShadow = true
    group.add(hat)
  } else {
    // Visor Bot
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.38, 0.4),
      bodyMat,
    )
    head.position.y = 0.9
    head.castShadow = true
    group.add(head)

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.14, 0.08),
      darkMat,
    )
    visor.position.set(0, 0.91, 0.19)
    group.add(visor)

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8),
      darkMat,
    )
    stem.position.y = 1.16
    group.add(stem)

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), goldMat)
    bulb.position.y = 1.27
    group.add(bulb)
  }

  // Subtle eye dots on non-bot variants facing +Z
  if (v !== 3) {
    const eyeGeo = new THREE.SphereGeometry(0.035, 8, 8)
    const eyeL = new THREE.Mesh(eyeGeo, darkMat)
    eyeL.position.set(-0.08, 0.9, 0.21)
    group.add(eyeL)

    const eyeR = new THREE.Mesh(eyeGeo, darkMat)
    eyeR.position.set(0.08, 0.9, 0.21)
    group.add(eyeR)
  }

  // Active turn ring (hidden unless active)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.56, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf5b82e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.03
  ring.name = 'activeRing'
  ring.visible = false
  group.add(ring)

  return group
}

function buildConnectionsGroup(boardFlipped) {
  const group = new THREE.Group()
  const { ladders, snakes } = getActiveConnections(boardFlipped)

  const railMat = new THREE.MeshStandardMaterial({
    color: 0x3ecf8e,
    roughness: 0.35,
    metalness: 0.25,
  })
  const rungMat = new THREE.MeshStandardMaterial({
    color: 0x86efac,
    roughness: 0.4,
    metalness: 0.2,
  })
  const snakeMat = new THREE.MeshStandardMaterial({
    color: 0xf26457,
    roughness: 0.42,
    metalness: 0.1,
  })
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111318 })

  const upAxis = new THREE.Vector3(0, 1, 0)

  // 3D Ladders
  for (const ladder of ladders) {
    const start = tileToWorld(ladder.from)
    const end = tileToWorld(ladder.to)
    start.y = BOARD_TOP_Y + 0.14
    end.y = BOARD_TOP_Y + 0.14

    const dir = new THREE.Vector3().subVectors(end, start)
    const len = dir.length()
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5)
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.24)
    const quat = new THREE.Quaternion().setFromUnitVectors(
      upAxis,
      dir.clone().normalize(),
    )

    const railGeo = new THREE.CylinderGeometry(0.055, 0.055, len, 8)
    for (const sign of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, railMat)
      rail.position.copy(mid).addScaledVector(perp, sign)
      rail.quaternion.copy(quat)
      rail.castShadow = true
      group.add(rail)
    }

    const rungCount = Math.max(4, Math.round(len / 0.85))
    const rungGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8)
    const rungQuat = new THREE.Quaternion().setFromUnitVectors(
      upAxis,
      perp.clone().normalize(),
    )
    for (let i = 1; i < rungCount; i += 1) {
      const t = i / rungCount
      const pos = new THREE.Vector3().lerpVectors(start, end, t)
      const rung = new THREE.Mesh(rungGeo, rungMat)
      rung.position.copy(pos)
      rung.quaternion.copy(rungQuat)
      rung.castShadow = true
      group.add(rung)
    }
  }

  // 3D Curved Snakes
  for (const snake of snakes) {
    const start = tileToWorld(snake.from)
    const end = tileToWorld(snake.to)
    const dir = new THREE.Vector3().subVectors(end, start)
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize()

    const p0 = new THREE.Vector3(start.x, BOARD_TOP_Y + 0.24, start.z)
    const p1 = new THREE.Vector3()
      .lerpVectors(start, end, 0.32)
      .addScaledVector(perp, 0.72)
    p1.y = BOARD_TOP_Y + 0.34
    const p2 = new THREE.Vector3()
      .lerpVectors(start, end, 0.68)
      .addScaledVector(perp, -0.72)
    p2.y = BOARD_TOP_Y + 0.24
    const p3 = new THREE.Vector3(end.x, BOARD_TOP_Y + 0.14, end.z)

    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3])
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 26, 0.11, 10, false),
      snakeMat,
    )
    tube.castShadow = true
    group.add(tube)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), snakeMat)
    head.position.copy(p0)
    head.castShadow = true
    group.add(head)

    // Tiny eyes on snake head
    const eyeGeo = new THREE.SphereGeometry(0.04, 8, 8)
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat)
    eyeL.position.copy(p0).add(new THREE.Vector3(-0.08, 0.12, 0.13))
    group.add(eyeL)
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat)
    eyeR.position.copy(p0).add(new THREE.Vector3(0.08, 0.12, 0.13))
    group.add(eyeR)
  }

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

export default function SnakesBoard3D({
  players,
  activePlayerId,
  slidingPlayerId,
  boardFlipped,
  cameraMode,
  boardCoins = [],
}) {
  const containerRef = useRef(null)
  const sceneRef = useRef(null)
  const connectionsRef = useRef(null)
  const pawnEntriesRef = useRef(new Map())
  const coinEntriesRef = useRef(new Map()) // tileId -> { mesh, spawnTime }

  const cameraModeRef = useRef(cameraMode)
  const activePlayerIdRef = useRef(activePlayerId)
  const playersRef = useRef(players)

  useEffect(() => {
    cameraModeRef.current = cameraMode
  }, [cameraMode])

  useEffect(() => {
    activePlayerIdRef.current = activePlayerId
  }, [activePlayerId])

  useEffect(() => {
    playersRef.current = players
  }, [players])

  // Initialize Three.js world once
  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const pawnEntries = pawnEntriesRef.current
    const coinEntries = coinEntriesRef.current

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#111318')
    scene.fog = new THREE.FogExp2('#111318', 0.0155)
    sceneRef.current = scene

    const width = container.clientWidth || 560
    const height = container.clientHeight || 480

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120)
    camera.position.set(0, 17.5, 14)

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
    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x161922, 0.8)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35)
    keyLight.position.set(11, 19, 13)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.near = 2
    keyLight.shadow.camera.far = 48
    const d = 14
    keyLight.shadow.camera.left = -d
    keyLight.shadow.camera.right = d
    keyLight.shadow.camera.top = d
    keyLight.shadow.camera.bottom = -d
    keyLight.shadow.bias = -0.0005
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.42)
    rimLight.position.set(-12, 10, -12)
    scene.add(rimLight)

    // Tabletop Ground & Beveled Base Slab
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(72, 72),
      new THREE.MeshStandardMaterial({ color: 0x0e1015, roughness: 0.95 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.82
    ground.receiveShadow = true
    scene.add(ground)

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(19.6, 0.72, 19.6),
      new THREE.MeshStandardMaterial({
        color: 0x13161e,
        roughness: 0.82,
        metalness: 0.14,
      }),
    )
    plinth.position.y = -0.46
    plinth.receiveShadow = true
    plinth.castShadow = true
    scene.add(plinth)

    const rimSlab = new THREE.Mesh(
      new THREE.BoxGeometry(18.8, 0.22, 18.8),
      new THREE.MeshStandardMaterial({
        color: 0x1c212c,
        roughness: 0.7,
        metalness: 0.18,
      }),
    )
    rimSlab.position.y = -0.05
    rimSlab.receiveShadow = true
    scene.add(rimSlab)

    // 64 Extruded 3D Tiles
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE)
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x151821,
      roughness: 0.75,
      metalness: 0.1,
    })
    const specialRings = []

    for (const tile of BOARD_GRID.flat()) {
      const topTex = createTileTexture(tile.number, tile.type)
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
      const pos = tileToWorld(tile.number)
      mesh.position.set(pos.x, 0, pos.z)
      mesh.receiveShadow = true
      mesh.castShadow = true
      scene.add(mesh)

      if (GLOW_RING_TYPES.has(tile.type)) {
        const theme = TILE_THEME[tile.type]
        const ringMesh = new THREE.Mesh(
          new THREE.RingGeometry(0.84, 0.94, 4),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(theme.accent),
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
          }),
        )
        ringMesh.rotation.x = -Math.PI / 2
        ringMesh.rotation.z = Math.PI / 4
        ringMesh.position.set(pos.x, BOARD_TOP_Y + 0.015, pos.z)
        scene.add(ringMesh)
        specialRings.push(ringMesh)
      }
    }

    // Initial Ladders & Snakes
    const connGroup = buildConnectionsGroup(false)
    scene.add(connGroup)
    connectionsRef.current = connGroup

    // ResizeObserver for crisp Mac + iPhone Safari layout
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 320
      const h = container.clientHeight || 320
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    // Smooth camera state
    const lookTarget = new THREE.Vector3(0, 0.3, 0)
    const desiredCamPos = new THREE.Vector3(0, 17.5, 14)
    const desiredLook = new THREE.Vector3(0, 0.3, 0)

    let rafId = 0
    const clock = new THREE.Clock()

    function animate() {
      rafId = requestAnimationFrame(animate)
      const elapsed = clock.getElapsedTime()
      const nowMs = performance.now()

      // Subtle pulse on special space border rings
      const pulse = 0.34 + Math.sin(elapsed * 2.6) * 0.14
      for (const r of specialRings) {
        r.material.opacity = pulse
      }

      // Spin & bounce physical 3D Coin Shower coins
      for (const coinEntry of coinEntries.values()) {
        const ageSec = (nowMs - coinEntry.spawnTime) / 1000
        const dropOffset =
          ageSec < 0.42
            ? Math.abs(Math.cos((ageSec / 0.42) * Math.PI * 1.5)) *
              (1 - ageSec / 0.42) *
              1.6
            : 0
        const hover = Math.sin(elapsed * 3.6 + coinEntry.phase) * 0.08
        coinEntry.mesh.position.y = BOARD_TOP_Y + 0.48 + dropOffset + hover
        coinEntry.mesh.rotation.y = elapsed * 2.8 + coinEntry.phase
      }

      // Animate pawns (parabolic step hops, smooth glides, active idle bob)
      let activePawnPos = null

      for (const [playerId, entry] of pawnEntries.entries()) {
        const isActive = playerId === activePlayerIdRef.current
        const ring = entry.mesh.getObjectByName('activeRing')
        if (ring) ring.visible = isActive

        const t =
          entry.duration > 0
            ? Math.min(1, (nowMs - entry.startTime) / entry.duration)
            : 1
        // Smooth ease-out cubic
        const ease = 1 - Math.pow(1 - t, 3)

        entry.currentPos.lerpVectors(entry.startPos, entry.targetPos, ease)

        let yLift = 0
        if (t < 1) {
          if (entry.mode === 'hop') {
            yLift = Math.sin(t * Math.PI) * 0.72
          } else if (entry.mode === 'slide') {
            yLift = Math.sin(t * Math.PI) * 0.45
          }
        } else if (isActive) {
          yLift = Math.abs(Math.sin(elapsed * 3.4)) * 0.14
        }

        entry.mesh.position.set(
          entry.currentPos.x,
          BOARD_TOP_Y + yLift,
          entry.currentPos.z,
        )

        if (isActive) {
          activePawnPos = entry.mesh.position
        }
      }

      // Dynamic Mario Party Follow vs Overview Camera
      if (cameraModeRef.current === 'follow' && activePawnPos) {
        const clampedX = THREE.MathUtils.clamp(activePawnPos.x, -7.2, 7.2)
        const clampedZ = THREE.MathUtils.clamp(activePawnPos.z, -7.2, 7.6)
        desiredCamPos.set(clampedX * 0.88, 7.2, clampedZ + 7.4)
        desiredLook.set(clampedX, 0.55, clampedZ - 0.5)
      } else {
        // Grand angled tabletop overview
        const isPortrait = camera.aspect < 0.92
        desiredCamPos.set(0, isPortrait ? 23.5 : 18.2, isPortrait ? 16.5 : 13.8)
        desiredLook.set(0, 0, 0.4)
      }

      camera.position.lerp(desiredCamPos, 0.08)
      lookTarget.lerp(desiredLook, 0.1)
      camera.lookAt(lookTarget)

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      pawnEntries.clear()
      coinEntries.clear()
      disposeObjectTree(scene)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
      sceneRef.current = null
      connectionsRef.current = null
    }
  }, [])

  // Rebuild 3D ladders & snakes when boardFlipped toggles
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    if (connectionsRef.current) {
      scene.remove(connectionsRef.current)
      disposeObjectTree(connectionsRef.current)
    }
    const nextGroup = buildConnectionsGroup(boardFlipped)
    scene.add(nextGroup)
    connectionsRef.current = nextGroup
  }, [boardFlipped])

  // Sync player pawns & trigger smooth parabolic hops / slides
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const map = pawnEntriesRef.current
    const activeIds = new Set(players.map((p) => p.id))

    // Remove any stale pawns
    for (const [id, entry] of map.entries()) {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        disposeObjectTree(entry.mesh)
        map.delete(id)
      }
    }

    const nowMs = performance.now()

    players.forEach((p, idx) => {
      const coOccupants = players.filter((o) => o.position === p.position)
      const slotIdx = coOccupants.findIndex((o) => o.id === p.id)
      const slot = getPawnSlotOffset(slotIdx, coOccupants.length)
      const basePos = tileToWorld(p.position)
      const nextTarget = new THREE.Vector3(
        basePos.x + slot.x,
        BOARD_TOP_Y,
        basePos.z + slot.z,
      )

      let entry = map.get(p.id)
      if (!entry) {
        const mesh = createPawnMesh(idx, p.color)
        mesh.position.copy(nextTarget)
        scene.add(mesh)
        entry = {
          mesh,
          lastTile: p.position,
          currentPos: nextTarget.clone(),
          startPos: nextTarget.clone(),
          targetPos: nextTarget.clone(),
          startTime: nowMs,
          duration: 0,
          mode: 'idle',
        }
        map.set(p.id, entry)
        return
      }

      const movedDist = entry.targetPos.distanceTo(nextTarget)
      if (movedDist > 0.01) {
        const tileDelta = Math.abs(p.position - entry.lastTile)
        const isSlide = slidingPlayerId === p.id || tileDelta > 1

        // Face direction of movement smoothly
        const dx = nextTarget.x - entry.currentPos.x
        const dz = nextTarget.z - entry.currentPos.z
        if (Math.hypot(dx, dz) > 0.15) {
          entry.mesh.rotation.y = Math.atan2(dx, dz)
        }

        entry.startPos.copy(entry.currentPos)
        entry.targetPos.copy(nextTarget)
        entry.startTime = nowMs
        entry.duration = isSlide ? 540 : 210
        entry.mode = isSlide ? 'slide' : tileDelta === 1 ? 'hop' : 'idle'
        entry.lastTile = p.position
      }
    })
  }, [players, slidingPlayerId])

  // Sync physical 3D Coin Shower coins
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const map = coinEntriesRef.current
    const activeIds = new Set(boardCoins.map((c) => c.tileId))

    for (const [tileId, entry] of map.entries()) {
      if (!activeIds.has(tileId)) {
        scene.remove(entry.mesh)
        disposeObjectTree(entry.mesh)
        map.delete(tileId)
      }
    }

    const nowMs = performance.now()
    for (const coin of boardCoins) {
      if (map.has(coin.tileId)) continue
      const pos = tileToWorld(coin.tileId)
      const coinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.09, 20),
        new THREE.MeshStandardMaterial({
          color: 0xf5b82e,
          emissive: 0x5c3c00,
          emissiveIntensity: 0.35,
          roughness: 0.24,
          metalness: 0.72,
        }),
      )
      coinMesh.rotation.z = Math.PI / 2
      coinMesh.position.set(pos.x, BOARD_TOP_Y + 0.5, pos.z)
      coinMesh.castShadow = true
      scene.add(coinMesh)
      map.set(coin.tileId, {
        mesh: coinMesh,
        spawnTime: nowMs,
        phase: Math.random() * Math.PI * 2,
      })
    }
  }, [boardCoins])

  return (
    <div
      ref={containerRef}
      className="board-3d-canvas"
      aria-label="3D Snakes and Ladders tabletop board"
    />
  )
}
