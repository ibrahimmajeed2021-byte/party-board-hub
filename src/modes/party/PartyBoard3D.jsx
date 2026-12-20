import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { getThemeConfig } from '../../config/themes'
import {
  buildBoardEnvironment,
  createBurstSystem,
  createCircularDiscTexture,
  createMiniTileProp,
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

function buildConnector(a, b, material, width = 0.42, yOffset = -0.06, height = 0.08) {
  const start = new THREE.Vector3(a.x, a.y + yOffset, a.z)
  const end = new THREE.Vector3(b.x, b.y + yOffset, b.z)
  const dist = start.distanceTo(end)
  const mid = start.clone().add(end).multiplyScalar(0.5)
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, dist),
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

function buildGhostNpc(x, y, z) {
  const group = new THREE.Group()
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.22,
    roughness: 0.35,
  })
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xc4b5fd,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  })

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), whiteMat)
  body.scale.set(1, 1.15, 1)
  body.position.y = 0.72
  body.castShadow = true
  group.add(body)

  const eyeGeo = new THREE.SphereGeometry(0.06, 8, 8)
  const eyeL = new THREE.Mesh(eyeGeo, inkMat)
  eyeL.position.set(-0.14, 0.8, 0.36)
  const eyeR = new THREE.Mesh(eyeGeo, inkMat)
  eyeR.position.set(0.14, 0.8, 0.36)
  group.add(eyeL, eyeR)

  const armGeo = new THREE.SphereGeometry(0.11, 10, 8)
  const armL = new THREE.Mesh(armGeo, whiteMat)
  armL.position.set(-0.42, 0.68, 0.14)
  const armR = new THREE.Mesh(armGeo, whiteMat)
  armR.position.set(0.42, 0.68, 0.14)
  group.add(armL, armR)

  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lanternMat)
  lantern.position.set(0.55, 0.56, 0.25)
  group.add(lantern)

  group.position.set(x, y, z)
  return { mesh: group, baseY: y, phase: Math.random() * Math.PI * 2 }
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

function buildJunctionSignpost(node, targetNodes) {
  const group = new THREE.Group()
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 })
  const arrowColors = [0xfacc15, 0x38bdf8, 0x10b981]

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.15, 7), woodMat)
  pole.position.y = 0.56
  pole.castShadow = true
  group.add(pole)

  targetNodes.slice(0, 2).forEach((tNode, idx) => {
    const dx = tNode.x - node.x
    const dz = tNode.z - node.z
    const ang = Math.atan2(dx, dz)
    const sign = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.56, 4),
      new THREE.MeshStandardMaterial({
        color: arrowColors[idx % arrowColors.length],
        roughness: 0.35,
      }),
    )
    sign.rotation.x = Math.PI / 2
    const holder = new THREE.Group()
    holder.position.y = 0.96 - idx * 0.24
    holder.rotation.y = ang
    sign.position.z = 0.26
    holder.add(sign)
    group.add(holder)
  })

  // Offset neatly just off the tile corner
  group.position.set(node.x - 0.92, node.y, node.z - 0.82)
  return group
}

function buildMushroomCluster(x, y, z) {
  const group = new THREE.Group()
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.7 })
  const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
  const dotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
  const specs = [
    [0, 0, 1],
    [0.42, 0.24, 0.68],
    [-0.35, 0.28, 0.58],
  ]
  for (const [ox, oz, sc] of specs) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 * sc, 0.14 * sc, 0.42 * sc, 8),
      stemMat,
    )
    stem.position.set(ox, 0.21 * sc, oz)
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 * sc, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      capMat,
    )
    cap.position.set(ox, 0.38 * sc, oz)
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06 * sc, 8, 6), dotMat)
    dot.position.set(ox + 0.1 * sc, 0.58 * sc, oz + 0.08 * sc)
    group.add(stem, cap, dot)
  }
  group.position.set(x, y, z)
  return group
}

function buildSmilingTreeGuardian(x, y, z) {
  const group = new THREE.Group()
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 })
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x15803d,
    emissiveIntensity: 0.18,
    roughness: 0.6,
    flatShading: true,
  })
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.4 })

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.85, 1.9, 10), trunkMat)
  trunk.position.y = 0.95
  trunk.castShadow = true
  group.add(trunk)

  // Friendly eyes & rosy cheeks on the trunk
  const eyeGeo = new THREE.SphereGeometry(0.08, 8, 8)
  const eyeL = new THREE.Mesh(eyeGeo, inkMat)
  eyeL.position.set(-0.22, 1.15, 0.64)
  const eyeR = new THREE.Mesh(eyeGeo, inkMat)
  eyeR.position.set(0.22, 1.15, 0.64)
  const cheekGeo = new THREE.SphereGeometry(0.07, 8, 8)
  const cheekL = new THREE.Mesh(cheekGeo, cheekMat)
  cheekL.position.set(-0.36, 0.98, 0.6)
  const cheekR = new THREE.Mesh(cheekGeo, cheekMat)
  cheekR.position.set(0.36, 0.98, 0.6)
  group.add(eyeL, eyeR, cheekL, cheekR)

  // Lush layered canopy
  const canopy = new THREE.Group()
  for (const [cx, cy, cz, r] of [
    [0, 2.35, 0, 1.25],
    [-0.78, 2.0, 0.35, 0.85],
    [0.78, 2.05, -0.25, 0.88],
    [0.15, 3.05, 0.1, 0.82],
  ]) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat)
    puff.position.set(cx, cy, cz)
    puff.castShadow = true
    canopy.add(puff)
  }
  group.add(canopy)
  group.position.set(x, y, z)
  return { root: group, swayTarget: canopy }
}

function buildSegmentedCaterpillar(x, y, z) {
  const group = new THREE.Group()
  const segColors = [0xfacc15, 0xfb923c, 0xfacc15, 0xfb923c, 0x34d399]
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
  const segments = []
  for (let i = 0; i < segColors.length; i += 1) {
    const seg = new THREE.Mesh(
      new THREE.SphereGeometry(i === 0 ? 0.36 : 0.3, 12, 10),
      new THREE.MeshStandardMaterial({ color: segColors[i], roughness: 0.35 }),
    )
    seg.position.set(i * 0.48 - 0.96, 0.32, Math.sin(i * 0.9) * 0.22)
    seg.castShadow = true
    group.add(seg)
    segments.push(seg)
  }
  // Cute eyes on head segment
  const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8)
  const eyeL = new THREE.Mesh(eyeGeo, inkMat)
  eyeL.position.set(-1.18, 0.44, 0.18)
  const eyeR = new THREE.Mesh(eyeGeo, inkMat)
  eyeR.position.set(-1.18, 0.44, -0.14)
  group.add(eyeL, eyeR)
  group.position.set(x, y, z)
  return { root: group, segments }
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

function buildGalleriaScenery(scene) {
  // Sunlit cream-and-gold glass sky arches + central fountain ring + pastel awnings + balloon bundles
  const archMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.35,
    metalness: 0.2,
  })
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
    roughness: 0.25,
    metalness: 0.65,
  })
  for (const rz of [-8.8, 8.8]) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.22, 10, 36, Math.PI),
      archMat,
    )
    arch.position.set(0, 1.8, rz)
    scene.add(arch)
  }

  // Sparkling central fountain water ring on lower plaza
  const fountain = new THREE.Mesh(
    new THREE.RingGeometry(6.4, 7.1, 36),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      side: THREE.DoubleSide,
    }),
  )
  fountain.rotation.x = -Math.PI / 2
  fountain.position.set(0, -0.17, -0.2)
  scene.add(fountain)

  // Floating pastel balloon bundles at the 4 plaza corners
  const balloonColors = [0xff4d6d, 0xfacc15, 0x38bdf8, 0xa855f7]
  for (const [bx, bz] of [
    [-8.6, 8.2],
    [8.6, 8.2],
    [-8.6, -8.2],
    [8.6, -8.2],
  ]) {
    scene.add(buildPalmTree(bx, bz, 0.72))
    for (let i = 0; i < 3; i += 1) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 12, 10),
        new THREE.MeshStandardMaterial({
          color: balloonColors[(i + Math.abs(Math.round(bx))) % balloonColors.length],
          roughness: 0.25,
        }),
      )
      b.position.set(bx + (i - 1) * 0.35, 3.2 + (i % 2) * 0.35, bz)
      scene.add(b)
    }
  }

  // Warm gold gallery finials
  for (const [gx, gz] of [
    [-6.2, -6.2],
    [6.2, -6.2],
    [-6.2, 6.2],
    [6.2, 6.2],
  ]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), goldMat)
    lamp.position.set(gx, 1.6, gz)
    scene.add(lamp)
  }
}

function buildAtollScenery(scene) {
  // Rocky cliff volcano islet backdrop + red-and-white striped buoys + wooden pier posts
  const cliffMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    roughness: 0.88,
    flatShading: true,
  })
  const greenCapMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    roughness: 0.68,
    flatShading: true,
  })
  const volcano = new THREE.Mesh(new THREE.ConeGeometry(4.2, 5.4, 8), cliffMat)
  volcano.position.set(0, 1.9, -14.2)
  scene.add(volcano)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.26, 8, 16), greenCapMat)
  rim.rotation.x = Math.PI / 2
  rim.position.set(0, 4.3, -14.2)
  scene.add(rim)

  // Red-and-white buoys floating on the turquoise lagoon
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  const buoys = []
  for (const [bx, bz] of [
    [-11.2, 5.4],
    [11.4, -4.6],
    [-10.8, -6.5],
    [10.8, 6.2],
  ]) {
    const buoy = new THREE.Group()
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.5, 12), redMat)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 12), whiteMat)
    band.position.y = 0.06
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), whiteMat)
    top.position.y = 0.36
    buoy.add(base, band, top)
    buoy.position.set(bx, -0.45, bz)
    scene.add(buoy)
    buoys.push({ mesh: buoy, baseY: -0.45, phase: bx + bz })
  }
  return buoys
}

function buildHighlandExpressScenery(scene) {
  // Storybook highland meadow hills, layered pine trees, white flower tufts & wooden fences behind the train
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    roughness: 0.75,
    flatShading: true,
  })
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.7,
    flatShading: true,
  })
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })

  for (const [hx, hz, hr, hh] of [
    [-9.5, -8.5, 4.4, 3.6],
    [-1.5, -9.8, 5.2, 4.4],
    [8.2, -8.8, 4.6, 3.8],
  ]) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7), hillMat)
    hill.position.set(hx, hh / 2 - 1.3, hz)
    scene.add(hill)
  }

  for (const [tx, tz] of [
    [-11.5, -5.8],
    [-6.2, -6.2],
    [-0.5, -6.6],
    [5.2, -6.0],
    [10.8, -5.6],
  ]) {
    const tree = new THREE.Group()
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.2, 6), trunkMat)
    trunk.position.y = 0.6
    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 7), pineMat)
    tier1.position.y = 1.8
    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 7), pineMat)
    tier2.position.y = 2.75
    tree.add(trunk, tier1, tier2)
    tree.position.set(tx, -1.1, tz)
    scene.add(tree)

    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), flowerMat)
    flower.position.set(tx + 0.7, -0.95, tz + 0.6)
    scene.add(flower)
  }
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
          if (isLift || Math.abs(target.y - node.y) > 0.6) {
            scene.add(buildConnector(node, target, isLift ? liftMat : bridgeMat, 0.46, -0.05, 0.1))
          }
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

      // Brass deck walkways only for inter-car couplings
      const deckBridgeMat = new THREE.MeshStandardMaterial({
        color: 0xc2912b,
        roughness: 0.4,
        metalness: 0.55,
      })
      for (const node of board.nodes) {
        for (const nextId of node.next) {
          const target = board.nodeMap[nextId]
          if (!target || node.car === target.car) continue
          scene.add(buildConnector(node, target, deckBridgeMat, 0.54, -0.1, 0.06))
        }
      }
    }

    // ===== SLEEK CIRCULAR GLOSSY TABLETOP DISCS + RIBBON PATHS + BEACONS =====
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
    const pathRibbonMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.85,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    const beaconGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.42, 14, 1, true)
    const beacons = []
    const miniProps = []

    // Grounded warm sandstone ribbon paths cleanly offset below circular discs (zero z-fighting)
    for (const node of board.nodes) {
      for (const nextId of node.next) {
        const target = board.nodeMap[nextId]
        if (!target || Math.abs(target.y - node.y) > 0.6) continue
        if (boardId === 'gildedExpress' && node.car !== target.car) continue
        scene.add(buildConnector(node, target, pathRibbonMat, 0.58, -0.07, 0.04))
      }
    }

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
      mesh.position.set(node.x, node.y + 0.04, node.z)
      mesh.receiveShadow = true
      mesh.castShadow = true
      scene.add(mesh)

      const outerRim = new THREE.Mesh(rimGeo, whiteRimMat)
      outerRim.rotation.x = Math.PI / 2
      outerRim.position.set(node.x, node.y + TILE_HEIGHT / 2 + 0.05, node.z)
      scene.add(outerRim)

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

    // ===== LIVING 3D BOARD NPCs, JUNCTION SIGNPOSTS & WHIMSICAL SCENERY =====
    const npcBobbers = []
    let centerpieceSway = null
    let caterpillarProp = null

    for (const node of board.nodes) {
      if (node.type === 'phantom') {
        const ghost = buildGhostNpc(node.x + 1.18, node.y, node.z - 0.95)
        scene.add(ghost.mesh)
        npcBobbers.push(ghost)
      } else if (node.type === 'shop') {
        const stall = buildMerchantStallNpc(node.x - 1.15, node.y, node.z - 1.05)
        scene.add(stall.root)
        npcBobbers.push(stall)
      }

      const branchIds = [...(node.next || [])]
      if (node.surgeShortcutTo !== undefined) branchIds.push(node.surgeShortcutTo)
      if (node.lowTideShortcutTo !== undefined) branchIds.push(node.lowTideShortcutTo)
      if (branchIds.length > 1 || node.type === 'start') {
        const targets = branchIds.map((id) => board.nodeMap[id]).filter(Boolean)
        if (targets.length > 0) {
          scene.add(buildJunctionSignpost(node, targets))
        }
      }
    }

    if (boardId === 'skylineSpire') {
      buildGalleriaScenery(scene)
      // Smiling Tree Guardian centerpiece + mushroom clusters around the plaza
      const guardian = buildSmilingTreeGuardian(0, 2.14, -0.2)
      scene.add(guardian.root)
      centerpieceSway = guardian.swayTarget
      for (const [mx, mz] of [
        [-6.2, 4.2],
        [6.1, -3.4],
        [-3.6, -6.1],
      ]) {
        scene.add(buildMushroomCluster(mx, -0.18, mz))
      }
    } else if (boardId === 'tidepoolAtoll') {
      const buoys = buildAtollScenery(scene)
      npcBobbers.push(...buoys)
      // Wiggling segmented garden caterpillar + coral mushrooms near boardwalk
      caterpillarProp = buildSegmentedCaterpillar(-5.0, 0.25, -2.6)
      scene.add(caterpillarProp.root)
      scene.add(buildMushroomCluster(5.8, 0.25, 2.2))
    } else if (boardId === 'gildedExpress') {
      buildHighlandExpressScenery(scene)
      // Vintage luggage trunks & smiling guardian mascot on Lounge Roof
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 })
      const claspMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 })
      for (const [tx, tz] of [
        [-8.6, 0.2],
        [0.4, -0.1],
        [7.8, 0.2],
      ]) {
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.48, 0.52), trunkMat)
        trunk.position.set(tx, 0.52, tz)
        trunk.castShadow = true
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.55), claspMat)
        clasp.position.set(tx, 0.56, tz)
        scene.add(trunk, clasp)
      }
      caterpillarProp = buildSegmentedCaterpillar(-3.4, 0.3, -0.2)
      scene.add(caterpillarProp.root)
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
      for (const npc of npcBobbers) {
        npc.mesh.position.y = npc.baseY + Math.sin(elapsed * 2.6 + npc.phase) * 0.1
        npc.mesh.rotation.y = Math.sin(elapsed * 1.4 + npc.phase) * 0.18
      }
      if (centerpieceSway) {
        centerpieceSway.rotation.z = Math.sin(elapsed * 1.35) * 0.045
      }
      if (caterpillarProp) {
        caterpillarProp.segments.forEach((seg, idx) => {
          seg.position.y = 0.32 + Math.sin(elapsed * 3.8 - idx * 0.7) * 0.07
        })
      }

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
