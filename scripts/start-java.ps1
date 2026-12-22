param(
    [int]$Port = 8082
)

$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$SourceFile = Join-Path $ProjectRoot 'backend\java\CalculatorServer.java'
$BuildDirectory = Join-Path $ProjectRoot 'backend\build'

if (-not (Get-Command javac -ErrorAction SilentlyContinue)) {
    throw 'A JDK is required. Install JDK 8 or newer and add javac to PATH.'
}
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    throw 'Java runtime was not found. Ensure java is available on PATH.'
}

New-Item -ItemType Directory -Force -Path $BuildDirectory | Out-Null

Write-Host "Compiling Orbit Java engine..."
& javac -source 8 -target 8 -d $BuildDirectory $SourceFile
if ($LASTEXITCODE -ne 0) {
    throw 'Java compilation failed.'
}

Write-Host "Starting Orbit API on http://127.0.0.1:$Port"
& java -cp $BuildDirectory CalculatorServer $Port
