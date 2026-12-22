import type { montarBolo } from "@/lib/bolo";
import { percent } from "@/lib/utils";

const valor = (value: number) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

// O bolo do logotipo com as camadas do mês (contas em lib/bolo.ts).
export function BoloDoMes({ bolo, children }: { bolo: ReturnType<typeof montarBolo>; children?: React.ReactNode }) {
  return (
    <div className="bolo-wrap">
      <div className={bolo.faltou ? "bolo faltou" : "bolo"}>
        <div className="bolo-figura" aria-hidden="true">
          <div className="bolo-corpo">
            {bolo.camadas.map((row) => (
              <div key={row.key} className={`bolo-camada ${row.key}`} style={{ bottom: `${row.bottom}%`, height: `${row.height}%` }} />
            ))}
            <div className="bolo-contorno" style={{ height: `${bolo.linhaReceita}%` }} />
            {bolo.faltou ? null : (
              <div className="bolo-flor">
                <svg viewBox="0 0 130 114">
                  <path d="M30 40C32 28 44 20 58 20c14 0 26 7 30 18 4 9 2 21-3 28-4 9-14 16-28 16-13 0-24-5-29-15-5-8-3-20 2-27Z" />
                </svg>
                <span />
              </div>
            )}
          </div>
          <div className="bolo-prato" />
          <svg className="bolo-pe" viewBox="0 0 40 92">
            <ellipse cx="20" cy="19" rx="15" ry="20" />
            <ellipse cx="20" cy="42" rx="10" ry="5" />
            <path d="M16 45h8c1 16 6 29 13 41-8 6-26 6-34 0 7-12 12-25 13-41Z" />
          </svg>
        </div>
        {bolo.vazio ? (
          <div className="bolo-vazio">{children}</div>
        ) : (
          <ul className="bolo-rotulos" aria-label="Para onde foi a receita do mês">
            {bolo.camadas.map((row) => (
              <li key={row.key} className={row.key} style={{ top: `${row.labelTop}%` }}>
                <i aria-hidden="true" />
                <span className="bolo-peso">{row.share === null ? "" : percent(row.share)}</span>
                <span className="bolo-nome">{row.label}</span>
                <span className="bolo-valor">{valor(row.value)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {bolo.vazio ? null : children}
    </div>
  );
}
