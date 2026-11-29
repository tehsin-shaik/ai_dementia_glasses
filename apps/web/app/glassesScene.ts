import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

/**
 * The concept glasses used on the homepage: a user-supplied GLB with its brand marks hidden, PBR
 * materials tuned for a light studio, and the parts grouped so the exploded view can move them apart.
 */

export const MODEL_URL = "/models/memorycue-glasses.glb";
export const HDR_URL = "/hdr/studio_small_03_1k.hdr";

export type PartName = "frame" | "lenses" | "arms" | "cameras";

export type GlassesParts = Record<PartName, THREE.Object3D[]>;

export const EXPLODE_OFFSETS: Record<PartName, THREE.Vector3> = {
  frame: new THREE.Vector3(0, 0, 0),
  lenses: new THREE.Vector3(-0.05, -0.04, 0.14),
  arms: new THREE.Vector3(0, 0, -0.12),
  cameras: new THREE.Vector3(0, 0, 0),
};

let modelPromise: Promise<THREE.Group> | null = null;
let envPromise: Promise<THREE.DataTexture> | null = null;

export function loadEnvironment(): Promise<THREE.DataTexture> {
  envPromise ??= new RGBELoader().loadAsync(HDR_URL);
  return envPromise;
}

function partFor(material: string, node: string): PartName | "logo" {
  const name = material.toLowerCase();
  const nodeName = node.toLowerCase();
  if (name.startsWith("rb white") || name.startsWith("ray ban") || name.startsWith("svgmat")) return "logo";
  // GLTFLoader sanitises node names ("inside lens.002" becomes "inside_lens002"), so match loosely.
  if (nodeName.startsWith("sphere")) return "cameras";
  if (nodeName.startsWith("legs")) return "arms";
  if (name.startsWith("glass") && nodeName.includes("lens")) return "lenses";
  return "frame";
}

function upgradeMaterial(mesh: THREE.Mesh, part: PartName): void {
  const name = ((mesh.material as THREE.Material).name || "").toLowerCase();
  if (part === "lenses") {
    mesh.material = new THREE.MeshPhysicalMaterial({
      color: 0x2a3a3a,
      transmission: 0.6,
      roughness: 0.05,
      thickness: 0.004,
      ior: 1.5,
      transparent: true,
      envMapIntensity: 2,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    });
    return;
  }
  if (name.startsWith("camera lens")) {
    mesh.material = new THREE.MeshPhysicalMaterial({ color: 0x111418, roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 2 });
    return;
  }
  mesh.material = new THREE.MeshPhysicalMaterial({
    color: 0x0c0d0f,
    roughness: 0.18,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.6,
  });
}

/** Loads the GLB once, normalises it to ~0.26 units wide and centred, and returns a fresh clone per caller. */
export async function loadGlasses(): Promise<{ model: THREE.Group; parts: GlassesParts; shell: THREE.Box3 }> {
  modelPromise ??= new GLTFLoader().loadAsync(MODEL_URL).then((gltf) => {
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const scale = 0.26 / Math.max(size.x, size.y, size.z);
    root.scale.setScalar(scale);
    const centre = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
    root.position.sub(centre);
    const wrapper = new THREE.Group();
    wrapper.add(root);
    return wrapper;
  });
  const source = await modelPromise;
  const model = source.clone(true);
  const parts: GlassesParts = { frame: [], lenses: [], arms: [], cameras: [] };
  model.traverse((object) => {
    if (!(object as THREE.Mesh).isMesh) return;
    const mesh = object as THREE.Mesh;
    const part = partFor((mesh.material as THREE.Material).name, mesh.name);
    if (part === "logo") {
      mesh.visible = false;
      return;
    }
    upgradeMaterial(mesh, part);
    parts[part].push(mesh);
  });
  const shell = new THREE.Box3().setFromObject(model);
  return { model, parts, shell };
}

export function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

export function studioLights(scene: THREE.Scene): void {
  const key = new THREE.SpotLight(0xffffff, 6, 0, 0.6, 0.5, 1.5);
  key.position.set(0.6, 0.9, 0.7);
  scene.add(key);
  const rim = new THREE.PointLight(0x2bd4b4, 1.2, 3);
  rim.position.set(-0.5, 0.2, -0.4);
  scene.add(rim);
}

/** Moves each part along its explode offset in world space; `amount` 0 = assembled, 1 = fully apart. */
export function applyExplode(parts: GlassesParts, amount: number): void {
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const local = new THREE.Vector3();
  (Object.keys(parts) as PartName[]).forEach((part) => {
    const offset = EXPLODE_OFFSETS[part];
    parts[part].forEach((object) => {
      const base = (object.userData.basePosition ??= object.position.clone()) as THREE.Vector3;
      if (!object.parent) return;
      object.parent.getWorldQuaternion(quaternion);
      object.parent.getWorldScale(scale);
      local.copy(offset).applyQuaternion(quaternion.invert()).divide(scale);
      object.position.copy(base).addScaledVector(local, amount);
    });
  });
}
