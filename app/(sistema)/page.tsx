import Link from "next/link";
import { BoloDoMes } from "@/components/bolo-do-mes";
import { TrendChart } from "@/components/charts";
import { Icon } from "@/components/ui";
import { REPOSICAO_PADRAO, getReplenishment, shoppingList } from "@/lib/analise";
import { montarBolo } from "@/lib/bolo";
import { getInventoryUsages, getPeriodContext, getPurchaseOverview, getReportSnapshot } from "@/lib/data";
import { getStatementStatus } from "@/lib/extrato";
import type { SearchParams } from "@/lib/types";
import { buildPeriodHref, currency, currentYearMonth, formatDate, isoToday, quantity, shortMonthLabel } from "@/lib/utils";
import { PeriodPicker, tabHref } from "./_comum";

type PageProps = { searchParams?: Promise<SearchParams> };

const DIAS_ENTRE_CONTAGENS = 15; // a Julia conta 1 ou 2 vezes por mês
const DIAS_ENTRE_EXTRATOS = 10;

const diasDesde = (date: string) => Math.round((Date.parse(isoToday()) - Date.parse(date)) / 86_400_000);
const diaMes = (date: string) => formatDate(date).slice(0, 5);

export default async function PainelPage({ searchParams }: PageProps) {
  const params = (await searchParams) || {};
  const monthParams = { ...params, scope: "month" };
  const now = currentYearMonth();
  const nowParams = { year: String(now.year), month: String(now.month) };
  const [{ selected, options }, report, usages, purchases, stock, statement] = await Promise.all([
    getPeriodContext(params),
    getReportSnapshot(monthParams),
    getInventoryUsages(monthParams),
    getPurchaseOverview(monthParams),
    // O que há para resolver e o que está acabando são sempre de hoje, qualquer que seja o mês aberto.
    getReplenishment(nowParams, REPOSICAO_PADRAO),
    getStatementStatus(),
  ]);

  const s = report.selectedSummary;
  const bolo = montarBolo(s);
  const month = selected.label.split(" ")[0].toLowerCase();
  const isNow = selected.year === now.year && selected.month === now.month;
  const isSnapshot = report.summarySource === "snapshot";
  // Os meses da planilha antiga não têm saldo por conta.
  const temSaldos = !isSnapshot || report.balances.some((row) => Math.abs(row.final) >= 0.005);
  const semContagem = !isSnapshot && usages.length === 0;
  const saidas = s.cmv + s.inputs + s.expenses + s.withdrawals;
  const available = report.balances.reduce((sum, row) => (row.kind === "asset" ? sum + row.final : sum - row.final), 0);

  const older = options
    .filter((row) => row.year * 100 + row.month < selected.year * 100 + selected.month)
    .sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month))[0];
  const previous = now.month === 1 ? { year: now.year - 1, month: 12 } : { year: now.year, month: now.month - 1 };
  const openPrevious = options.find((row) => row.year === previous.year && row.month === previous.month && !row.isClosed);
  const { toBuy, cost } = shoppingList(stock.rows);

  const tasks: { title: string; detail: string; href: string }[] = [];
  if (!stock.lastCount || diasDesde(stock.lastCount) >= DIAS_ENTRE_CONTAGENS) {
    tasks.push({
      title: "Contar o estoque",
      detail: stock.lastCount ? `Última contagem em ${diaMes(stock.lastCount)}` : "Nenhuma contagem ainda",
      href: `${tabHref("/estoque", now, "contar")}#lancar`,
    });
  }
  if (toBuy.length) {
    tasks.push({
      title: toBuy.length === 1 ? "Comprar 1 item" : `Comprar ${toBuy.length} itens`,
      detail: `Cerca de ${currency(cost)}`,
      href: tabHref("/reposicao", now, "lista"),
    });
  }
  if (statement.pending) {
    tasks.push({
      title: "Conferir o extrato",
      detail: statement.pending === 1 ? "1 linha sem lançamento" : `${statement.pending} linhas sem lançamento`,
      href: tabHref("/financeiro", now, "extrato"),
    });
  } else if (!statement.lastDate || diasDesde(statement.lastDate) >= DIAS_ENTRE_EXTRATOS) {
    tasks.push({
      title: "Importar o extrato",
      detail: statement.lastDate ? `O último vai até ${diaMes(statement.lastDate)}` : "Nenhum extrato importado",
      href: tabHref("/financeiro", now, "extrato"),
    });
  }
  if (openPrevious) {
    tasks.push({
      title: `Fechar ${openPrevious.label.split(" ")[0].toLowerCase()}`,
      detail: "O mês ainda está aberto",
      href: tabHref("/financeiro", openPrevious, "fechamento"),
    });
  }

  return (
    <div className="painel">
      <header className="painel-topo">
        <div>
          <h1>
            <span>
              Resultado de {month}
              {selected.year !== now.year ? ` de ${selected.year}` : ""}
              {selected.isClosed ? " (mês fechado)" : ""}
            </span>
            <strong className={s.result < -0.005 ? "neg" : undefined}>{currency(s.result)}</strong>
          </h1>
          {bolo.vazio ? null : s.result < -0.005 ? (
            <p>Entraram {currency(s.revenue)} e saíram {currency(saidas)}.</p>
          ) : (
            <p>
              De {currency(s.revenue)} vendidos. Lucro de {currency(s.netProfit)} antes das retiradas.
            </p>
          )}
        </div>
        <div className="page-head-actions">
          <PeriodPicker options={options} selected={selected} />
        </div>
      </header>

      <div className="painel-linha">
        <section className="painel-principal" aria-label="Para onde foi a receita">
          <BoloDoMes bolo={bolo}>
            {bolo.vazio ? (
              <>
                <h2>Nada lançado em {month}</h2>
                <p>O bolo aparece aqui com o primeiro lançamento do mês.</p>
                {older ? (
                  <Link className="btn" href={buildPeriodHref("/", older.year, older.month)}>
                    Ver {older.label.split(" ")[0].toLowerCase()}
                  </Link>
                ) : null}
              </>
            ) : (
              <>
                {bolo.faltou ? (
                  <p>
                    O bolo cheio é o que entrou. A parte listrada é o que faltou para cobrir os gastos e as retiradas.
                  </p>
                ) : null}
                {semContagem ? (
                  <p>
                    Sem contagem de estoque em {month}: o CMV está zerado e o consumo passa para o mês da próxima contagem.
                  </p>
                ) : null}
                {isSnapshot ? <p>Mês trazido da planilha antiga, só com os totais.</p> : null}
              </>
            )}
          </BoloDoMes>
        </section>

        <div className="painel-lado">
          <section className="resolver">
            <h2>Para resolver</h2>
            {tasks.length ? (
              <ul>
                {tasks.map((task) => (
                  <li key={task.title}>
                    <Link href={task.href}>
                      <span>
                        <strong>{task.title}</strong>
                        <small>{task.detail}</small>
                      </span>
                      <Icon name="right" size={20} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Tudo em dia.</p>
            )}
          </section>

          {temSaldos ? (
            <section>
              <h2>{isNow ? "Saldos" : `Saldos no fim de ${month}`}</h2>
              <dl className="linhas">
                {report.balances.map((row) => (
                  <div key={row.paymentMethod}>
                    <dt>{row.kind === "liability" ? `${row.paymentMethod} a pagar` : row.paymentMethod}</dt>
                    <dd>{currency(row.kind === "liability" ? -row.final : row.final)}</dd>
                  </div>
                ))}
                <div className="total">
                  <dt>Disponível</dt>
                  <dd>{currency(available)}</dd>
                </div>
                <div>
                  <dt>Valor em estoque</dt>
                  <dd>{currency(s.stockValue)}</dd>
                </div>
                <div>
                  <dt>
                    Compras ({purchases.purchaseCount} {purchases.purchaseCount === 1 ? "nota" : "notas"})
                  </dt>
                  <dd>{currency(purchases.totalAmount)}</dd>
                </div>
              </dl>
            </section>
          ) : null}

          <section>
            <h2>Acabando no estoque</h2>
            {toBuy.length ? (
              <ul className="acabando">
                {toBuy.slice(0, 5).map((row) => {
                  const target = row.savedTarget ?? row.suggestedTarget;
                  const width = target > 0 ? Math.min(Math.max(row.currentQty / target, 0), 1) * 100 : 0;
                  return (
                    <li key={row.id}>
                      <span>{row.name}</span>
                      {row.currentQty <= 0 ? (
                        <b className="neg">acabou</b>
                      ) : (
                        <small>
                          {quantity(row.currentQty)} de {quantity(target)}
                        </small>
                      )}
                      <i aria-hidden="true">
                        <i style={{ width: `${width}%` }} />
                      </i>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="muted">Nada abaixo do mínimo.</p>
            )}
            {toBuy.length > 5 ? (
              <Link className="painel-mais" href={tabHref("/reposicao", now, "lista")}>
                Ver os {toBuy.length} itens
              </Link>
            ) : null}
          </section>
        </div>

        <section className="painel-principal">
          <div className="painel-titulo">
            <h2>{selected.year === now.year ? "O ano até aqui" : `O ano de ${selected.year}`}</h2>
            <Link href={buildPeriodHref("/relatorios", selected.year, selected.month, { scope: "year" })}>Ver DRE</Link>
          </div>
          <TrendChart
            points={report.monthlyRows.map((row) => ({
              label: shortMonthLabel(row.period.month),
              revenue: row.summary.revenue,
              result: row.summary.result,
            }))}
          />
        </section>
      </div>
    </div>
  );
}
