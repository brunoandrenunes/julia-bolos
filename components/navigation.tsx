"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu } from "@/components/menu";
import { SignOutButton } from "@/components/session-guard";
import { ThemeSwitch } from "@/components/theme-switch";
import { Icon } from "@/components/ui";

const items = [
  { href: "/", label: "Painel", icon: "home" },
  { href: "/compras", label: "Compras", icon: "cart" },
  { href: "/estoque", label: "Estoque", icon: "box" },
  { href: "/reposicao", label: "Reposição", icon: "list" },
  { href: "/custos", label: "Custos", icon: "tag" },
  { href: "/financeiro", label: "Financeiro", icon: "wallet" },
  { href: "/relatorios", label: "Relatórios", icon: "chart" },
] as const;

const isActive = (href: string, pathname: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

// Ao trocar de tela, mantém o mês escolhido (se houver); sem mês, cada tela abre no mês atual.
function useNavigation() {
  const params = useSearchParams();
  const pathname = usePathname();
  const year = params.get("year");
  const month = params.get("month");
  return { pathname, query: year && month ? `?year=${year}&month=${month}` : "" };
}

// Barra de baixo no celular. O espaço do meio é do botão Lançar, que vem de cada tela (PeriodPicker).
const inBar = ["/", "/compras", "/estoque"];

export function PhoneBar() {
  const { pathname, query } = useNavigation();
  const link = (item: (typeof items)[number], size: number) => {
    const active = isActive(item.href, pathname);
    return (
      <Link key={item.href} href={`${item.href}${query}`} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
        <Icon name={item.icon} size={size} />
        <span>{item.label}</span>
      </Link>
    );
  };
  const main = items.filter((item) => inBar.includes(item.href));
  const others = items.filter((item) => !inBar.includes(item.href));
  return (
    <nav className="barra" aria-label="Menu principal">
      {main.slice(0, 2).map((item) => link(item, 22))}
      <span aria-hidden="true" />
      {link(main[2], 22)}
      <Menu
        className="mais"
        summaryClassName={others.some((item) => isActive(item.href, pathname)) ? "active" : ""}
        summary={
          <>
            <Icon name="menu" size={22} />
            <span>Mais</span>
          </>
        }
      >
        {others.map((item) => link(item, 20))}
        <div className="mais-pe">
          <ThemeSwitch />
          <SignOutButton />
        </div>
      </Menu>
    </nav>
  );
}

export function Navigation() {
  const { pathname, query } = useNavigation();

  return (
    <nav className="nav" aria-label="Menu principal">
      {items.map((item) => {
        const active = isActive(item.href, pathname);
        return (
          <Link key={item.href} href={`${item.href}${query}`} className={active ? "active" : ""}>
            <Icon name={item.icon} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
