# Backup diário do BANCO do sistema da Julia (Supabase, schema "app") para o OneDrive.
# Pedido do Bruno em 06/12/2026.
# - Cópia completa (pg_dump, formato compactado) em D:\Bruno\OneDrive\Julia Bolos\Backup
# - Confere se o arquivo abre e tem as tabelas (pg_restore --list) e lê tudo até o fim antes de dar o backup por feito
# - Guarda 30 dias: só apaga cópias antigas DEPOIS de um backup bem-sucedido, e nunca fica com menos de 7
# - Senha: lida do .env.local do projeto (DATABASE_URL, papel bolos_app); a conexão usa a porta 5432 (modo sessão),
#   que é a que o pg_dump precisa. --enable-row-security: as tabelas têm RLS (a regra sistema_total libera tudo para o
#   bolos_app, então a cópia sai completa). A senha nunca vai para o registro.
# - Sem internet na hora? Espera e tenta de novo por uns 50 minutos antes de dar erro.
# - Falhou? Registra em backup-log.txt e mostra um aviso na tela.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File backup-banco.ps1 [-Forcar]
# Para testes: -Destino <pasta> -Esperas 2,2 -SemAviso
param(
  [switch]$Forcar,
  [string]$Destino = 'D:\Bruno\OneDrive\Julia Bolos\Backup',
  [string]$Projeto = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path,
  [int[]]$Esperas = @(60, 120, 300, 600, 900, 1200),           # segundos entre as tentativas (total ~53 min)
  [switch]$SemAviso
)

$ErrorActionPreference = 'Stop'
$DiasGuardar = 30
$MinimoGuardar = 7
$Prefixo = 'banco-julia-bolos'
$Schema  = 'app'
$Log = Join-Path $Destino 'backup-log.txt'

function Write-Registro([string]$texto) {
  $linha = "{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $texto
  Add-Content -Path $Log -Value $linha -Encoding UTF8
  Write-Output $linha
}
function Show-Aviso([string]$texto) {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $n = New-Object System.Windows.Forms.NotifyIcon
    $n.Icon = [System.Drawing.SystemIcons]::Warning
    $n.BalloonTipTitle = 'Backup do sistema da Julia FALHOU'
    $n.BalloonTipText = $texto
    $n.Visible = $true
    $n.ShowBalloonTip(30000)
    Start-Sleep -Seconds 30
    $n.Dispose()
  } catch { }
}
function Find-PgBin {
  $cands = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\pg_dump.exe' -ErrorAction SilentlyContinue | Sort-Object FullName -Descending
  if (-not $cands) { throw 'pg_dump não encontrado. Instale as ferramentas do PostgreSQL 17.' }
  return Split-Path $cands[0].FullName
}
# Lê DATABASE_URL do .env.local: postgresql://usuario:senha@servidor:porta/banco
function Get-Conexao {
  $arquivo = Join-Path $Projeto '.env.local'
  if (-not (Test-Path $arquivo)) { throw "Não achei $arquivo (é onde fica a senha do banco)." }
  $linha = Get-Content $arquivo -Encoding UTF8 | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
  if (-not $linha) { throw 'DATABASE_URL não está no .env.local.' }
  $url = ($linha -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
  if ($url -notmatch '^postgres(?:ql)?://([^:]+):([^@]+)@([^:/]+)(?::\d+)?/([^?]+)') { throw 'DATABASE_URL do .env.local em formato inesperado.' }
  return [pscustomobject]@{
    Usuario  = [Uri]::UnescapeDataString($Matches[1])
    Senha    = [Uri]::UnescapeDataString($Matches[2])
    Servidor = $Matches[3]
    Banco    = $Matches[4]
  }
}

if (-not (Test-Path $Destino)) { New-Item -ItemType Directory -Path $Destino -Force | Out-Null }
$hoje = Get-Date -Format 'yyyy-MM-dd'
if (-not $Forcar -and (Get-ChildItem $Destino -Filter "$Prefixo`_$hoje*.dump" -ErrorAction SilentlyContinue)) {
  Write-Output "Já existe backup de hoje ($hoje). Use -Forcar para fazer outro."
  exit 0
}

$temp = $null
try {
  $bin = Find-PgBin
  $c = Get-Conexao
  $nome = "{0}_{1}.dump" -f $Prefixo, (Get-Date -Format 'yyyy-MM-dd_HHmm')
  $temp = Join-Path $env:TEMP $nome
  $env:PGPASSWORD = $c.Senha
  $env:PGSSLMODE = 'require'
  $env:PGCONNECT_TIMEOUT = '30'

  $inicio = Get-Date
  # Tenta de novo quando o problema é de conexão (internet caiu, computador acabou de acordar).
  # Senha errada não adianta repetir (e muitas tentativas podem bloquear o acesso): falha na hora.
  $tentativa = 0
  while ($true) {
    $tentativa++
    $ErrorActionPreference = 'Continue'   # stderr de programa externo não pode derrubar o script; vale o código de saída
    $saida = & (Join-Path $bin 'pg_dump.exe') -h $c.Servidor -p 5432 -U $c.Usuario -d $c.Banco -n $Schema --enable-row-security -Fc -Z 6 -f $temp 2>&1 | ForEach-Object { "$_" }
    $codigo = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($codigo -eq 0) { break }
    $erro = "pg_dump terminou com erro ($codigo) na tentativa ${tentativa}: $($saida -join ' | ')"
    if ($erro -match 'password authentication failed|permission denied|query failed' -or $tentativa -gt $Esperas.Count) { throw $erro }
    $espera = $Esperas[$tentativa - 1]
    Write-Registro "AVISO   $erro (nova tentativa em $([math]::Round($espera / 60, 1)) min)"
    if (Test-Path $temp) { Remove-Item $temp -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds $espera
  }

  # Integridade: o arquivo tem que abrir e ter os dados das tabelas do sistema
  $ErrorActionPreference = 'Continue'
  $lista = & (Join-Path $bin 'pg_restore.exe') --list $temp 2>&1 | ForEach-Object { "$_" }
  $codigo = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($codigo -ne 0) { throw "Arquivo de backup não abre: $($lista -join ' | ')" }
  $tabelas = @($lista | Select-String -Pattern "TABLE DATA $Schema ").Count
  $tamanho = (Get-Item $temp).Length
  # o schema app tinha 23 tabelas em 06/12/2026 (migrações só acrescentam); menos que isso = cópia incompleta
  if ($tabelas -lt 23 -or $tamanho -lt 50KB) { throw "Backup suspeito: só $tabelas tabelas do sistema e $([math]::Round($tamanho/1KB)) KB." }

  # Leitura completa: percorre todos os dados do arquivo (pega cópia corrompida no meio, não só no índice)
  $ErrorActionPreference = 'Continue'
  $leitura = & (Join-Path $bin 'pg_restore.exe') -f NUL $temp 2>&1 | ForEach-Object { "$_" }
  $codigo = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($codigo -ne 0) { throw "Arquivo de backup com defeito na leitura completa: $($leitura -join ' | ')" }

  Move-Item $temp (Join-Path $Destino $nome)
  $temp = $null
  $segundos = [math]::Round(((Get-Date) - $inicio).TotalSeconds)
  Write-Registro ("BANCO OK {0}  {1:N2} MB  {2} tabelas  {3}s" -f $nome, ($tamanho / 1MB), $tabelas, $segundos)

  # Limpeza: mais de 30 dias, mantendo sempre as 7 mais recentes. Só mexe nos arquivos desta rotina.
  $todos = @(Get-ChildItem $Destino -Filter "$Prefixo`_*.dump" | Sort-Object LastWriteTime -Descending)
  $limite = (Get-Date).AddDays(-$DiasGuardar)
  foreach ($a in @($todos | Select-Object -Skip $MinimoGuardar | Where-Object { $_.LastWriteTime -lt $limite })) {
    Remove-Item $a.FullName
    Write-Registro "BANCO   APAGADO $($a.Name) (mais de $DiasGuardar dias)"
  }
}
catch {
  $msg = $_.Exception.Message
  if ($env:PGPASSWORD) { $msg = $msg.Replace($env:PGPASSWORD, '***') }
  Write-Registro "ERRO    (banco) $msg"
  if (-not $SemAviso) { Show-Aviso "$msg`nSe repetir amanhã, abra o Claude na pasta 'Julia Ronsoni Bolos' e peça: o backup do banco falhou, verifique." }
  exit 1
}
finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  if ($temp -and (Test-Path $temp)) { Remove-Item $temp -ErrorAction SilentlyContinue }
}
