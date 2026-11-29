"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { applyInternalsExplode, buildInternals, SYSTEM_COLOURS, type InternalSystem } from "./glassesInternals";
import { applyExplode, createRenderer, loadEnvironment, loadGlasses, studioLights, type GlassesParts } from "./glassesScene";

type Label = Pick<InternalSystem, "id" | "index" | "title" | "colour" | "tag" | "detail" | "side">;

const HERO_END = 0.22; // scroll progress at which the hero copy has gone and the take-apart begins
const LABEL_START = 0.5; // explode amount at which the labels and leader lines appear

/**
 * One pinned stage for the top of the homepage. At the top the glasses sit large on the right beside the
 * hero copy; scrolling brings them to the centre and lifts them apart into eight labelled groups, with
 * thin leader lines running to a numbered column on the right.
 */
export default function GlassesShowcase() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelsRef = useRef<HTMLUListElement | null>(null);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [labels, setLabels] = useState<Label[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    const labelList = labelsRef.current;
    if (!canvas || !section || !labelList) return;
    const element: HTMLCanvasElement = canvas;
    const pinned: HTMLElement = section;
    const list: HTMLUListElement = labelList;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let parts: GlassesParts | null = null;
    let model: THREE.Group | null = null;
    let systems: InternalSystem[] = [];
    let target = 0;
    let shown = 0;
    let narrow = false;
    const renderer = createRenderer(element);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 50);
    camera.position.set(0, 0.08, 0.9);
    studioLights(scene);
    const pmrem = new THREE.PMREMGenerator(renderer);

    // Drag turns the glasses themselves; the camera never moves, so they stay put and keep their size.
    const drag = { x: 0, y: 0, vx: 0, vy: 0, active: false, lastX: 0, lastY: 0 };
    let idleSpin = 0;
    let currentAmount = 0;
    function onPointerDown(e: PointerEvent) {
      if (currentAmount > 0.3) return; // the labelled layout stays put once it is apart
      drag.active = true;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      element.setPointerCapture(e.pointerId);
    }
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(2, 2);
    let hoveredId: string | null = null;
    function onPointerMove(e: PointerEvent) {
      const rect = element.getBoundingClientRect();
      pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      if (!drag.active) return;
      drag.vx = (e.clientX - drag.lastX) * 0.006;
      drag.vy = (e.clientY - drag.lastY) * 0.004;
      drag.x += drag.vx;
      drag.y = Math.max(-0.5, Math.min(0.5, drag.y + drag.vy));
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
    }
    function onPointerUp() {
      drag.active = false;
    }
    function onPointerLeave() {
      pointer.set(2, 2);
    }
    element.addEventListener("pointerleave", onPointerLeave);
    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerup", onPointerUp);
    element.addEventListener("pointercancel", onPointerUp);

    void Promise.all([loadEnvironment(), loadGlasses()]).then(([hdr, loaded]) => {
      if (disposed) return;
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      model = loaded.model;
      parts = loaded.parts;
      scene.add(model);
      systems = buildInternals(model, loaded.shell, parts);
      model.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.material = (mesh.material as THREE.Material).clone(); });
      setLabels(systems.map(({ id, index, title, colour, tag, detail, side }) => ({ id, index, title, colour, tag, detail, side })));
      setReady(true);
    });

    function onScroll() {
      const rect = pinned.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      target = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
    }
    function resize() {
      const { clientWidth, clientHeight } = element;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      narrow = camera.aspect < 1;
      camera.updateProjectionMatrix();
    }
    resize();
    onScroll();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    window.addEventListener("scroll", onScroll, { passive: true });

    const world = new THREE.Vector3();
    let lastReported = -1;
    renderer.setAnimationLoop(() => {
      shown += (target - shown) * 0.1;
      const explode = Math.min(1, Math.max(0, (shown - HERO_END) / (1 - HERO_END)));
      const amount = reduceMotion ? (shown > HERO_END ? 1 : 0) : explode;
      currentAmount = amount;
      // Hero: glasses large on the right (or below the copy on phones). Take-apart: centred and lifted apart.
      const t = Math.min(1, shown / HERO_END);
      const x = narrow ? 0.05 * t : (0.1 - 0.1 * t);
      const y = narrow ? -0.15 + 0.15 * t : -0.02 - 0.01 * t;
      const look = narrow ? 0.06 * (1 - t) : y;
      camera.position.set(0, look, (narrow ? 1.55 : 0.8) + (narrow ? 0.9 : 0.3) * t);
      camera.lookAt(0, look, 0);
      if (!drag.active) {
        drag.vx *= 0.92;
        drag.vy *= 0.92;
        drag.x += drag.vx;
        drag.y = Math.max(-0.5, Math.min(0.5, drag.y + drag.vy));
        if (!reduceMotion && shown < 0.02) idleSpin += 0.0025;
        // Ease the user's spin back out as the take-apart begins so the labelled view stays readable.
        const settle = 1 - 0.15 * amount;
        drag.x *= settle;
        drag.y *= settle;
      }
      if (model) {
        model.position.set(x, y, 0);
        model.rotation.set(0.1 + 0.42 * amount + drag.y, -0.5 - 0.45 * amount + drag.x + Math.sin(idleSpin) * 0.35, 0.02 * amount);
      }
      if (parts) applyExplode(parts, amount);
      applyInternalsExplode(systems, amount);
      renderer.render(scene, camera);

      // Hover: pick the part under the pointer once the glasses are apart, tint it and place the card beside it.
      const { clientWidth: w, clientHeight: h } = element;
      let hit: string | null = null;
      if (model && amount > 0.5 && pointer.x <= 1) {
        raycaster.setFromCamera(pointer, camera);
        const intersections = raycaster.intersectObject(model, true);
        const first = intersections.find((i) => i.object.visible && i.object.userData.systemId);
        hit = first ? (first.object.userData.systemId as string) : null;
      }
      if (hit !== hoveredId) {
        hoveredId = hit;
        setHovered(hit);
        model?.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const material = mesh.material as THREE.MeshPhysicalMaterial;
          if (!material.emissive) return;
          material.emissive.setHex(mesh.userData.systemId && mesh.userData.systemId === hit ? 0x2f6b60 : 0x000000);
          material.emissiveIntensity = 0.35;
        });
        element.style.cursor = hit ? "pointer" : "";
      }
      const card = cardRef.current;
      if (card && hoveredId) {
        const system = systems.find((s) => s.id === hoveredId);
        if (system) {
          world.copy(system.anchor).addScaledVector(system.offset, amount);
          model?.localToWorld(world);
          world.project(camera);
          const cx = ((world.x + 1) / 2) * w;
          const cy = ((1 - world.y) / 2) * h;
          card.style.transform = `translate(${Math.min(w - 280, Math.max(12, cx + 18))}px, ${Math.max(12, cy - 24)}px)`;
          card.style.opacity = "1";
        }
      }
      const rounded = Math.round(shown * 100) / 100;
      if (rounded !== lastReported) {
        lastReported = rounded;
        setProgress(rounded);
      }
    });
    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      element.removeEventListener("pointerleave", onPointerLeave);
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", onPointerUp);
      renderer.setAnimationLoop(null);
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  const explode = Math.min(1, Math.max(0, (progress - HERO_END) / (1 - HERO_END)));
  const heroVisible = progress < HERO_END * 0.8;
  const labelsVisible = explode > LABEL_START;
  const hoveredLabel = labelsVisible ? labels.find((l) => l.id === hovered) ?? null : null;

  return (
    <section ref={sectionRef} className="mc-showcase" id="inside" aria-labelledby="hero-title">
      <div className="mc-showcase-sticky">
        <div className={`mc-showcase-stage ${ready ? "is-ready" : ""}`}>
          <canvas ref={canvasRef} className="mc-showcase-canvas" aria-label="Concept render of MemoryCue glasses; drag to look around, scroll to take it apart" />
        </div>
        <div className={`mc-showcase-copy mc-hero-copy mc-wrap ${heroVisible ? "is-visible" : ""}`} aria-hidden={!heroVisible}>
          <p className="mc-kicker">MemoryCue glasses · concept</p>
          <h1 id="hero-title">Memory,<br />in plain sight.</h1>
          <p className="mc-lead">Hands-free help that names the people, things and moments you&apos;ve lost track of — only when it has really seen them.</p>
          <div className="mc-actions mc-actions-left">
            <Link className="mc-button" href="/app">Try MemoryCue</Link>
            <Link className="mc-link" href="#modules">How it works ›</Link>
          </div>
          <p className="mc-hero-note">No MemoryCue glasses exist yet · software research prototype</p>
        </div>
        <div className={`mc-showcase-copy mc-teardown-title ${heroVisible ? "" : "is-visible"}`} aria-hidden={heroVisible}>
          <h2>Inside MemoryCue.</h2>
          <p className="mc-lead mc-teardown-lead">Scroll to explore the components.</p>
        </div>
        <ul ref={labelsRef} className="mc-part-list">
          {labels.map((label) => (
            <li key={label.index} className="mc-part-label">{label.title}: {label.detail}</li>
          ))}
        </ul>
        {hoveredLabel ? (
          <div ref={cardRef} className="mc-part-card" role="status">
            <span className="mc-part-card-dot" style={{ background: SYSTEM_COLOURS[hoveredLabel.colour] }} />
            <div>
              <h3>
                {hoveredLabel.title} <span className={`mc-tag mc-tag-${hoveredLabel.tag === "Concept" ? "concept" : "real"}`}>{hoveredLabel.tag}</span>
              </h3>
              <p>{hoveredLabel.detail}</p>
            </div>
          </div>
        ) : null}
        <p className={`mc-showcase-hover-hint ${labelsVisible && !hoveredLabel ? "is-visible" : ""}`}>Hover a part to see what it is</p>
        <p className={`mc-showcase-note ${labelsVisible ? "is-visible" : ""}`}>Illustrative hardware concept · Software prototype today.</p>
        <span className="mc-showcase-hint">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Drag to explore · scroll to open it up
        </span>
      </div>
    </section>
  );
}
