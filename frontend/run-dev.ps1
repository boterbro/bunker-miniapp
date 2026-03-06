# Запуск фронта с автоматическим добавлением Node.js в PATH (если не установлен глобально)
$nodePath = "C:\Program Files\nodejs"
if (Test-Path "$nodePath\node.exe") {
    $env:Path = "$nodePath;$env:Path"
}
Set-Location $PSScriptRoot
npm run dev
