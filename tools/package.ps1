# Builds dist\revenue-estimate-for-steam-<version>.zip for the Chrome Web Store,
# with only the files the extension needs.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$version = (Get-Content "$root\manifest.json" -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force "$root\dist" | Out-Null
$zip = "$root\dist\revenue-estimate-for-steam-$version.zip"
# Windows' own tar writes forward-slash paths, which Compress-Archive doesn't.
& "$env:SystemRoot\System32\tar.exe" -a -c -f $zip -C $root manifest.json estimate.js content.js lists.js content.css icons LICENSE
if ($LASTEXITCODE) { throw "tar failed" }
$zip
