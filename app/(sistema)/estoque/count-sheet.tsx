"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { registerCountAction } from "@/app/actions";
import type { CountRow } from "@/lib/analise";

function money(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function qty(value: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
}

function normalize(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Rascunho da contagem neste aparelho: no celular a tela pode recarregar no meio do caminho.
const DRAFT_KEY = "bolos-contagem";
const DRAFT_HOURS = 24;

function readDraft(date: string): Record<number, string> | null {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    const fresh = draft && draft.date === date && Date.now() - draft.at < DRAFT_HOURS * 3600_000;
    return fresh && Object.keys(draft.values).length ? draft.values : null;
  } catch {
    return null;
  }
}

function writeDraft(date: string, values: Record<number, string>) {
  try {
    const filled = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ""));
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ date, at: Date.now(), values: filled }));
  } catch {
    // Sem espaço ou navegação privada: a contagem segue só na tela.
  }
}

// Aparece depois de a contagem ser gravada: aí o rascunho não serve mais.
export function ClearCountDraft() {
  useEffect(() => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // nada a limpar
    }
  }, []);
  return null;
}

// No teclado, "próximo" leva ao campo seguinte da lista em vez de enviar a contagem.
function focusNext(input: HTMLInputElement) {
  const visible = Array.from(input.form?.querySelectorAll<HTMLInputElement>('input[name^="contado_"]') || []).filter(
    (field) => field.offsetParent !== null,
  );
  const next = visible[visible.indexOf(input) + 1];
  if (next) next.focus();
  else input.blur();
}

// Folha de contagem: digita o que sobrou; a baixa (consumo) é calculada na hora.
export function CountSheet({
  rows,
  date,
  year,
  month,
  disabled,
}: {
  rows: CountRow[];
  date: string;
  year: number;
  month: number;
  disabled: boolean;
}) {
  const [counted, setCounted] = useState<Record<number, string>>({});
  const [resumed, setResumed] = useState(false);
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("");
  const categories = useMemo(() => Array.from(new Set(rows.map((row) => row.categoryName))), [rows]);

  useEffect(() => {
    const draft = readDraft(date);
    if (!draft) return;
    setCounted((current) => ({ ...draft, ...current }));
    setResumed(true);
  }, [date]);

  function setCount(id: number, value: string) {
    const next = { ...counted, [id]: value };
    setCounted(next);
    writeDraft(date, next);
  }

  function clearCounts() {
    if (!window.confirm("Apagar as quantidades digitadas nesta contagem?")) return;
    setCounted({});
    writeDraft(date, {});
    setResumed(false);
  }

  const isHidden = (row: CountRow) =>
    Boolean((filter && !normalize(row.name).includes(normalize(filter))) || (category && row.categoryName !== category));

  const filled = rows.filter((row) => (counted[row.id] ?? "") !== "");
  const totals = filled.reduce(
    (acc, row) => {
      const value = Number(counted[row.id].replace(",", "."));
      const used = row.systemQty - value;
      if (used > 0) {
        acc.used += 1;
        acc.cost += used * row.averageCost;
      } else if (used < 0) acc.surplus += 1;
      return acc;
    },
    { used: 0, cost: 0, surplus: 0 },
  );

  return (
    <form
      action={registerCountAction}
      className="form contagem"
      onSubmit={(event) => {
        if (!window.confirm(`Lançar ${totals.used} baixa(s) com custo estimado de ${money(totals.cost)}?`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="aba" value="contar" />

      <div className="filters" style={{ margin: "-20px -20px 0", borderTop: 0 }}>
        <div className="field grow">
          <label htmlFor="c-filter">Filtrar lista</label>
          <input id="c-filter" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Ex.: chocolate" />
        </div>
        <div className="field">
          <label htmlFor="c-cat">Categoria</label>
          <select id="c-cat" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Todas</option>
            {categories.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>

      {resumed && filled.length ? (
        <div className="retomada" role="status">
          <span>Contagem retomada de onde parou, com {filled.length} {filled.length === 1 ? "item" : "itens"}.</span>
          <button className="btn btn-sm" type="button" onClick={clearCounts}>Começar de novo</button>
        </div>
      ) : null}

      <fieldset disabled={disabled}>
        <div className="table-wrap" style={{ margin: "0 -20px" }}>
          <table className="cartoes">
            <thead>
              <tr>
                <th>Item</th>
                <th className="num">No sistema</th>
                <th className="num" style={{ width: 140 }}>Contado (sobrou)</th>
                <th className="num">Baixa</th>
                <th className="num">Custo da baixa</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const raw = counted[row.id] ?? "";
                const value = Number(raw.replace(",", "."));
                const used = raw === "" ? null : row.systemQty - value;
                const newGroup = row.categoryName !== rows[index - 1]?.categoryName;
                const groupVisible = newGroup && rows.some((other) => other.categoryName === row.categoryName && !isHidden(other));
                return (
                  <Fragment key={row.id}>
                  {groupVisible ? (
                    <tr className="grupo so-celular">
                      <td colSpan={5}>{row.categoryName}</td>
                    </tr>
                  ) : null}
                  <tr className={raw === "" ? undefined : "contado"} style={isHidden(row) ? { display: "none" } : undefined}>
                    <td className="nome">
                      <strong>{row.name}</strong>
                      <span className="sub">{row.categoryName}</span>
                    </td>
                    <td className="num" data-r="No sistema">{qty(row.systemQty)}</td>
                    <td className="num forte">
                      <div className="field">
                        <input
                          name={`contado_${row.id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={raw}
                          onChange={(event) => setCount(row.id, event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key !== "Enter") return;
                            event.preventDefault();
                            focusNext(event.currentTarget);
                          }}
                          enterKeyHint="next"
                          aria-label={`Quantidade contada de ${row.name}`}
                          style={{ textAlign: "right" }}
                        />
                      </div>
                    </td>
                    <td className={used === null ? "num vazio" : "num"} data-r={used && used > 0 ? "Baixa" : undefined}>
                      {used === null ? (
                        <span className="muted">—</span>
                      ) : used > 0 ? (
                        `−${qty(used)}`
                      ) : used < 0 ? (
                        <span className="badge warning">sobra {qty(-used)}</span>
                      ) : (
                        <span className="muted">sem consumo</span>
                      )}
                    </td>
                    <td className={used && used > 0 ? "num" : "num vazio"}>{used && used > 0 ? money(used * row.averageCost) : ""}</td>
                  </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="lines-foot contagem-pe">
          <span className="muted">
            {filled.length} de {rows.length} <span className="so-computador">itens </span>contados
            {totals.surplus ? ` · ${totals.surplus} com sobra` : ""}
            {totals.surplus ? <span className="so-computador"> (falta lançar compra?)</span> : null}
            <span className="so-computador">. Itens em branco não são alterados.</span>
          </span>
          <div className="form-actions">
            <span className="total-box">{money(totals.cost)}</span>
            <button className="btn btn-primary" type="submit" disabled={!totals.used}>
              Lançar {totals.used || ""} baixa{totals.used === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
