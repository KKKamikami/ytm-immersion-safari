param(
    [ValidateSet("all", "mod", "author")]
    [string]$Edition = "all",
    [switch]$FrameworkDependent,
    [switch]$Zip
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$CsprojPath = Join-Path $ScriptDir "YTMImmersion.csproj"

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    throw ".NET 8 SDK is required to build from source. Download from https://dotnet.microsoft.com/download/dotnet/8.0"
}

$Editions = if ($Edition -eq "all") { @("mod", "author") } else { @($Edition) }
$SelfContained = if ($FrameworkDependent) { "false" } else { "true" }

foreach ($Ed in $Editions) {
    $ScriptFile = if ($Ed -eq "author") { "ytm-immersion-safari.user.js" } else { "ytm-immersion-mod.user.js" }
    $UserscriptPath = Join-Path $ProjectRoot "dist\$ScriptFile"
    if (-not (Test-Path $UserscriptPath)) {
        throw "dist\$ScriptFile not found. Run 'npm install && npm run sync-upstream && npm run build' first."
    }

    $Suffix = if ($Ed -eq "author") { "Author" } else { "Mod" }
    $ExeName = "YTMImmersion-$Suffix.exe"
    $OutDir = Join-Path $ScriptDir "dist\YTM-Immersion-$Suffix-Windows-x64"

    if (Test-Path $OutDir) {
        Remove-Item -Recurse -Force $OutDir
    }

    Write-Host "[build-app] Publishing Windows x64 ($Ed) app (SelfContained=$SelfContained)..."

    dotnet publish $CsprojPath `
        -c Release `
        -r win-x64 `
        --self-contained $SelfContained `
        -p:Edition=$Ed `
        -p:PublishSingleFile=true `
        -p:IncludeNativeLibrariesForSelfExtract=true `
        -p:DebugType=none `
        -p:DebugSymbols=false `
        -o $OutDir

    Write-Host "[build-app] Output ($Ed) -> $OutDir\$ExeName"

    if ($Zip) {
        $ZipPath = Join-Path $ScriptDir "dist\YTM-Immersion-$Suffix-Windows-x64.zip"
        if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }
        Compress-Archive -Path "$OutDir\*" -DestinationPath $ZipPath -Force
        Write-Host "[build-app] Packaged ZIP ($Ed) -> $ZipPath"
    }
}
