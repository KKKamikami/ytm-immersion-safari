param(
    [switch]$FrameworkDependent,
    [switch]$Zip
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$UserscriptPath = Join-Path $ProjectRoot "dist\ytm-immersion-safari.user.js"
$CsprojPath = Join-Path $ScriptDir "YTMImmersion.csproj"
$OutDir = Join-Path $ScriptDir "dist\YTM-Immersion-Windows-x64"

if (-not (Test-Path $UserscriptPath)) {
    throw "dist\ytm-immersion-safari.user.js not found. Run 'npm install && npm run sync-upstream && npm run build' first."
}

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    throw ".NET 8 SDK is required to build from source. Download from https://dotnet.microsoft.com/download/dotnet/8.0"
}

if (Test-Path $OutDir) {
    Remove-Item -Recurse -Force $OutDir
}

$SelfContained = if ($FrameworkDependent) { "false" } else { "true" }
Write-Host "[build-app] Publishing Windows x64 app (SelfContained=$SelfContained)..."

dotnet publish $CsprojPath `
    -c Release `
    -r win-x64 `
    --self-contained $SelfContained `
    -p:PublishSingleFile=true `
    -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:DebugType=none `
    -p:DebugSymbols=false `
    -o $OutDir

Write-Host "[build-app] Output -> $OutDir\YTMImmersion.exe"

if ($Zip) {
    $ZipPath = Join-Path $ScriptDir "dist\YTM-Immersion-Windows-x64.zip"
    if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }
    Compress-Archive -Path "$OutDir\*" -DestinationPath $ZipPath -Force
    Write-Host "[build-app] Packaged ZIP -> $ZipPath"
}
