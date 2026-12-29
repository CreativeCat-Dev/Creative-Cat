"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Scroll-spy contents list. The section nearest the top reading line is
 * highlighted, a navy progress rail follows it, and the sticky sidebar scrolls
 * the active row into view when the rail is shorter than the list.
 */
export function CaseContents({
  sections,
}: {
  sections: readonly { id: string; label: string }[];
}) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const update = () => {
      const line = window.innerHeight * 0.32;
      let current = sections[0]?.id ?? "";
      for (const { id } of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [sections]);

  useEffect(() => {
    const row = listRef.current?.querySelector<HTMLElement>(
      "[aria-current='true']",
    );
    const box = row?.closest<HTMLElement>("[data-case-sticky]");
    if (!row || !box) return;
    const r = row.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.bottom > b.bottom - 8 || r.top < b.top + 8) {
      box.scrollTo({
        top: box.scrollTop + (r.top - b.top) - b.height / 2,
        behavior: "smooth",
      });
    }
  }, [active]);

  return (
    <ul ref={listRef} data-case-toc className="mt-3">
      {sections.map((section, index) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            data-active={active === section.id}
            aria-current={active === section.id ? "true" : undefined}
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
            {section.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
