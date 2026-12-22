import type { PeriodSummary } from "@/lib/types";

// O bolo do logotipo como gráfico do mês. Contas puras (sem banco nem tela):
// cada camada é uma parte da receita; a de cima, branca, é o que sobrou.
// Quando falta dinheiro, o bolo cheio vai até o que entrou e o resto fica listrado.

export type Camada = {
  key: "resultado" | "faltou" | "retiradas" | "despesas" | "insumos" | "cmv";
  label: string;
  value: number;
  share: number | null; // peso sobre a receita
  bottom: number; // % da altura do desenho
  height: number; // % da altura do desenho
  labelTop: number; // % da altura, já afastado dos vizinhos
};

const DISTANCIA_MINIMA = 9; // % da altura entre dois rótulos (evita um em cima do outro)

// Afasta os rótulos que ficariam colados, sem sair do desenho.
export function afastarRotulos(centros: number[], minimo = DISTANCIA_MINIMA) {
  const pos = [...centros];
  const borda = minimo / 2;
  for (let i = 0; i < pos.length; i += 1) {
    pos[i] = Math.max(pos[i], i === 0 ? borda : pos[i - 1] + minimo);
  }
  for (let i = pos.length - 1; i >= 0; i -= 1) {
    pos[i] = Math.min(pos[i], i === pos.length - 1 ? 100 - borda : pos[i + 1] - minimo);
  }
  return pos;
}

export function montarBolo(s: Pick<PeriodSummary, "revenue" | "cmv" | "inputs" | "expenses" | "withdrawals" | "result">) {
  // De baixo para cima.
  const saidas = [
    { key: "cmv" as const, label: "Estoque (CMV)", value: s.cmv },
    { key: "insumos" as const, label: "Insumos", value: s.inputs },
    { key: "despesas" as const, label: "Despesas", value: s.expenses },
    { key: "retiradas" as const, label: "Retiradas", value: s.withdrawals },
  ].filter((row) => Math.abs(row.value) >= 0.005);

  const gasto = saidas.reduce((sum, row) => sum + Math.max(row.value, 0), 0);
  const total = Math.max(s.revenue, gasto);
  const vazio = total < 0.005;
  if (vazio) return { vazio, faltou: false, linhaReceita: 100, camadas: [] as Camada[] };

  const faltou = s.result < -0.005;
  const share = (value: number) => (s.revenue > 0 ? value / s.revenue : null);
  let base = 0;
  const camadas = saidas.map((row) => {
    const height = (Math.max(row.value, 0) / total) * 100;
    const camada = { ...row, share: share(row.value), bottom: base, height };
    base += height;
    return camada;
  });
  const linhaReceita = (s.revenue / total) * 100;

  // Centro de cada rótulo: no meio da parte da camada que fica abaixo da linha da receita.
  const linhas = camadas.map((row) => {
    const topo = faltou ? Math.min(row.bottom + row.height, Math.max(linhaReceita, row.bottom)) : row.bottom + row.height;
    return { ...row, centro: 100 - (row.bottom + topo) / 2 };
  });
  const extra = faltou
    ? { key: "faltou" as const, label: "Faltou", value: -s.result, share: null, bottom: linhaReceita, height: 100 - linhaReceita, centro: (100 - linhaReceita) / 2 }
    : { key: "resultado" as const, label: "Resultado", value: s.result, share: share(s.result), bottom: base, height: Math.max(100 - base, 0), centro: (100 - base) / 2 };

  const deCima = [extra, ...linhas.reverse()];
  const tops = afastarRotulos(deCima.map((row) => row.centro));
  return {
    vazio,
    faltou,
    linhaReceita,
    camadas: deCima.map(({ centro: _centro, ...row }, index): Camada => ({ ...row, labelTop: tops[index] })),
  };
}
