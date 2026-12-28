$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$SourceFile = Join-Path $ProjectRoot "native\win-hook.cs"
$OutDir = Join-Path $ProjectRoot "native\bin"
$OutExe = Join-Path $OutDir "win-hook.exe"

if (-not (Test-Path $OutDir)) {
    New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}

$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
    $csc = "C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe"
}
if (-not (Test-Path $csc)) {
    throw "Could not find Windows built-in C# compiler (csc.exe)."
}

& $csc /nologo /optimize+ /target:exe /out:$OutExe /r:System.dll /r:System.Core.dll $SourceFile
if ($LASTEXITCODE -ne 0) {
    throw "Failed to compile win-hook.cs (exit code $LASTEXITCODE)"
}
Write-Host "Built native hook helper: $OutExe"
