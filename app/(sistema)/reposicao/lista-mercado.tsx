"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "@/components/client-ui";
import { Icon } from "@/components/ui";

export type MarketItem = { id: number; name: string; qty: string; price: string | null; total: number; empty: boolean };
export type MarketGroup = { supplier: string; items: MarketItem[] };

// O que já foi para o carrinho fica marcado só neste aparelho e some depois de dois dias.
const KEY = "bolos-carrinho";
const HOURS = 48;

function readCart(): Record<number, number> {
  try {
    const cart = JSON.parse(localStorage.getItem(KEY) || "{}") as Record<number, number>;
    return Object.fromEntries(Object.entries(cart).filter(([, at]) => Date.now() - at < HOURS * 3600_000));
  } catch {
    return {};
  }
}

function money(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

// Lista para usar no mercado: um fornecedor por vez, linhas grandes de marcar com o dedo.
export function MarketList({ groups, text }: { groups: MarketGroup[]; text: string }) {
  const [cart, setCart] = useState<Record<number, number>>({});
  const [open, setOpen] = useState(0);
  useEffect(() => setCart(readCart()), []);

  const group = groups[open] || groups[0];
  const missing = group.items.filter((item) => !cart[item.id]);
  const cost = missing.reduce((sum, item) => sum + item.total, 0);
  const marked = groups.some((row) => row.items.some((item) => cart[item.id]));

  function save(next: Record<number, number>) {
    setCart(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Sem espaço ou navegação privada: a marcação vale só nesta tela.
    }
  }

  function toggle(id: number) {
    const next = { ...cart };
    if (next[id]) delete next[id];
    else next[id] = Date.now();
    save(next);
  }

  return (
    <section className="mercado so-celular" aria-label="Lista de compras">
      <header>
        <h2 aria-live="polite">
          {missing.length ? `${missing.length === 1 ? "Falta 1 item" : `Faltam ${missing.length} itens`}` : "Tudo no carrinho"}
        </h2>
        <p>{missing.length ? `cerca de ${money(cost)}` : group.supplier}</p>
        <div className="mercado-lugares">
          {groups.map((row, index) => (
            <button key={row.supplier} type="button" aria-pressed={row === group} onClick={() => setOpen(index)}>
              {row.supplier}
            </button>
          ))}
        </div>
      </header>
      <ul>
        {group.items.map((item) => (
          <li key={item.id}>
            <button type="button" aria-pressed={Boolean(cart[item.id])} onClick={() => toggle(item.id)}>
              <span className="marca">{cart[item.id] ? <Icon name="check" size={18} /> : null}</span>
              <span className="nome">
                <strong>{item.name}</strong>
                <small>
                  {item.empty ? <b>acabou</b> : null}
                  {item.empty ? " · " : ""}
                  {item.price ? `melhor preço ${item.price}` : "sem preço registrado"}
                </small>
              </span>
              <span className="qtd">{item.qty}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="form-actions">
        <CopyButton text={text} label="Copiar para o WhatsApp" />
        {marked ? <button className="btn btn-sm btn-ghost" type="button" onClick={() => save({})}>Desmarcar tudo</button> : null}
      </div>
    </section>
  );
}
