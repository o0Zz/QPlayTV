# Builds dist\QPlayTV.wgt from app\ (a .wgt is a zip whose entry names use forward slashes).
# The package is NOT signed: a TV refuses it as is. Sign it with a Samsung certificate, see docs/samsung.md.
$ErrorActionPreference = 'Stop'

# Version (the last git tag) and revision shown in the interface (app\js\build.js)
$version = (node (Join-Path $PSScriptRoot 'tools/stamp.js') --version).Trim()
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
        if ($name -eq 'config.xml') {
            # The manifest of the package takes the version of the tag; the file in git keeps 0.0.0
            $text = [System.IO.File]::ReadAllText($_.FullName) -replace '(<widget[^>]*\sversion=")[^"]*(")', "`${1}$version`${2}"
            $writer = New-Object System.IO.StreamWriter($zip.CreateEntry($name).Open(), (New-Object System.Text.UTF8Encoding($false)))
            $writer.Write($text)
            $writer.Dispose()
        } else {
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $name) | Out-Null
        }
        "  $name"
    }
}
finally {
    $zip.Dispose()
}

"Built $wgt version $version ($((Get-Item $wgt).Length) bytes, unsigned)"
