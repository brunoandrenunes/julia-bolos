# Conferência do backup do sistema da Julia: avisa na tela se a última cópia boa do banco tem mais de 3 dias, ou se a
# cópia da pasta do sistema (backup-pasta.ps1) não roda há mais de 3 dias, ou se as tarefas do Windows sumiram.
# Cobre o caso em que o backup nem chega a rodar (tarefa apagada, pasta sumiu, computador mudou), quando o aviso de
# falha nunca aparece. Roda ao entrar no Windows e todo dia ao meio-dia (agendar-backup.ps1).
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File verificar-backup.ps1 [-SemAviso] [-Dias 3]
param([switch]$SemAviso, [int]$Dias = 3)

$Destino = 'D:\Bruno\OneDrive\Julia Bolos\Backup'
$Prefixo = 'banco-julia-bolos'
$DestinoPasta = Join-Path $Destino 'Pasta do sistema'
$Tarefas = @('Julia Bolos - Backup do banco', 'Julia Bolos - Backup da pasta do sistema')
$Log = Join-Path $Destino 'backup-log.txt'

$problemas = @()
$ultima = $null
if (-not (Test-Path $Destino)) {
  $problemas += "A pasta de backup não existe: $Destino"
} else {
  $ultima = Get-ChildItem $Destino -Filter "$Prefixo`_*.dump" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $ultima) {
    $problemas += 'Não há nenhuma cópia do banco na pasta de backup.'
  } else {
    $idade = ((Get-Date) - $ultima.LastWriteTime).TotalDays
    if ($idade -gt $Dias) {
      $problemas += "A última cópia do banco é de $($ultima.LastWriteTime.ToString('dd/MM/yyyy HH:mm')) ($([math]::Floor($idade)) dias atrás)."
    }
  }
}
# Pasta do sistema: ultima-conferencia.txt é regravado a cada execução que deu certo (com ou sem cópia nova)
$conf = Join-Path $DestinoPasta 'ultima-conferencia.txt'
$zipPasta = Get-ChildItem $DestinoPasta -Filter 'pasta-julia-bolos_*.zip' -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $zipPasta -or -not (Test-Path $conf)) {
  $problemas += 'Não há nenhuma cópia da pasta do sistema (D:\Dev\Julia Ronsoni Bolos) no backup.'
} else {
  $idadeP = ((Get-Date) - (Get-Item $conf).LastWriteTime).TotalDays
  if ($idadeP -gt $Dias) {
    $problemas += "A cópia da pasta do sistema não é conferida desde $((Get-Item $conf).LastWriteTime.ToString('dd/MM/yyyy HH:mm')) ($([math]::Floor($idadeP)) dias atrás)."
  }
}
foreach ($nomeT in $Tarefas) {
  $t = Get-ScheduledTask -TaskName $nomeT -ErrorAction SilentlyContinue
  if (-not $t) { $problemas += "A tarefa do Windows '$nomeT' não existe mais." }
  elseif ($t.State -eq 'Disabled') { $problemas += "A tarefa do Windows '$nomeT' está desativada." }
}

if (-not $problemas) {
  Write-Output "Backup em dia. Última cópia do banco: $($ultima.Name). Última cópia da pasta: $($zipPasta.Name)"
  exit 0
}

$texto = "O BACKUP DO SISTEMA DA JULIA ESTÁ PARADO.`n`n" + ($problemas -join "`n") +
  "`n`nO que fazer: abra o Claude na pasta 'Julia Ronsoni Bolos' e escreva:`n" +
  "`"O backup parou. Verifique e conserte.`"`n`nO registro fica em $Log"
Write-Output $texto
if (Test-Path $Destino) {
  Add-Content -Path $Log -Value ("{0}  ALERTA  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), ($problemas -join ' ')) -Encoding UTF8
}
if (-not $SemAviso) {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show($texto, 'Julia Bolos - Backup PARADO', 'OK', 'Warning') | Out-Null
}
exit 1
