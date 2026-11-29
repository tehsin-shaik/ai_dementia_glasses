"use client";

import Link from "next/link";
import { useState } from "react";

const LINKS = [
  { href: "#modules", label: "Overview" },
  { href: "#inside", label: "Modules" },
  { href: "#research", label: "Research" },
  { href: "/caregiver", label: "Caregivers" },
];

/** The homepage bar: frosted, quiet, one dark pill to the demo. Other pages keep SiteNav. */
export default function HomeNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="mc-nav">
      <div className="mc-nav-inner">
        <Link href="/" className="mc-nav-brand"><img src="/brand/memorycue-mark.svg" alt="" width="24" height="24" />MemoryCue</Link>
        <nav className={`mc-nav-links ${open ? "is-open" : ""}`} aria-label="Primary">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</Link>
          ))}
          <Link href="/app" className="mc-nav-cta mc-nav-cta-mobile" onClick={() => setOpen(false)}>Try the demo</Link>
        </nav>
        <Link href="/app" className="mc-nav-cta">Try the demo</Link>
        <button type="button" className="mc-nav-menu" aria-expanded={open} aria-label="Menu" onClick={() => setOpen((value) => !value)}>
          <span /><span />
        </button>
      </div>
    </header>
  );
}
