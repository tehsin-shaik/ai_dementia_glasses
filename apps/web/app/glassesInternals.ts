import * as THREE from "three";

import type { GlassesParts } from "./glassesScene";

/**
 * Concept internals for the take-apart view. The supplied GLB only has the outer shell (frame, lenses,
 * arms, camera windows), so the electronics are simple PBR primitives placed where they would sit in a
 * real pair, grouped into the systems a teardown would label. Nothing here is a claim about real hardware.
 */

export type SystemColour = "red" | "blue" | "orange" | "green" | "black";

export type InternalSystem = {
  id: string;
  index: number;
  title: string;
  colour: SystemColour;
  tag: string;
  detail: string;
  /** Which side of the part the short label sits on. */
  side: "up" | "down";
  /** Displacement when fully exploded, in model space (x right, y up, z towards the viewer). */
  offset: THREE.Vector3;
  group: THREE.Group;
  /** Where the label pin and the dashed guide attach, in model space when assembled. */
  anchor: THREE.Vector3;
};

export const SYSTEM_COLOURS: Record<SystemColour, string> = {
  red: "#d6453d",
  blue: "#2f6fe4",
  orange: "#e8841a",
  green: "#1f9d66",
  black: "#1d1d1f",
};

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 128): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const pcbTexture = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = "#1f5c3b";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#c9a85a";
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    ctx.beginPath();
    ctx.moveTo(10 + i * 17, 8);
    ctx.lineTo(10 + i * 17, 40 + (i % 3) * 20);
    ctx.lineTo(30 + i * 17, 60 + (i % 3) * 20);
    ctx.lineTo(30 + i * 17, h - 8);
    ctx.stroke();
  }
  ctx.fillStyle = "#e3c37a";
  for (let i = 0; i < 24; i += 1) ctx.fillRect(12 + (i % 12) * 20, i < 12 ? 14 : h - 22, 8, 8);
  ctx.fillStyle = "#15171a";
  ctx.fillRect(w * 0.38, h * 0.3, w * 0.24, h * 0.4);
  ctx.fillRect(w * 0.72, h * 0.35, w * 0.1, h * 0.3);
});
const cellTexture = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = "#c9ced4";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#8f979f";
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillStyle = "#1c2624";
  ctx.font = "bold 28px Inter, sans-serif";
  ctx.fillText("Li-ion 150 mAh", 18, 58);
  ctx.font = "20px Inter, sans-serif";
  ctx.fillText("3.85 V · concept cell", 18, 92);
});
const pcb = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: pcbTexture ?? undefined, roughness: 0.55, metalness: 0.1 });
const chip = new THREE.MeshPhysicalMaterial({ color: 0x15171a, roughness: 0.35, metalness: 0.3 });
const copper = new THREE.MeshPhysicalMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.9 });
const steel = new THREE.MeshPhysicalMaterial({ color: 0xaeb4bb, roughness: 0.3, metalness: 1 });
const pouch = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: cellTexture ?? undefined, roughness: 0.4, metalness: 0.5 });
const graphite = new THREE.MeshPhysicalMaterial({ color: 0x2b2d31, roughness: 0.6, metalness: 0.4 });
const rubber = new THREE.MeshPhysicalMaterial({ color: 0x333639, roughness: 0.9 });
const glassy = new THREE.MeshPhysicalMaterial({ color: 0x9fd8d0, transmission: 0.8, roughness: 0.05, transparent: true, opacity: 0.8, side: THREE.DoubleSide });

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}
function cyl(r: number, h: number, material: THREE.Material, x: number, y: number, z: number, axis: "x" | "y" | "z" = "y"): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), material);
  mesh.position.set(x, y, z);
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  return mesh;
}

/** Builds the eight labelled groups around the normalised shell bounding box and adds them to `parent`. */
export function buildInternals(parent: THREE.Object3D, shell: THREE.Box3, parts: GlassesParts): InternalSystem[] {
  const front = shell.max.z;
  const back = shell.min.z;
  const top = shell.max.y;
  const mid = (shell.max.y + shell.min.y) / 2;
  const armX = shell.max.x - 0.008;
  const systems: InternalSystem[] = [];

  function system(id: string, index: number, title: string, colour: SystemColour, tag: string, detail: string, side: "up" | "down", offset: [number, number, number], anchor: [number, number, number], build: (g: THREE.Group) => void) {
    const group = new THREE.Group();
    build(group);
    parent.add(group);
    systems.push({ id, index, title, colour, tag, detail, side, offset: new THREE.Vector3(...offset), anchor: new THREE.Vector3(...anchor), group });
  }

  system("optics", 1, "Lens & display", "blue", "Concept", "Two lenses; a micro-projector and combiner would put one short line of text in view.", "down", [-0.05, -0.04, 0.14], [-0.085, mid - 0.06, front], (g) => {
    [-0.062, 0.062].forEach((x) => {
      const film = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.04), glassy);
      film.position.set(x, mid - 0.004, front - 0.03);
      g.add(film);
    });
  });

  system("camera", 2, "Camera", "green", "Software today", "Sees what you see. In the prototype this is your phone or laptop camera.", "up", [-0.02, 0.012, 0.035], [-0.105, top - 0.012, front], (g) => {
    g.add(cyl(0.0042, 0.012, chip, -0.105, top - 0.014, front - 0.016, "z"));
    g.add(cyl(0.0048, 0.001, glassy, -0.105, top - 0.014, front - 0.009, "z"));
    g.add(box(0.014, 0.012, 0.003, steel, -0.105, top - 0.014, front - 0.024));
  });

  system("frame", 3, "Frame", "black", "Concept", "Holds the lenses, nose pads and hinges; the shell is the supplied model.", "up", [0, 0, 0], [-0.095, top + 0.006, front], (g) => {
  });

  system("compute", 4, "Processor", "orange", "Concept", "Low-power processor, motion sensor and a graphite heat spreader in the left temple.", "up", [-0.035, 0.02, -0.02], [-armX, mid, front - 0.065], (g) => {
    g.add(box(0.0012, 0.011, 0.03, pcb, -armX - 0.004, mid, front - 0.06));
    g.add(box(0.0016, 0.007, 0.009, chip, -armX - 0.0055, mid, front - 0.058));
    g.add(box(0.0006, 0.011, 0.026, graphite, -armX - 0.0075, mid, front - 0.06));
  });

  system("wireless", 5, "Wireless", "blue", "Phone today", "Bluetooth and Wi-Fi to the companion phone, which does the heavy lifting.", "up", [-0.035, 0.02, -0.05], [-armX, mid, front - 0.125], (g) => {
    g.add(box(0.0012, 0.006, 0.01, chip, -armX - 0.004, mid, front - 0.11));
    g.add(box(0.0006, 0.003, 0.02, copper, -armX - 0.0055, mid + 0.0045, front - 0.11));
  });

  system("battery", 6, "Battery", "red", "Concept", "Small lithium cell with protection circuit and charging contacts in the right temple.", "up", [0.035, 0.02, -0.05], [armX, mid, front - 0.13], (g) => {
    g.add(box(0.0035, 0.011, 0.05, pouch, armX + 0.004, mid, front - 0.12));
    g.add(box(0.0012, 0.008, 0.012, pcb, armX + 0.004, mid, front - 0.155));
  });

  system("audio", 7, "Speakers", "green", "Concept", "Open-ear speakers in each temple, with the microphones and capture button in the frame.", "down", [0, -0.012, -0.12], [armX, mid - 0.008, front - 0.038], (g) => {
    [-1, 1].forEach((s) => g.add(box(0.004, 0.007, 0.018, chip, s * (armX + 0.003), mid - 0.004, front - 0.035)));
  });

  system("temples", 8, "Temple", "black", "Concept", "Outer covers that close over the electronics; they fold at the hinges.", "down", [0, 0, -0.12], [armX, mid - 0.004, front - 0.16], () => undefined);

  // Concept parts are drawn 1.6× life size so they read at page scale, scaled about their own centres.
  systems.forEach((s) => s.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.scale.multiplyScalar(1.6); }));
  // Each hover card points at the centre of what it names (shell meshes included), measured in model space.
  const shellFor: Record<string, THREE.Object3D[]> = { optics: parts.lenses, camera: parts.cameras, frame: parts.frame, temples: parts.arms };
  const bounds = new THREE.Box3();
  parent.updateMatrixWorld(true);
  systems.forEach((s) => {
    s.group.traverse((o) => { o.userData.systemId = s.id; });
    (shellFor[s.id] ?? []).forEach((o) => { o.userData.systemId = s.id; });
    bounds.makeEmpty();
    s.group.updateMatrixWorld(true);
    if (s.group.children.length && s.id !== "frame") bounds.expandByObject(s.group);
    (shellFor[s.id] ?? []).forEach((o) => bounds.expandByObject(o));
    if (!bounds.isEmpty()) {
      bounds.getCenter(s.anchor);
      parent.worldToLocal(s.anchor);
    }
    s.group.userData.basePosition = s.group.position.clone();
  });
  return systems;
}

export function applyInternalsExplode(systems: InternalSystem[], amount: number): void {
  systems.forEach((s) => {
    s.group.visible = amount > 0.12;
    const base = s.group.userData.basePosition as THREE.Vector3;
    s.group.position.copy(base).addScaledVector(s.offset, amount);
  });
}
