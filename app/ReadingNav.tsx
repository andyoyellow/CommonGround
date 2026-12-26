"use client";

import { useEffect, useState } from "react";

const sections = [
  ["record", "Evidence"],
  ["perspectives", "Views"],
  ["divides", "Divides"],
  ["latest", "News"],
  ["revisions", "Log"],
  ["sources", "Sources"],
] as const;

export default function ReadingNav() {
  const [current, setCurrent] = useState("");

  useEffect(() => {
    const targets = sections.map(([id]) => document.getElementById(id));
    function update() {
      // Allow room for the sticky navigation and the anchor's scroll margin.
      const active = targets.findLast((section) => section && section.getBoundingClientRect().top <= 110);
      setCurrent(active?.id ?? "");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <nav className="reading-nav" aria-label="In this dossier">
      <div className="shell">
        {sections.map(([id, label]) => (
          <a key={id} href={`#${id}`} aria-current={current === id ? "location" : undefined}>{label}</a>
        ))}
      </div>
    </nav>
  );
}
