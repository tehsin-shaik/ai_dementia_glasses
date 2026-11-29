"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type SiteNavProps = {
  tone?: "light" | "dark";
};

const LINKS = [
  { href: "/", label: "Product" },
  { href: "/experience", label: "Experience" },
  { href: "/caregiver", label: "Caregiver" },
];

/** Same bar as the homepage: frosted, quiet, one dark pill to the demo. */
export default function SiteNav({ tone = "light" }: SiteNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className={`mc-nav site-nav site-nav-${tone}`}>
      <div className="mc-nav-inner">
        <Link href="/" className="mc-nav-brand"><img src="/brand/memorycue-mark.svg" alt="" width="24" height="24" />MemoryCue</Link>
        <nav className={`mc-nav-links ${open ? "is-open" : ""}`} aria-label="Primary navigation">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setOpen(false)}>{link.label}</Link>
          ))}
          <Link href="/app" className="mc-nav-cta mc-nav-cta-mobile" onClick={() => setOpen(false)}>Try the demo</Link>
        </nav>
        <Link href="/app" className="mc-nav-cta" aria-current={pathname === "/app" ? "page" : undefined}>Try the demo</Link>
        <button type="button" className="mc-nav-menu" aria-expanded={open} aria-label={open ? "Close navigation menu" : "Open navigation menu"} onClick={() => setOpen((value) => !value)}>
          <span /><span />
        </button>
      </div>
    </header>
  );
}
