# Backup diário da PASTA do sistema da Julia (D:\Dev\Julia Ronsoni Bolos) para o OneDrive.
# Pedido do Bruno em 06/12/2026: não perder a pasta se o computador quebrar e poder continuar em outro computador.
# - Um .zip com tudo que é preciso para continuar: código, histórico do git (.git), data\ (bancos antigos do sistema
#   local), .env.local (senha do banco e chaves; o OneDrive é só do Bruno) e a memória do Claude deste projeto.
# - Fica de fora só o que se baixa/gera de novo: node_modules e .next (npm install / npm run build refazem).
# - Só cria cópia nova se algo mudou desde a última (senão registra "sem mudanças" e não ocupa espaço).
# - Conferência: o zip é extraído numa pasta temporária; precisa ter todos os arquivos, os mesmos bytes, os arquivos
#   principais e o histórico do git íntegro (git fsck). Só então vai para o OneDrive.
# - Guarda 30 dias (sempre pelo menos as 7 cópias mais recentes). Só apaga os zips desta rotina.
# - Falhou? Linha ERRO no backup-log.txt (o mesmo do backup do banco) e aviso na tela.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File backup-pasta.ps1 [-Forcar]
# Para testes: -Destino <pasta> -SemAviso
param(
  [switch]$Forcar,
  [string]$Destino = 'D:\Bruno\OneDrive\Julia Bolos\Backup\Pasta do sistema',
  [string]$Origem = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path,
  [switch]$SemAviso
)

$ErrorActionPreference = 'Stop'
$DiasGuardar = 30
$MinimoGuardar = 7
$Prefixo = 'pasta-julia-bolos'
$NomePasta = 'Julia Ronsoni Bolos'
$Log = Join-Path (Split-Path $Destino) 'backup-log.txt'
$Assinatura = Join-Path $Destino 'ultima-conferencia.txt'
$PastasFora = @('node_modules', '.next')                         # em qualquer lugar
$ArquivosFora = @('tsconfig.tsbuildinfo')
$ClaudeMemoria = Join-Path $env:USERPROFILE '.claude\projects\D--Dev-Julia-Ronsoni-Bolos\memory'
$ClaudeSkills = Join-Path $env:USERPROFILE '.claude\skills'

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
    $n.BalloonTipTitle = 'Backup da pasta do sistema da Julia FALHOU'
    $n.BalloonTipText = $texto
    $n.Visible = $true
    $n.ShowBalloonTip(30000)
    Start-Sleep -Seconds 30
    $n.Dispose()
  } catch { }
}
function Find-Git {
  $c = Get-Command git.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($p in 'C:\Program Files\Git\cmd\git.exe', "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe") { if (Test-Path $p) { return $p } }
  throw 'git não encontrado.'
}
# Lista os arquivos de uma pasta, sem entrar nas pastas que ficam de fora (node_modules tem milhares de arquivos).
function Get-Arquivos([string]$raiz, [string]$prefixoZip, [bool]$ehProjeto) {
  $saida = New-Object System.Collections.Generic.List[object]
  $pilha = New-Object System.Collections.Generic.Stack[string]
  $pilha.Push($raiz)
  while ($pilha.Count -gt 0) {
    $dir = $pilha.Pop()
    foreach ($item in (Get-ChildItem -LiteralPath $dir -Force)) {
      if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
      if ($item.PSIsContainer) {
        if ($ehProjeto -and $PastasFora -contains $item.Name) { continue }
        $pilha.Push($item.FullName)
      } else {
        if ($ehProjeto -and $ArquivosFora -contains $item.Name) { continue }
        $rel = $item.FullName.Substring($raiz.Length).TrimStart('\')
        $saida.Add([pscustomobject]@{ Caminho = $item.FullName; NoZip = ($prefixoZip + $rel).Replace('\', '/');
                                      Tamanho = $item.Length; Data = $item.LastWriteTimeUtc.Ticks })
      }
    }
  }
  return $saida
}

if (-not (Test-Path $Destino)) { New-Item -ItemType Directory -Path $Destino -Force | Out-Null }

$temp = $null; $tempExtraido = $null
try {
  $git = Find-Git
  Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

  $arquivos = New-Object System.Collections.Generic.List[object]
  $arquivos.AddRange((Get-Arquivos $Origem "$NomePasta/" $true))
  if (Test-Path $ClaudeMemoria) { $arquivos.AddRange((Get-Arquivos $ClaudeMemoria '_claude/memoria-do-projeto/' $false)) }
  if (Test-Path $ClaudeSkills)  { $arquivos.AddRange((Get-Arquivos $ClaudeSkills  '_claude/skills/' $false)) }

  # Assinatura: caminho + tamanho + data de cada arquivo. Igual à da última cópia = nada mudou.
  $texto = ($arquivos | Sort-Object NoZip | ForEach-Object { "$($_.NoZip)|$($_.Tamanho)|$($_.Data)" }) -join "`n"
  $sha = [Security.Cryptography.SHA256]::Create()
  $hash = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($texto))).Replace('-', '')
  $ultimoZip = Get-ChildItem $Destino -Filter "$Prefixo`_*.zip" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  $hashAnterior = if (Test-Path $Assinatura) { (Get-Content $Assinatura -TotalCount 1) } else { '' }
  if (-not $Forcar -and $ultimoZip -and $hashAnterior -eq $hash) {
    Set-Content -Path $Assinatura -Value @($hash, "Conferido em $(Get-Date -Format 'dd/MM/yyyy HH:mm'): sem mudanças desde $($ultimoZip.Name)") -Encoding UTF8
    Write-Registro "PASTA   sem mudanças desde $($ultimoZip.Name) ($($arquivos.Count) arquivos)"
    exit 0
  }

  $inicio = Get-Date
  $nome = "{0}_{1}.zip" -f $Prefixo, (Get-Date -Format 'yyyy-MM-dd_HHmm')
  $temp = Join-Path $env:TEMP $nome

  # Arquivos extras para quem for restaurar: instruções e situação do git
  $extras = @{}
  $extras['_restaurar/COMO-RESTAURAR.txt'] = @"
Cópia da pasta do sistema da Julia Ronsoni Bolos, feita em $(Get-Date -Format 'dd/MM/yyyy HH:mm') no computador $env:COMPUTERNAME.

O SITE E O BANCO NÃO DEPENDEM DESTE COMPUTADOR
O site (https://julia-bolos.vercel.app) fica na Vercel e o banco no Supabase. Eles continuam funcionando mesmo que
este computador quebre. Esta cópia serve para continuar mexendo no sistema (melhorias, correções) em outro computador.
As cópias diárias do banco ficam na pasta acima desta (banco-julia-bolos_*.dump).

COMO CONTINUAR EM OUTRO COMPUTADOR (ou se a pasta D:\Dev\Julia Ronsoni Bolos sumir)
1. Extraia este zip numa pasta qualquer.
2. Copie a pasta "$NomePasta" para D:\Dev\ (fica D:\Dev\$NomePasta). O histórico do git e o .env.local vêm junto.
3. Copie o conteúdo de "_claude\memoria-do-projeto" para
   %USERPROFILE%\.claude\projects\D--Dev-Julia-Ronsoni-Bolos\memory
   e o de "_claude\skills" para %USERPROFILE%\.claude\skills
4. Instale o Node.js, o Git, as ferramentas do PostgreSQL 17 e o Claude, abra o Claude na pasta e peça:
   "Restaurei a pasta do sistema a partir do backup. Prepare este computador para continuar o trabalho."
   O Claude roda o npm install, confere o acesso ao GitHub e recria as tarefas do Windows do backup
   (scripts\backup\agendar-backup.ps1).
"@
  $ErrorActionPreference = 'Continue'
  $extras['_restaurar/git-situacao.txt'] = ((& $git -C $Origem log -1 --format='Último commit: %h %ad %s' --date=format:'%d/%m/%Y %H:%M' 2>&1) +
    "`n" + ((& $git -C $Origem status --short 2>&1) -join "`n")) -join ''
  $ErrorActionPreference = 'Stop'

  # Monta o zip
  $pulados = @()
  $zip = [IO.Compression.ZipFile]::Open($temp, 'Create')
  try {
    foreach ($a in $arquivos) {
      try {
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $a.Caminho, $a.NoZip, 'Optimal') | Out-Null
      } catch { $pulados += $a.NoZip }
    }
    foreach ($k in $extras.Keys) {
      $e = $zip.CreateEntry($k)
      $w = New-Object IO.StreamWriter($e.Open(), (New-Object Text.UTF8Encoding($true)))
      $w.Write($extras[$k]); $w.Dispose()
    }
  } finally { $zip.Dispose() }
  # Arquivo em uso por outro programa: tolera poucos (avisa no log), mas nunca os do código e do git
  $graves = @($pulados | Where-Object { $_ -match "^$NomePasta/(\.git|app|lib|components|supabase|scripts|data)/" -or $_ -match "^$NomePasta/[^/]+$" })
  if ($graves -or $pulados.Count -gt 5) { throw "Não consegui ler $($pulados.Count) arquivo(s): $(($pulados | Select-Object -First 5) -join ', ')" }

  # Conferência: extrai tudo numa pasta temporária e compara
  $tempExtraido = Join-Path $env:TEMP ("conferir-" + [IO.Path]::GetFileNameWithoutExtension($nome))
  if (Test-Path $tempExtraido) { Remove-Item $tempExtraido -Recurse -Force }
  [IO.Compression.ZipFile]::ExtractToDirectory($temp, $tempExtraido)
  $esperados = @($arquivos | Where-Object { $pulados -notcontains $_.NoZip })
  $extraidos = @(Get-ChildItem $tempExtraido -Recurse -Force -File)
  $bytesEsperados = ($esperados | Measure-Object Tamanho -Sum).Sum
  $bytesExtraidos = ($extraidos | Where-Object { $_.FullName -notlike "$tempExtraido\_restaurar\*" } | Measure-Object Length -Sum).Sum
  if ($extraidos.Count -ne $esperados.Count + $extras.Count) { throw "Conferência: o zip tem $($extraidos.Count) arquivos, esperava $($esperados.Count + $extras.Count)." }
  if ($bytesExtraidos -ne $bytesEsperados) { throw "Conferência: tamanho extraído ($bytesExtraidos) diferente do original ($bytesEsperados)." }
  $proj = Join-Path $tempExtraido $NomePasta
  foreach ($f in 'package.json', 'CLAUDE.md', 'proxy.ts', '.env.local', 'lib\db.ts', '.git\HEAD', 'scripts\backup\backup-banco.ps1') {
    if (-not (Test-Path (Join-Path $proj $f))) { throw "Conferência: falta $f na cópia." }
  }
  $ErrorActionPreference = 'Continue'
  $fsck = & $git -C $proj fsck --no-progress 2>&1 | ForEach-Object { "$_" }
  $codigo = $LASTEXITCODE
  $commitCopia = (& $git -C $proj rev-parse HEAD 2>&1) -join ''
  $commitOrigem = (& $git -C $Origem rev-parse HEAD 2>&1) -join ''
  $ErrorActionPreference = 'Stop'
  if ($codigo -ne 0) { throw "Conferência: histórico do git com defeito na cópia: $($fsck -join ' | ')" }
  if ($commitCopia -ne $commitOrigem) { throw "Conferência: a cópia está no commit $commitCopia e a pasta no $commitOrigem." }

  Move-Item $temp (Join-Path $Destino $nome)
  $temp = $null
  $tamanho = (Get-Item (Join-Path $Destino $nome)).Length
  Set-Content -Path $Assinatura -Value @($hash, "Conferido em $(Get-Date -Format 'dd/MM/yyyy HH:mm'): cópia nova $nome") -Encoding UTF8
  $segundos = [math]::Round(((Get-Date) - $inicio).TotalSeconds)
  $obs = if ($pulados) { "  (em uso, ficaram de fora: $($pulados -join ', '))" } else { '' }
  Write-Registro ("PASTA OK {0}  {1:N1} MB  {2} arquivos  commit {3}  {4}s{5}" -f $nome, ($tamanho / 1MB), $esperados.Count, $commitOrigem.Substring(0, 7), $segundos, $obs)

  # Limpeza: mais de 30 dias, mantendo sempre as 7 mais recentes. Só mexe nos zips desta rotina.
  $todos = @(Get-ChildItem $Destino -Filter "$Prefixo`_*.zip" | Sort-Object LastWriteTime -Descending)
  $limite = (Get-Date).AddDays(-$DiasGuardar)
  foreach ($a in @($todos | Select-Object -Skip $MinimoGuardar | Where-Object { $_.LastWriteTime -lt $limite })) {
    Remove-Item $a.FullName
    Write-Registro "PASTA   APAGADO $($a.Name) (mais de $DiasGuardar dias)"
  }
}
catch {
  $msg = $_.Exception.Message
  Write-Registro "ERRO    (pasta do sistema) $msg"
  if (-not $SemAviso) { Show-Aviso "$msg`nSe repetir amanhã, abra o Claude na pasta 'Julia Ronsoni Bolos' e peça: o backup da pasta falhou, verifique." }
  exit 1
}
finally {
  if ($temp -and (Test-Path $temp)) { Remove-Item $temp -ErrorAction SilentlyContinue }
  if ($tempExtraido -and (Test-Path $tempExtraido)) { Remove-Item $tempExtraido -Recurse -Force -ErrorAction SilentlyContinue }
}
