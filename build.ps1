# Builds dist\QPlayTV.wgt from app\ (a .wgt is a zip whose entry names use forward slashes).
# The package is NOT signed: a TV refuses it as is. Sign it with a Samsung certificate, see docs/samsung.md.
$ErrorActionPreference = 'Stop'

# Revision shown after the version number (app\js\build.js)
node (Join-Path $PSScriptRoot 'tools/stamp.js')
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$app = Join-Path $PSScriptRoot 'app'
$dist = Join-Path $PSScriptRoot 'dist'
$wgt = Join-Path $dist 'QPlayTV.wgt'

New-Item -ItemType Directory -Force $dist | Out-Null
if (Test-Path $wgt) { Remove-Item $wgt }

$zip = [System.IO.Compression.ZipFile]::Open($wgt, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    Get-ChildItem $app -Recurse -File | ForEach-Object {
        $name = $_.FullName.Substring($app.Length + 1).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $name) | Out-Null
        "  $name"
    }
}
finally {
    $zip.Dispose()
}

"Built $wgt ($((Get-Item $wgt).Length) bytes, unsigned)"
