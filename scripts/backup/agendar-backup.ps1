# Cria (ou atualiza) as tarefas do Windows do backup do sistema da Julia: banco às 22:00, pasta às 22:15, e a
# conferência. Horários depois dos do sistema do escritório (21:00/21:30) para não rodarem juntos.
# Se o computador estiver desligado nesse horário, o backup roda assim que ele for ligado.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File agendar-backup.ps1
$config = { param($limite) New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit $limite -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 30) }
function New-Acao([string]$arquivo) {
  New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $PSScriptRoot $arquivo)`""
}

Register-ScheduledTask -TaskName 'Julia Bolos - Backup do banco' -Action (New-Acao 'backup-banco.ps1') `
  -Trigger (New-ScheduledTaskTrigger -Daily -At '22:00') -Settings (& $config (New-TimeSpan -Hours 1)) -Force `
  -Description 'Cópia diária do banco do sistema da Julia (Supabase) para o OneDrive (guarda 30 dias). Scripts em D:\Dev\Julia Ronsoni Bolos\scripts\backup' |
  Select-Object TaskName, State

Register-ScheduledTask -TaskName 'Julia Bolos - Backup da pasta do sistema' -Action (New-Acao 'backup-pasta.ps1') `
  -Trigger (New-ScheduledTaskTrigger -Daily -At '22:15') -Settings (& $config (New-TimeSpan -Minutes 30)) -Force `
  -Description 'Cópia diária da pasta D:\Dev\Julia Ronsoni Bolos para o OneDrive (só quando algo mudou; guarda 30 dias). Scripts em D:\Dev\Julia Ronsoni Bolos\scripts\backup' |
  Select-Object TaskName, State

# Conferência: 10 minutos depois de entrar no Windows (dá tempo do OneDrive abrir) e todo dia ao meio-dia.
$aoEntrar = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$aoEntrar.Delay = 'PT10M'
$meioDia = New-ScheduledTaskTrigger -Daily -At '12:05'
$configV = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 12)
Register-ScheduledTask -TaskName 'Julia Bolos - Conferir backup' -Action (New-Acao 'verificar-backup.ps1') `
  -Trigger @($aoEntrar, $meioDia) -Settings $configV -Force `
  -Description 'Avisa na tela se o backup do banco ou da pasta do sistema da Julia estiver parado há mais de 3 dias. Scripts em D:\Dev\Julia Ronsoni Bolos\scripts\backup' |
  Select-Object TaskName, State
