import { artUrl } from '../../art'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Batch static decorations by geometry. One draw per shape, rather than one
// per flower, sleeper, window, or plank. Instances share a per-scene material.
function workshop(parent) {
  const shapes = new Map()
  const paint = new T.MeshStandardMaterial({ roughness: 0.48 })
  const cursor = new T.Object3D()
  function stamp(key, make, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (!shapes.has(key)) shapes.set(key, { geometry: make(), instances: [] })
    cursor.position.set(x, y, z)
    cursor.rotation.set(rx, ry, rz, 'YXZ')
    cursor.scale.set(w, h, d)
    cursor.updateMatrix()
    shapes.get(key).instances.push([cursor.matrix.clone(), new T.Color(color)])
  }
  return {
    box: (...args) => stamp('block', () => new RoundedBoxGeometry(1, 1, 1, 1, 0.085), ...args),
    beam: (...args) => stamp('beam', () => new T.BoxGeometry(), ...args),
    orb: (...args) => stamp('orb', () => new T.SphereGeometry(1, 14, 10), ...args),
    drum: (c, x, y, z, r, h, ratio = 1, rx = 0, rz = 0) =>
      stamp(
        'd' + ratio,
        () => new T.CylinderGeometry(ratio, 1, 1, 32),
        c,
        x,
        y,
        z,
        r,
        h,
        r,
        rx,
        0,
        rz,
      ),
    finish() {
      for (const { geometry, instances } of shapes.values()) {
        const batch = new T.InstancedMesh(geometry, paint, instances.length)
        instances.forEach(([matrix, c], i) => {
          batch.setMatrixAt(i, matrix)
          batch.setColorAt(i, c)
        })
        batch.castShadow = batch.receiveShadow = true
        parent.add(batch)
      }
    },
  }
}

const gold = 0xffb923,
  ivory = 0xfff1d4,
  berry = 0xe63251,
  blue = 0x1656ba,
  pine = 0x009978

export function scenery(scene, land) {
  const sky = new T.TextureLoader().load(artUrl('worlds/' + land))
  sky.colorSpace = T.SRGBColorSpace
  scene.background = sky
  scene.fog = null
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const mote = new T.BufferGeometry()
  const dust = new Float32Array(180 * 3)
  for (let i = 0; i < dust.length; i += 3) {
    dust[i] = Math.sin(i * 12.3) * 19
    dust[i + 1] = (i % 13) - 4
    dust[i + 2] = Math.cos(i * 7.8) * 17
  }
  mote.setAttribute('position', new T.BufferAttribute(dust, 3))
  const sparks = new T.Points(
    mote,
    new T.PointsMaterial({
      size: 0.064,
      color: 0xfffbd4,
      opacity: 0.8,
      transparent: true,
      depthWrite: false,
    }),
  )
  scene.add(sparks)
  return {
    fit(aspect) {
      const w = Math.min(1, aspect),
        h = Math.min(1, 1 / aspect)
      sky.repeat.set(w, h)
      sky.offset.set((1 - w) / 2, (1 - h) * 0.84)
    },
    update(t) {
      if (!reduce) {
        sparks.position.y = Math.sin(t * 0.54)
        sparks.rotation.y = t * 0.021
      }
    },
    dispose() {
      sky.dispose()
      scene.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose()
      })
    },
  }
}

export function mascot(variant, color, classic = false) {
  const root = new T.Group()
  const body = new T.Group()
  root.add(body)
  const toy = workshop(body)
  const { orb, drum } = toy
  const nose = 0x271833
  const trim = [0xffd43b, 0x76e5ff, 0xff896e, 0xbe92ff][variant % 4]
  orb(color, 0, 0.41, 0, 0.32, 0.39, 0.29)
  orb(ivory, 0, 0.39, 0.15, 0.235, 0.28, 0.17)
  drum(trim, 0, 0.62, 0, 0.35, 0.117, 0.92)
  orb(color, 0, 0.96, 0, 0.464, 0.427, 0.414)
  orb(ivory, 0, 0.886, 0.207, 0.397, 0.34, 0.236)
  for (const k of [-1, 1]) {
    orb(color, k * 0.155, 0.107, 0.09, 0.162, 0.11, 0.19)
    orb(color, k * 0.33, 0.425, 0.045, 0.112, 0.19, 0.13, 0, 0, k * 0.44)
    const ear = variant === 1 ? 0.297 : 0.154
    orb(color, k * 0.291, 1.259, 0, 0.148, ear, 0.109, 0, 0, -k * 0.32)
    orb(trim, k * 0.291, 1.258, 0.054, 0.1, ear * 0.78, 0.07, 0, 0, -k * 0.32)
    orb(nose, k * 0.168, 0.974, 0.403, 0.052, 0.08, 0.04)
    orb(0xffffff, k * 0.18, 1.005, 0.436, 0.018, 0.023, 0.011)
    orb(0xff9488, k * 0.235, 0.876, 0.396, 0.061, 0.031, 0.02)
    orb(0xfffbeb, k * 0.061, 0.818, 0.425, 0.091, 0.068, 0.05)
    if (variant === 0) {
      orb(0x713337, k * 0.143, 1.244, 0.26, 0.164, 0.128, 0.084)
      orb(gold, k * 0.143, 1.244, 0.276, 0.147, 0.12, 0.093)
      orb(blue, k * 0.143, 1.25, 0.29, 0.124, 0.1, 0.095)
      orb(0x9ce9ff, k * 0.17, 1.28, 0.37, 0.053, 0.032, 0.014)
    }
  }
  orb(nose, 0, 0.875, 0.455, 0.064, 0.04, 0.045)
  body.rotation.x = -0.4
  body.position.z = 0.19
  body.position.y = 0.049
  toy.finish()
  const ring = new T.Mesh(
    new T.TorusGeometry(0.48, 0.055, 8, 28),
    new T.MeshBasicMaterial({ color: 0xffef45 }),
  )
  ring.name = classic ? 'selectRing' : 'activeRing'
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.052
  root.add(ring)
  const ally = new T.Group()
  ally.name = 'allyOrb'
  ally.visible = false
  const gem = new T.Mesh(new T.OctahedronGeometry(0.174), new T.MeshStandardMaterial())
  gem.name = 'allyOrbCore'
  gem.position.x = 0.65
  ally.add(gem)
  root.add(ally)
  return root
}

export function starShape() {
  const outline = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.34 : 0.68
    outline[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
  }
  outline.closePath()
  return new T.ExtrudeGeometry(outline, {
    depth: 0.14,
    bevelThickness: 0.1,
    bevelSize: 0.062,
    bevelSegments: 3,
  })
}

// Paths and arrows come from the movement graph, including conditional edges.
function bridge(kit, a, b, c) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    dy = b.y - a.y
  const yaw = Math.atan2(dx, dz),
    len = Math.hypot(dx, dz)
  const count = Math.max(3, Math.round(len / 0.38))
  const pitch = -Math.atan2(dy, len)
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2,
    mz = (a.z + b.z) / 2
  kit.beam(0x884126, mx, my - 0.27, mz, 1.1, 0.24, Math.hypot(len, dy), pitch, yaw)
  for (let i = 1; i < count; i++) {
    const f = i / count
    kit.beam(
      i % 2 ? c : ivory,
      a.x + dx * f,
      a.y + dy * f - 0.124,
      a.z + dz * f,
      1.14,
      0.133,
      len / count - 0.023,
      0,
      yaw,
    )
  }
  for (const k of [-1, 1]) {
    const x = k * Math.cos(yaw),
      z = -k * Math.sin(yaw)
    kit.beam(
      gold,
      mx + x * 0.55,
      my - 0.126,
      mz + z * 0.55,
      0.08,
      0.12,
      Math.hypot(len, dy),
      pitch,
      yaw,
    )
    kit.beam(
      0x632f50,
      mx + x * 0.105,
      my + 0.026,
      mz + z * 0.105,
      0.105,
      0.06,
      0.35,
      pitch,
      yaw - k * 0.75,
    )
  }
}

function garden(kit, x, y, z, s, tree = false) {
  const { orb, drum } = kit
  drum(0xd0974e, x, y - 0.26, z, 1.25 * s, 0.49, 1.12)
  orb(0x77cb49, x, y, z, 1.4 * s, 0.26, 1.35 * s)
  if (tree) {
    drum(0x984527, x, y + s, z, 0.147 * s, s * 2, 0.77)
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7
      orb(
        i % 2 ? pine : 0x61cc39,
        x + Math.sin(a) * s * 0.53,
        y + 2 * s,
        z + Math.cos(a) * s * 0.53,
        0.27 * s,
        0.148 * s,
        0.87 * s,
        0.27,
        a,
      )
    }
    orb(gold, x, y + s * 2.12, z, 0.22 * s, 0.24 * s, 0.22 * s)
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = (0.5 + (i % 3) * 0.22) * s
    const xx = x + r * Math.cos(a),
      zz = z + r * Math.sin(a)
    orb(i % 2 ? pine : 0x219b39, xx, y + 0.237, zz, 0.38 * s, 0.29 * s, 0.39 * s)
    orb([berry, ivory, gold][i % 3], xx, y + 0.23 + 0.27 * s, zz, 0.145 * s, 0.13 * s, 0.14 * s)
  }
}

function spire(kit, x, y, z, s, sea) {
  const { drum, orb } = kit
  const ring = (c, h, r, t, k = 1) => drum(c, x, y + s * h, z, s * r, s * t, k)
  ring(gold, 0.15, 1.22, 0.36)
  ring(ivory, 1.12, 1, 1.92, 0.83)
  ring(sea ? berry : blue, 1.33, 0.942, 0.6, 0.953)
  ring(gold, 2.1, 1.08, 0.18)
  ring(ivory, 2.25, 1.04, 0.16)
  ring(sea ? 0xffda4e : 0x0f96c7, 2.55, 0.81, 0.61)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const xx = x + Math.sin(a) * s * 0.84,
      zz = z + Math.cos(a) * s * 0.84
    drum(sea ? berry : gold, xx, y + 2.55 * s, zz, 0.047 * s, 0.7 * s)
    if (!(i % 2))
      orb(
        0x2d3677,
        x + Math.sin(a) * s * 0.96,
        y + 0.89 * s,
        z + Math.cos(a) * s * 0.96,
        0.21 * s,
        0.33 * s,
        0.21 * s,
      )
  }
  ring(gold, 2.89, 0.93, 0.13)
  orb(sea ? berry : blue, x, y + 2.94 * s, z, 0.91 * s, 0.72 * s, 0.91 * s)
  ring(gold, 3.75, 0.092, 0.58)
  orb(gold, x, y + 4.03 * s, z, 0.17 * s, 0.17 * s, 0.17 * s)
  if (!sea) {
    drum(gold, x + 0.82 * s, y + 3.56 * s, z, 0.19 * s, 1.9 * s, 1.45, 0, -1.16)
    drum(0x193e87, x + 1.72 * s, y + 3.96 * s, z, 0.203 * s, 0.17 * s, 1, 0, -1.16)
  }
}

function train(kit) {
  const { box, drum, orb, beam } = kit
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 7.75
    const c = [berry, 0x00675d, 0xab1646][i]
    box(c, x, -1.08, 0, 7.37, 2.31, 6.55)
    box(gold, x, -0.267, 0, 7.47, 0.24, 6.64)
    box(0xffb369, x, -0.03, 0, 7.4, 0.32, 6.62)
    for (let j = -3; j <= 3; j++) {
      box(gold, x + j, -1, 3.28, 0.83, 1, 0.11)
      box(0x164079, x + j, -1, 3.35, 0.67, 0.86, 0.09)
      box(0x74dbef, x + j, -1.1, 3.405, 0.52, 0.48, 0.03)
    }
    for (let j of [-2.3, 0, 2.3]) {
      drum(0x2a2549, x + j, -2.025, 3, 0.797, 0.54, 1, Math.PI / 2)
      drum(gold, x + j, -2.025, 3.28, 0.589, 0.1, 1, Math.PI / 2)
      drum(c, x + j, -2.025, 3.36, 0.38, 0.12, 1, Math.PI / 2)
    }
    beam(ivory, x, -2.025, 3.47, 4.9, 0.118, 0.08)
    for (let j = -4; j < 5; j++) orb(gold, x + j * 0.82, 0.187, 3.23, 0.102, 0.124, 0.102)
  }
  for (let sign of [-1, 1]) {
    beam(0x423667, 0, -2.92, sign * 2.95, 42, 0.19, 0.22)
    beam(gold, 0, -2.79, sign * 2.95, 42, 0.08, 0.24)
  }
  box(0x0b6363, 6.64, 0.93, 0, 1.98, 1.64, 2)
  box(gold, 6.64, 1.79, 0, 2.32, 0.19, 2.27)
  for (const x of [6.22, 7.05]) {
    box(gold, x, 1.1, 1.01, 0.67, 0.84, 0.14)
    box(0x1c4774, x, 1.1, 1.09, 0.5, 0.66, 0.092)
    box(0x81e5ff, x, 1.23, 1.146, 0.4, 0.24, 0.04)
  }
  drum(berry, 8.24, 0.74, 0, 0.76, 1.7, 1, 0, Math.PI / 2)
  for (const x of [7.7, 8.34, 9.07]) drum(gold, x, 0.74, 0, 0.786, 0.09, 1, 0, Math.PI / 2)
  orb(0xfff8ae, 9.16, 0.8, 0, 0.19, 0.38, 0.38)
  drum(berry, 12, -0.77, 0, 1.4, 2.4, 1, 0, Math.PI / 2)
  drum(gold, 13.23, -0.77, 0, 1.2, 0.24, 1, 0, Math.PI / 2)
  drum(0x422647, 12.23, 0.9, 0, 0.45, 1.64, 1.34)
  drum(gold, 12.23, 1.65, 0, 0.74, 0.24)
  for (let i = 0; i < 28; i++) {
    const x = i * 1.53 - 21
    drum(i % 2 ? pine : 0x1cb171, x, -3.5, -5.8 - (i % 3) * 2, 1.81, 3 + (i % 4), 0.03)
  }
}

export function makeIsland(scene, board) {
  const kit = workshop(scene)
  const { drum, orb } = kit
  const sea = board.id === 'tidepoolAtoll',
    rail = board.id === 'gildedExpress'
  const special = new T.Group()
  const conditional = workshop(special)
  scene.add(special)
  let water = null
  if (rail) train(kit)
  else if (sea) {
    water = new T.Mesh(
      new T.CylinderGeometry(5.6, 5.6, 0.06, 48),
      new T.MeshStandardMaterial({
        color: 0x10d5dd,
        roughness: 0.2,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    )
    scene.add(water)
    garden(kit, -4.4, -0.04, -1.8, 1.99)
    spire(kit, -4.4, 0.21, -1.8, 1.13, true)
    for (const [x, z] of [
      [-11, 9],
      [5, -9],
      [11, -4],
      [-11, -5],
      [9, 9],
      [-2, 12.6],
      [11, 4],
      [-12, 2],
    ])
      garden(kit, x, -0.26, z, 1.15, true)
  } else {
    // Layered observatory island with a full circuit on each level.
    for (const [y, r, c, h, ratio] of [
      [-2.4, 6.6, blue, 3.41, 1.38],
      [-0.65, 9.6, gold, 0.34, 1],
      [-0.399, 9.56, ivory, 0.46, 1],
      [-0.19, 8.5, 0x78cc67, 0.15, 1],
      [0.8, 4.8, ivory, 2, 1],
      [1.89, 5.45, blue, 0.31, 1],
      [2.08, 5.51, gold, 0.13, 1],
      [2.15, 5.38, 0xffcf99, 0.18, 1],
    ])
      drum(c, 0, y, 0, r, h, ratio)
    spire(kit, 1.84, 2.26, -1.35, 0.9, false)
    for (const [x, z, s] of [
      [-7, -8, 0.9],
      [8, -7, 1.1],
      [-10, 1, 0.65],
      [0, -10, 0.83],
      [10, 0, 0.62],
    ]) {
      drum(blue, x, -1.65, z, 1.04 * s, 3.15, 1.32)
      spire(kit, x, -0.14, z, s, false)
    }
    for (const [x, z] of [
      [-4, 5.6],
      [5.8, 4],
      [-6, -2],
      [6, -2],
      [0, -6],
      [-2, 9],
      [4, 9],
      [-9, -4],
    ])
      garden(kit, x, -0.12, z, 0.85)
    for (let i = 0; i < 26; i++) {
      const a = (i * Math.PI) / 13
      orb(
        i % 3 ? 0xffffff : 0xffd1f4,
        Math.cos(a) * 11.6,
        -2.6 - (i % 3),
        Math.sin(a) * 11.6,
        2.9,
        1.76,
        2.8,
      )
    }
  }
  for (const n of board.nodes) {
    if (!rail) {
      drum(sea ? 0x9e4f2e : blue, n.x, n.y - 0.65, n.z, 1.005, 1.002, 1.07)
      drum(gold, n.x, n.y - 0.18, n.z, 1.135, 0.14)
      drum(sea ? 0xffc276 : ivory, n.x, n.y - 0.116, n.z, 1.08, 0.13)
    }
    for (const next of n.next) bridge(kit, n, board.nodeMap[next], sea ? 0xd68542 : 0xf7c783)
    const alt = n.surgeShortcutTo ?? n.lowTideShortcutTo
    if (alt !== undefined) bridge(conditional, n, board.nodeMap[alt], 0x20e5fb)
  }
  kit.finish()
  conditional.finish()
  return { water, special }
}
