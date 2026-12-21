# Builds one zip per browser in dist\, with only the files the extension needs.
# All three share the same code. Firefox also gets the settings in
# tools\firefox.json, which Chrome would warn about.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$files = 'manifest.json', 'background.js', 'estimate.js', 'content.js', 'lists.js', 'content.css', 'icons', 'LICENSE'
$version = (Get-Content "$root\manifest.json" -Raw | ConvertFrom-Json).version

foreach ($browser in 'chrome', 'firefox', 'safari') {
    # Fresh folder each time; also handy for loading a build unpacked.
    $build = "$root\dist\$browser"
    if (Test-Path $build) { Remove-Item $build -Recurse -Force }
    New-Item -ItemType Directory -Force $build | Out-Null
    foreach ($file in $files) { Copy-Item "$root\$file" $build -Recurse }

    if ($browser -eq 'firefox') {
        $manifest = Get-Content "$build\manifest.json" -Raw | ConvertFrom-Json
        $extra = Get-Content "$PSScriptRoot\firefox.json" -Raw | ConvertFrom-Json
        foreach ($p in $extra.PSObject.Properties) { $manifest | Add-Member $p.Name $p.Value -Force }
        # WriteAllText writes UTF-8 without a byte order mark.
        [IO.File]::WriteAllText("$build\manifest.json", ($manifest | ConvertTo-Json -Depth 10))
    }

    $zip = "$root\dist\revenue-estimate-for-steam-$version-$browser.zip"
    # Windows' own tar writes forward-slash paths, which Compress-Archive doesn't.
    & "$env:SystemRoot\System32\tar.exe" -a -c -f $zip -C $build $files
    if ($LASTEXITCODE) { throw "tar failed" }
    $zip
}
