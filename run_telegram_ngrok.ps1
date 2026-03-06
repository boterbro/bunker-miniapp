# Запуск мини-приложения в Telegram через отдельного бота для теста (не bunker_bot).
# Перед первым запуском:
# 1. Установи ngrok: GitHub https://github.com/ngrok/ngrok/releases (Windows) или: winget install ngrok.ngrok
# 2. Создай в @BotFather отдельного бота для теста мини-приложения.
# 3. Один и тот же BOT_TOKEN этого бота добавь в:
#    - bunker-miniapp\.env          (для бота-лаунчера)
#    - bunker-miniapp\backend\.env  (для проверки initData в API)
# Токен никому не отправляй и не коммить в репозиторий.

$ErrorActionPreference = "Stop"
$ScriptDir = $PSScriptRoot
$BackendDir = Join-Path $ScriptDir "backend"
$FrontendDir = Join-Path $ScriptDir "frontend"
$RootEnv = Join-Path $ScriptDir ".env"

function Ensure-EnvHasToken {
    param([string]$path, [string]$label)
    if (-not (Test-Path $path)) {
        Write-Host "File not found: $path" -ForegroundColor Red
        Write-Host "Create .env from .env.example and add: BOT_TOKEN=your_bot_token" -ForegroundColor Yellow
        exit 1
    }
    $content = Get-Content $path -Raw -Encoding UTF8
    $hasToken = $content -match 'BOT_TOKEN=.+'
    $emptyToken = $content -match 'BOT_TOKEN=\s*$'
    $placeholder = $content -match 'your_.*_token|your_bot_token'
    if (-not $hasToken -or $emptyToken -or $placeholder) {
        Write-Host "In $path set BOT_TOKEN (token from @BotFather)." -ForegroundColor Yellow
        Write-Host "Example: BOT_TOKEN=123456:ABC-..." -ForegroundColor Yellow
        exit 1
    }
}

function Update-EnvVar {
    param([string]$envPath, [string]$key, [string]$value)
    if (-not (Test-Path $envPath)) {
        Set-Content -Path $envPath -Value "$key=$value" -Encoding UTF8
        return
    }
    $lines = Get-Content $envPath -Encoding UTF8
    $found = $false
    $pattern = '^\s*' + [regex]::Escape($key) + '\s*='
    $newLines = $lines | ForEach-Object {
        if ($_ -match $pattern) {
            $found = $true
            "$key=$value"
        } else {
            $_
        }
    }
    if (-not $found) {
        $newLines += "$key=$value"
    }
    Set-Content -Path $envPath -Value $newLines -Encoding UTF8
}

# Токен бота для теста — в корне мини-приложения (лаунчер) и в backend (API)
Ensure-EnvHasToken $RootEnv "bunker-miniapp root"
Ensure-EnvHasToken (Join-Path $BackendDir ".env") "backend"

# Поиск ngrok (в PATH или в папке bunker-miniapp)
$ngrokExe = $null
$ngrokCmd = Get-Command ngrok -ErrorAction SilentlyContinue
if ($ngrokCmd) {
    $ngrokExe = $ngrokCmd.Source
} elseif (Test-Path (Join-Path $ScriptDir "ngrok.exe")) {
    $ngrokExe = Join-Path $ScriptDir "ngrok.exe"
}
if (-not $ngrokExe) {
    Write-Host "ngrok not found. Download from GitHub ngrok/releases or: winget install ngrok.ngrok" -ForegroundColor Red
    exit 1
}

Write-Host "Starting backend (port 8000)..." -ForegroundColor Cyan
Start-Process -FilePath "uvicorn" -ArgumentList "app.main:app", "--host", "0.0.0.0", "--port", "8000" -WorkingDirectory $BackendDir -WindowStyle Normal

Start-Sleep -Seconds 2

Write-Host "Starting ngrok (5173 and 8000)..." -ForegroundColor Cyan
# Config file name only - ngrok runs with WorkingDirectory = ScriptDir so it finds ngrok.yml
$ngrokConfig = "ngrok.yml"
$ngrokArgs = "start", "--all", "--config", $ngrokConfig
Start-Process -FilePath $ngrokExe -ArgumentList $ngrokArgs -WorkingDirectory $ScriptDir -WindowStyle Normal

Write-Host "Waiting for ngrok (5 sec)..." -ForegroundColor Cyan
Start-Sleep -Seconds 5

try {
    $tunnels = Invoke-RestMethod -Uri "http://127.0.0.1:4040/api/tunnels" -Method Get
} catch {
    Write-Host "Could not get ngrok URLs. Check that ngrok window is open." -ForegroundColor Red
    exit 1
}

$frontendUrl = $null
$apiUrl = $null
foreach ($t in $tunnels.tunnels) {
    $pub = $t.public_url
    if ($t.name -eq "frontend") { $frontendUrl = $pub }
    if ($t.name -eq "api")     { $apiUrl = $pub }
}

if (-not $frontendUrl -or -not $apiUrl) {
    Write-Host "Both ngrok tunnels not found. Check ngrok.yml and ngrok window." -ForegroundColor Red
    exit 1
}

Write-Host "Фронт: $frontendUrl" -ForegroundColor Green
Write-Host "API:   $apiUrl" -ForegroundColor Green

Update-EnvVar $RootEnv "MINIAPP_URL" $frontendUrl
Update-EnvVar (Join-Path $FrontendDir ".env") "VITE_API_URL" $apiUrl

Write-Host "Starting frontend (Vite, port 5173)..." -ForegroundColor Cyan
Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory $FrontendDir -WindowStyle Normal

Start-Sleep -Seconds 2

Write-Host "Starting test bot (launcher)..." -ForegroundColor Cyan
Start-Process -FilePath "python" -ArgumentList "telegram_launcher_bot.py" -WorkingDirectory $ScriptDir -WindowStyle Normal

Write-Host ""
Write-Host "Done. Open your test bot in Telegram and tap menu button or Open app after /start." -ForegroundColor Green
Write-Host "To stop: close each window (backend, ngrok, frontend, bot)." -ForegroundColor Gray
