# Audio → SRT helper
#   Deepgram:  .\transcribe.ps1 -Engine deepgram -Audio path\to\file.m4a -Language id
#   Local:     .\transcribe.ps1 -Engine local -Audio path\to\file.m4a
#   OT cloud:  .\transcribe.ps1 -Engine ot -Audio path\to\file.m4a

param(
    [Parameter(Mandatory = $true)]
    [string]$Audio,

    [ValidateSet("deepgram", "local", "ot")]
    [string]$Engine = "deepgram",

    [string]$OutDir = "",

    [string]$Model = "",

    [string]$Language = "",

    [switch]$Vad,
    [switch]$Txt,
    [switch]$Diarize
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$audioPath = Resolve-Path -LiteralPath $Audio

if (-not (Test-Path -LiteralPath $audioPath)) {
    throw "Audio not found: $Audio"
}

# Load .env if present (KEY=VALUE lines)
$envFile = Join-Path $here ".env"
if (Test-Path -LiteralPath $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*#' -or $_ -match '^\s*$') { return }
        $pair = $_.Split("=", 2)
        if ($pair.Count -eq 2) {
            [System.Environment]::SetEnvironmentVariable($pair[0].Trim(), $pair[1].Trim(), "Process")
        }
    }
}

if ($Engine -eq "ot") {
    if (-not (Get-Command ot -ErrorAction SilentlyContinue)) {
        throw "ot CLI not found. Install: npm install -g @opentranscription/cli && ot login"
    }
    $argsList = @("transcribe", "$audioPath")
    if ($Diarize) { $argsList += "--diarize" }
    if ($Language) { $argsList += @("--language", $Language) }
    if ($OutDir) { $argsList += @("--out", $OutDir) }
    Write-Host ">>> ot $($argsList -join ' ')"
    & ot @argsList
    exit $LASTEXITCODE
}

$venvPython = Join-Path $here ".venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $venvPython)) {
    throw "Local venv missing. Run .\setup_local.ps1 first."
}

if ($Engine -eq "deepgram") {
    if (-not $Model) { $Model = "nova-3" }
    $pyArgs = @((Join-Path $here "transcribe_deepgram.py"), "$audioPath", "--model", $Model)
    if ($OutDir) {
        $leaf = [IO.Path]::GetFileNameWithoutExtension($audioPath) + ".srt"
        $pyArgs += @("-o", (Join-Path $OutDir $leaf))
    }
    if ($Language) { $pyArgs += @("--language", $Language) }
    if ($Diarize) { $pyArgs += "--diarize" }
    if ($Txt) { $pyArgs += "--txt" }
    Write-Host ">>> deepgram: $venvPython $($pyArgs -join ' ')"
    & $venvPython @pyArgs
    exit $LASTEXITCODE
}

if (-not $Model) { $Model = "large-v3" }
$pyArgs = @((Join-Path $here "transcribe_local.py"), "$audioPath", "--model", $Model)
if ($OutDir) {
    $leaf = [IO.Path]::GetFileNameWithoutExtension($audioPath) + ".srt"
    $pyArgs += @("-o", (Join-Path $OutDir $leaf))
}
if ($Language) { $pyArgs += @("--language", $Language) }
if ($Vad) { $pyArgs += "--vad" }
if ($Txt) { $pyArgs += "--txt" }

Write-Host ">>> local: $venvPython $($pyArgs -join ' ')"
& $venvPython @pyArgs
exit $LASTEXITCODE
