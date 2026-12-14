# Run from the extracted _studio folder to make a separate editable workspace.
param([string]$Destination=(Join-Path $PSScriptRoot '../../CHEL27-work'))
$ErrorActionPreference='Stop'
if(Test-Path -LiteralPath $Destination){throw 'Choose a new destination. Existing folders are never overwritten.'}
$work=New-Item -ItemType Directory -Path $Destination
$site=New-Item -ItemType Directory -Path (Join-Path $work.FullName 'site')
$reports=New-Item -ItemType Directory -Path (Join-Path $work.FullName 'reports')
foreach($entry in 'index.html','README.md','assets','css','js','vendor','server','docs','merch'){
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot "../$entry") -Destination $site.FullName -Recurse
}
foreach($entry in 'tools','art'){Copy-Item -LiteralPath (Join-Path $PSScriptRoot $entry) -Destination $work.FullName -Recurse}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Skater-preview.mp4') -Destination $reports.FullName
Write-Output "Created $($work.FullName)"
