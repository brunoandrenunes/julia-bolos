"use client";

import { useEffect, useRef } from "react";

// No celular as abas rolam de lado: traz a aba aberta para a vista.
export function TabScroll({ active }: { active: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const nav = ref.current?.parentElement;
    const tab = nav?.querySelector<HTMLElement>("a.active");
    if (nav && tab) nav.scrollLeft += tab.getBoundingClientRect().left - nav.getBoundingClientRect().left - 16;
  }, [active]);
  return <span ref={ref} hidden />;
}
