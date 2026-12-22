"use client";

import { useEffect } from "react";
import { Icon } from "@/components/ui";
import { sairDoSistema, vigiarSessao } from "@/lib/sessao-navegador";

// Vigia o prazo da sessão (uma vez só, no menu lateral, mesmo quando ele está escondido no celular).
export function SessionGuard() {
  useEffect(() => vigiarSessao(), []);
  return <SignOutButton />;
}

export function SignOutButton() {
  return (
    <button className="btn btn-ghost" type="button" onClick={() => void sairDoSistema()}>
      <Icon name="logout" />
      Sair
    </button>
  );
}
