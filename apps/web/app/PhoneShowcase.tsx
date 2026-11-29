"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * Two CSS phones holding real captures of the Expo app. Not interactive: the section pins while it
 * scrolls, the front phone tilts gently and its screen switches from Home to Today (a crossfade, like
 * changing tabs); the second phone behind shows Safe.
 */
export default function PhoneShowcase() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const pin = element.closest<HTMLElement>(".mc-pin") ?? element;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    function update() {
      frame = 0;
      const rect = pin.getBoundingClientRect();
      const range = Math.max(1, rect.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / range));
      element!.style.setProperty("--p", (reduceMotion ? 0 : progress).toFixed(3));
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="mc-phones">
      <div className="mc-phone mc-phone-back">
        <div className="mc-phone-island" aria-hidden="true" />
        <div className="mc-phone-screen">
          <Image src="/home/screen-memories.webp" alt="MemoryCue Memories screen: recent saved moments and the people the caregiver listed" width={600} height={1298} className="mc-phone-shot" />
        </div>
      </div>
      <div className="mc-phone mc-phone-front">
        <div className="mc-phone-island" aria-hidden="true" />
        <div className="mc-phone-screen">
          <Image src="/home/screen-home.webp" alt="MemoryCue Home screen answering where the keys are" width={600} height={1298} className="mc-phone-shot" />
          <Image src="/home/screen-reminders.webp" alt="MemoryCue Reminders screen with the home plan and timely hints" width={600} height={1298} className="mc-phone-shot mc-phone-shot-next" />
        </div>
      </div>
    </div>
  );
}
