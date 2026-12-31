"use client";

import Link from "next/link";
import { useRef, useEffect } from "react";

function Links() {
  return (
    <>
      <Link href="/#debates">Debates</Link>
      <Link href="/#latest">Latest news</Link>
      <Link href="/updates/">Record updates</Link>
      <Link className="nav-method" href="/methodology">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 6c-3-2-6-2.5-10-2v15c4-.5 7 0 10 2 3-2 6-2.5 10-2V4c-4-.5-7 0-10 2Zm0 0v15" />
        </svg>
        Our method
      </Link>
      <Link href="/check/" className="nav-check">Check a claim</Link>
    </>
  );
}

export default function Navigation() {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: Event) => {
      const panel = menu.current;
      if (panel?.open && event.target instanceof Node && !panel.contains(event.target)) {
        panel.open = false;
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  return (
    <nav aria-label="Main navigation">
      <div className="wide-nav"><Links /></div>
      <details ref={menu} className="mobile-nav">
        <summary>Menu<span aria-hidden="true" /></summary>
        <div onClickCapture={() => { if (menu.current) menu.current.open = false; }}>
          <Links />
        </div>
      </details>
    </nav>
  );
}
