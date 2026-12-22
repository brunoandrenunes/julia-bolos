import { Suspense } from "react";
import { LaunchMenu, PeriodSelect } from "@/components/client-ui";
import type { PeriodOption, SearchParams } from "@/lib/types";
import { buildPeriodHref, currentYearMonth } from "@/lib/utils";

export function paramText(params: SearchParams, key: string) {
  const value = params[key];
  return Array.isArray(value) ? String(value[0] || "") : String(value || "");
}

export function periodKey(period: { year: number; month: number }) {
  return `${period.year}-${String(period.month).padStart(2, "0")}`;
}

// Link para uma aba da mesma tela, mantendo o mês.
export function tabHref(
  pathname: string,
  period: { year: number; month: number },
  aba: string,
  extra?: Record<string, string | number | undefined>,
) {
  return buildPeriodHref(pathname, period.year, period.month, { aba, ...extra });
}

// Botão Lançar. No celular ele aparece na barra de baixo; phoneOnly é para telas sem mês (Custos).
export function Lancar({ target, phoneOnly }: { target: { year: number; month: number }; phoneOnly?: boolean }) {
  const novo = (tipo: string) => `${tabHref("/financeiro", target, "lancamentos", { novo: tipo })}#lancar`;
  return (
    <LaunchMenu
      phoneOnly={phoneOnly}
      links={[
        { label: "Receita", hint: "venda recebida", href: novo("Receita") },
        { label: "Compra", hint: "nota ou cupom do mercado", href: `${tabHref("/compras", target, "registrar")}#lancar` },
        { label: "Insumo", hint: "uso imediato, sem nota", href: novo("Insumos") },
        { label: "Despesa", hint: "gás, entrega, mão de obra", href: novo("Despesa") },
        { label: "Retirada", hint: "uso pessoal", href: novo("Retirada") },
        { label: "Contagem de estoque", hint: "o que sobrou", href: `${tabHref("/estoque", target, "contar")}#lancar` },
      ]}
    />
  );
}

// Mês e botão Lançar, iguais em todas as telas. Mês fechado não aceita lançamento: vai para o atual.
export function PeriodPicker({ options, selected }: { options: PeriodOption[]; selected: PeriodOption }) {
  return (
    <Suspense fallback={null}>
      <PeriodSelect options={options} selectedKey={periodKey(selected)} />
      <Lancar target={selected.isClosed ? currentYearMonth() : selected} />
    </Suspense>
  );
}
