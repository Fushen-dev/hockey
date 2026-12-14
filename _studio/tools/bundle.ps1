# Build the release from an explicit list. Keep local saves and dependencies out.
param([string]$Name="CHEL27-Skater-$(Get-Date -Format yyyyMMdd-HHmmss)")
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot/.."
try{
  $zipName=Join-Path $PWD "reports/$Name.zip"
  $zip=[IO.Compression.ZipFile]::Open($zipName,'Create')
  function Add-ReleaseEntry([string]$File,[string]$Key){
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path -LiteralPath $File).Path,$Key.Replace('\','/'))|Out-Null
  }
  try{
    Add-ReleaseEntry 'site/index.html' 'index.html'
    Add-ReleaseEntry 'site/README.md' 'README.md'
    foreach($item in Get-ChildItem -LiteralPath site/docs,site/assets,site/css,site/js,site/merch,site/vendor -File -Recurse){
      Add-ReleaseEntry $item.FullName $item.FullName.Substring((Resolve-Path site).Path.Length+1)
    }
    foreach($n in 'server.js','package.json','package-lock.json','README.md','.gitignore'){Add-ReleaseEntry "site/server/$n" "server/$n"}
    foreach($n in 'crest.png','digits.png','number.png','player.py','Skater.blend','skate.py','skate.blend','skate.glb','network.ai','network.jsx'){
      Add-ReleaseEntry "art/$n" "_studio/art/$n"
    }
    foreach($n in 'workflow.ps1','illustrator.ps1','bundle.ps1','unpack-studio.ps1','check.cjs','player-test.cjs','bake-kit.cjs','verify_ik.py','showcase.cjs','encode.py'){
      Add-ReleaseEntry "tools/$n" "_studio/tools/$n"
    }
    Add-ReleaseEntry 'tools/unpack-studio.ps1' '_studio/unpack-studio.ps1'
    Add-ReleaseEntry 'reports/Skater-preview.mp4' '_studio/Skater-preview.mp4'
  }finally{$zip.Dispose()}
  Get-Item -LiteralPath $zipName
}finally{Pop-Location}

