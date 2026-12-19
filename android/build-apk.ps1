$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$tools = Join-Path $root ".tools"
$jdkRoot = Join-Path $root ".jdk"
$sdk = Join-Path $root ".android-sdk"
New-Item -ItemType Directory -Force -Path $tools, $jdkRoot, $sdk | Out-Null

function Get-Zip($url, $dest) {
  if (Test-Path $dest) { return }
  Write-Host "Скачиваю $url"
  curl.exe -L --fail --retry 3 -o $dest $url
}

$jdkZip = Join-Path $tools "jdk.zip"
Get-Zip "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk" $jdkZip
$javaExe = Get-ChildItem $jdkRoot -Filter java.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $javaExe) {
  Expand-Archive $jdkZip -DestinationPath $jdkRoot -Force
  $javaExe = Get-ChildItem $jdkRoot -Filter java.exe -Recurse | Select-Object -First 1
}
$env:JAVA_HOME = Split-Path (Split-Path $javaExe.FullName -Parent) -Parent
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

$cmdZip = Join-Path $tools "cmdline-tools.zip"
Get-Zip "https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip" $cmdZip
$sdkManager = Join-Path $sdk "cmdline-tools\latest\bin\sdkmanager.bat"
if (-not (Test-Path $sdkManager)) {
  $extract = Join-Path $tools "cmdline-extract"
  if (Test-Path $extract) { Remove-Item $extract -Recurse -Force }
  Expand-Archive $cmdZip -DestinationPath $extract -Force
  $latest = Join-Path $sdk "cmdline-tools\latest"
  New-Item -ItemType Directory -Force -Path (Split-Path $latest) | Out-Null
  if (Test-Path $latest) { Remove-Item $latest -Recurse -Force }
  Move-Item (Join-Path $extract "cmdline-tools") $latest
}
$env:ANDROID_HOME = $sdk
New-Item -ItemType Directory -Force -Path (Join-Path $sdk "licenses") | Out-Null
Set-Content -Path (Join-Path $sdk "licenses\android-sdk-license") -Value "24333f8a63b6825ea9c5514f83c2829b004d1fee" -Encoding ascii
& $sdkManager --sdk_root=$sdk "platforms;android-35" "build-tools;35.0.0" "build-tools;34.0.0"

$gradleZip = Join-Path $tools "gradle.zip"
Get-Zip "https://services.gradle.org/distributions/gradle-8.11.1-bin.zip" $gradleZip
$gradleBat = Get-ChildItem $tools -Filter gradle.bat -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $gradleBat) {
  Expand-Archive $gradleZip -DestinationPath $tools -Force
  $gradleBat = Get-ChildItem $tools -Filter gradle.bat -Recurse | Select-Object -First 1
}

$sdkDir = ($sdk -replace "\\", "/")
Set-Content -Path (Join-Path $PSScriptRoot "local.properties") -Value "sdk.dir=$sdkDir" -Encoding ascii

Push-Location $PSScriptRoot
try {
  & $gradleBat.FullName assembleDebug --no-daemon
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
  Pop-Location
}

$apk = Join-Path $PSScriptRoot "app\build\outputs\apk\debug\app-debug.apk"
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force -Path $dist | Out-Null
Copy-Item $apk (Join-Path $dist "fovorit.apk") -Force
Write-Host "APK: $(Join-Path $dist 'fovorit.apk')"
