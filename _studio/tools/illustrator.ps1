$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/..").Path.Replace('\','/')
$app=New-Object -ComObject Illustrator.Application
$app.DoJavaScript("var ROOT='$root';" + (Get-Content "$root/art/network.jsx" -Raw))
Get-Item "$root/site/assets/network.png"
