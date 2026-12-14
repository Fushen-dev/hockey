param([ValidateSet('play','test','skate','logo','player','package')]$Task='play')
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot/.."
try {
  if($Task -eq 'player'){
    foreach($file in 'tools/verify_ik.py','art/player.py'){
      & 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 -P $file
      if($LASTEXITCODE){throw "Blender failed on $file"}
    }
    return
  }
  if($Task -eq 'skate'){
    & 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 -P art/skate.py
    if($LASTEXITCODE){throw 'Blender export failed'}
    return
  }
  if($Task -eq 'logo'){& ./tools/illustrator.ps1;return}
  $node=(Get-Command node -ErrorAction SilentlyContinue).Source
  if(!$node){
    $node=Join-Path (Get-AppxPackage 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | Select-Object -First 1).InstallLocation 'dependencies/node/bin/node.exe'
  }
  if($Task -eq 'play'){& $node tools/check.cjs site --serve;return}
  foreach($file in Get-ChildItem site -File -Recurse -Filter *.js){
    & $node --check $file.FullName
    if($LASTEXITCODE){throw "Invalid script $file"}
  }
  & $node tools/check.cjs site
  if($LASTEXITCODE){throw 'Browser smoke test failed'}
  if($Task -eq 'package'){
    & ./tools/bundle.ps1
  }
}finally{Pop-Location}
