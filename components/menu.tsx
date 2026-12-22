"use client";

import { useEffect, useRef } from "react";

// Menu que abre ao toque e fecha ao escolher, ao tocar fora ou com Esc.
// No celular vira uma folha acima da barra de baixo (ver "Barra do celular" em globals.css).
export function Menu({
  className,
  summaryClassName,
  summary,
  children,
}: {
  className: string;
  summaryClassName?: string;
  summary: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const menu = ref.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        menu.querySelector("summary")?.focus();
      } else if (event.target !== menu && menu.contains(event.target as Node)) {
        return; // toque dentro da lista; o fundo escurecido conta como fora
      }
      menu.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details className={className} ref={ref}>
      <summary className={summaryClassName}>{summary}</summary>
      <div
        className="menu-lista"
        onClick={(event) => {
          if ((event.target as Element).closest("a") && ref.current) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
