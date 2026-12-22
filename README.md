# Sistema Julia Ronsoni Bolos

Sistema web do negócio: estoque, compras por nota, financeiro, fechamento mensal, DRE e consolidado anual.

## Como acessar

- Endereço: ver `CLAUDE.md` (site publicado na Vercel).
- Login: e-mail + senha + código do app autenticador (Google Authenticator, Microsoft Authenticator ou similar).
- No primeiro acesso, o sistema mostra um QR code para cadastrar o app autenticador.
- O sistema sai sozinho após 2 horas sem uso ou 12 horas depois do login.

## Onde ficam os dados

- Banco: Supabase, projeto `julia-bolos` (São Paulo). Tabelas no schema `app`, que não é exposto pela API pública.
- O site conecta com um usuário de banco próprio (`bolos_app`), que só lê e grava dados.
- **Backup automático diário** (tarefas do Windows "Julia Bolos - …", scripts em `scripts/backup`), em `D:\Bruno\OneDrive\Julia Bolos\Backup`:
  - 22:00 — cópia do banco (`banco-julia-bolos_*.dump`, schema `app` inteiro, conferida antes de guardar).
  - 22:15 — cópia da pasta `D:\Dev\Julia Ronsoni Bolos` em `Pasta do sistema\pasta-julia-bolos_*.zip` (código, histórico do git, `data\`, `.env.local` e a memória do Claude; só quando algo mudou). Dentro do zip, `_restaurar\COMO-RESTAURAR.txt` explica como continuar em outro computador.
  - Guarda 30 dias (sempre ao menos as 7 últimas). Registro em `backup-log.txt`; falha ou backup parado há 3 dias mostra aviso na tela.
  - Recriar as tarefas (computador novo): `scripts/backup/agendar-backup.ps1`.
- Backup manual: em Relatórios, botão "Baixar backup completo" gera um Excel com todas as tabelas (bom antes de mudanças grandes).

## Estrutura

```text
app/(sistema)/   telas internas: Painel, Compras, Estoque, Reposição, Financeiro, Relatórios (abas via ?aba=)
lib/analise.ts   contagem física em lote, reposição (mínimo/alvo pelo histórico) e dados dos relatórios
components/ui.tsx, client-ui.tsx, charts.tsx  peças visuais (cartões, abas, busca de itens, gráficos)
app/login/       login com senha + autenticador
app/api/         exportação CSV e backup em Excel
lib/data.ts      cálculos (custo médio, CMV, saldos, DRE) e gravações
lib/db.ts        conexão com o banco
proxy.ts         bloqueia quem não estiver logado
supabase/migrations/  estrutura do banco
scripts/importar-sqlite.mjs  carga do banco do sistema antigo (usada na migração)
```

## Regras principais

- Entradas de estoque aumentam o estoque e afetam a conta usada no pagamento.
- Baixas de estoque (contagem física, 1 a 2 vezes por mês) calculam o CMV pelo custo médio.
- Receita, Insumos, Despesa e Retirada alimentam o resultado do período.
- Saldo disponível = Pix + Dinheiro + Aplicação − Cartão de Crédito.
- A conta Pix deve bater com o extrato do Nubank. O dinheiro aplicado fica na conta Aplicação: aplicar ou resgatar é uma transferência entre contas, não receita nem despesa.
- Compras lançadas pela aba Compras geram entradas de estoque e lançamentos financeiros vinculados; devem ser editadas pela própria compra.
- Meses fechados não aceitam inclusão, edição ou exclusão até serem reabertos.
- Janeiro a março de 2026 existem só como resumo mensal (histórico gerencial); abril em diante tem o detalhe.

## Desenvolvimento (para o Claude)

- `npm run dev` abre em `http://localhost:3100`. Configuração em `.env.local` (fora do GitHub).
- No modo de desenvolvimento o sistema usa a **cópia de teste** (schema `app_teste`, papel `bolos_teste`, variável `DATABASE_URL_TESTE`). Para atualizar a cópia com os dados reais: `call app_teste.recriar();` no SQL do Supabase.
- O site publicado conecta pelo pooler em modo transação (porta 6543) com o pacote `pg`.
- `TESTE_LOCAL_SEM_LOGIN=1` no `.env.local` dispensa o login só no modo de desenvolvimento local.
- Cada envio ao GitHub publica o site na Vercel.
