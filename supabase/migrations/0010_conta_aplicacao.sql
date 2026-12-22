-- Conta "Aplicação": separa o dinheiro aplicado do saldo da conta corrente (Pix).
-- Só acrescenta a conta; o valor entra por transferência entre contas, lançada no próprio sistema.
insert into app.payment_methods (name, kind) values ('Aplicação', 'asset') on conflict (name) do nothing;
