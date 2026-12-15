$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$templatePath = Join-Path $projectRoot '.env.example'
$envPath = Join-Path $projectRoot '.env'

if (Test-Path -LiteralPath $envPath) {
    throw 'O arquivo .env ja existe e foi preservado. Remova-o manualmente apenas para gerar novas credenciais.'
}

if (-not (Test-Path -LiteralPath $templatePath)) {
    throw 'Nao encontrei .env.example na raiz do projeto.'
}

function New-RandomHex([int]$ByteCount) {
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] $ByteCount
    try {
        $random.GetBytes($bytes)
        return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
    }
    finally {
        $random.Dispose()
    }
}

$content = [System.IO.File]::ReadAllText($templatePath)
$content = $content -replace '(?m)^POSTGRES_PASSWORD=.*$', "POSTGRES_PASSWORD=$(New-RandomHex 32)"
$content = $content -replace '(?m)^N8N_ENCRYPTION_KEY=.*$', "N8N_ENCRYPTION_KEY=$(New-RandomHex 32)"
$content = $content -replace '(?m)^N8N_RUNNERS_AUTH_TOKEN=.*$', "N8N_RUNNERS_AUTH_TOKEN=$(New-RandomHex 32)"

foreach ($name in @('POSTGRES_PASSWORD', 'N8N_ENCRYPTION_KEY', 'N8N_RUNNERS_AUTH_TOKEN')) {
    if ($content -notmatch "(?m)^$name=[0-9a-f]{64}$") {
        throw "Nao foi possivel gerar um segredo valido para $name. Confira .env.example."
    }
}

[System.IO.File]::WriteAllText($envPath, $content, (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'Arquivo .env criado com segredos aleatorios. Ele e local e esta excluido do Git.'
