$ErrorActionPreference = 'Stop'
$jdk = 'C:\Program Files\JetBrains\IntelliJ IDEA 2026.2.0.1\jbr\bin'
if (-not (Test-Path (Join-Path $jdk 'javac.exe'))) {
  $jdk = 'C:\Program Files\Android\Android Studio\jbr\bin'
}
if (-not (Test-Path (Join-Path $jdk 'javac.exe'))) {
  throw 'A JDK is required. Install a JDK 8 or newer and update $jdk in this script.'
}
New-Item -ItemType Directory -Force out | Out-Null
& (Join-Path $jdk 'javac.exe') --release 8 -d out java\CalculatorServer.java
if ($LASTEXITCODE -ne 0) { throw 'Java compilation failed.' }
& (Join-Path $jdk 'java.exe') -cp out CalculatorServer
