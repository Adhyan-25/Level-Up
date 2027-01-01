$ErrorActionPreference = 'Stop'
$version = $PSVersionTable.PSVersion
Write-Output "$($PSVersionTable.PSEdition) $version $([Environment]::OSVersion)"
if ($PSVersionTable.PSEdition -ne 'Desktop' -or $version.Major -ne 5 -or $version.Minor -ne 1) {
  throw 'Requires Windows PowerShell 5.1'
}

# Decode the same plain code element copied by the UI. Pin before execution.
$repo = Split-Path -Parent $PSScriptRoot
$html = [IO.File]::ReadAllText((Join-Path $repo 'src/home/page.html'))
$blocks = [regex]::Matches($html, '<code id="coach-install-command"[^>]*>([^<]*)</code>')
if ($blocks.Count -ne 1) { throw 'Expected one Coach install command' }
$text = [Net.WebUtility]::HtmlDecode($blocks[0].Groups[1].Value.Replace("`r`n", "`n"))
$pins = @{
  '.agents' = '6da5fd87dc44e0660eb11185ad8a071ce5c082cae1bf26526f2dcb5cc562a373'
  '.claude' = '061477704b892a471e9efec12a7e2bdcbeda4b80273a28401309504a72845758'
}
$fixture = Join-Path $repo 'public/downloads/level-up-coach-current/SKILL.md'
$archivedFixture = Join-Path $repo 'public/downloads/level-up-coach/SKILL.md'
$expected = 'bfc28824f09f1d8be1dd3ef8672d5a2f3a90e35b4037e1a26cd17c5dbc9de389'
if ((Get-FileHash -LiteralPath $fixture -Algorithm SHA256).Hash -ne $expected) { throw 'Invalid fixture' }
if ((Get-FileHash -LiteralPath $archivedFixture -Algorithm SHA256).Hash -ne '7da3bbf2bb9e45cf97108ca656b0977b79fe7e40d6355d10695a191fd62a73e2') { throw 'Invalid archived fixture' }

# Substitute only the download. The installed Markdown is never executed.
function Invoke-WebRequest {
  param([string]$Uri, [switch]$UseBasicParsing, [string]$OutFile)
  if ($Uri -cne 'https://level-up-lab-red.vercel.app/downloads/level-up-coach-current/SKILL.md') { throw 'Unexpected URL' }
  if ($PWD.Path -ne [IO.Path]::GetDirectoryName($dest)) { throw 'Unexpected download directory' }
  $script:downloads += 1
  $script:tempFile = $OutFile
  Write-Output "Mock download to $OutFile"
  if ($caseName -eq 'unavailable') { throw 'Simulated transport error' }
  [IO.File]::Copy($fixture, $OutFile, $true)
  if ($caseName -eq 'corrupt') { [IO.File]::AppendAllText($OutFile, 'corrupt') }
}
if ((Get-Command Invoke-WebRequest).CommandType -ne 'Function') { throw 'Download mock unavailable' }
function Test-CoachInstaller([string]$baseFolder) {
$displayed = $text.Replace('.agents/', "$baseFolder/")
$bytes = [Text.Encoding]::UTF8.GetBytes($displayed)
$digest = (Get-FileHash -InputStream ([IO.MemoryStream]::new($bytes)) -Algorithm SHA256).Hash
if ($digest -ne $pins[$baseFolder]) { throw "Review the displayed $baseFolder command before updating its digest" }
$command = [scriptblock]::Create($displayed)
$origin = $PWD.Path
$root = Join-Path ([IO.Path]::GetTempPath()) ('Coach test ' + [guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($root)
try {
  foreach ($caseName in 'valid','corrupt','unavailable','existing','existing [brackets]','existing v3','project [x]','missing rule','binary','conflict') {
    $folder = Join-Path $root $caseName
    [void][IO.Directory]::CreateDirectory($folder)
    Set-Location -LiteralPath $folder
    $before = $PWD.Path
    $dest = Join-Path $folder "$baseFolder\skills\level-up-coach\SKILL.md"
    $isClaude = $baseFolder -eq '.claude'
    $ruleFile = if ($isClaude) { Join-Path $folder '.claude\rules\level-up-coach.md' } else { Join-Path $folder 'AGENTS.md' }
    $prior = if ($isClaude) { Join-Path $folder 'CLAUDE.md' } else { $ruleFile }
    if ($caseName -eq 'valid') { [IO.File]::WriteAllText($prior,'# Existing rules') }
    if ($caseName -eq 'missing rule') {
      [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dest))
      [IO.File]::Copy($fixture,$dest)
    }
    if ($caseName -in 'binary','conflict') {
      [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($ruleFile))
      if ($caseName -eq 'binary') { [IO.File]::WriteAllBytes($ruleFile,[Text.Encoding]::Unicode.GetBytes('# Project rules')) }
      else { [IO.File]::WriteAllText($ruleFile,'Level Up Coach (custom)') }
      $oldHash = (Get-FileHash -LiteralPath $ruleFile).Hash
    }
    if ($caseName -eq 'project [x]') {
      # A wildcard lookup would see the sibling's file and skip the empty project.
      $sibling = Join-Path $root "project x\$baseFolder\skills\level-up-coach\SKILL.md"
      [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($sibling))
      [IO.File]::WriteAllText($sibling, 'preserve me')
    }
    if ($caseName.StartsWith('existing')) {
      [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dest))
      if ($caseName -eq 'existing v3') {
        [IO.File]::Copy($archivedFixture, $dest)
      } else { [IO.File]::WriteAllText($dest, 'preserve me') }
      $preserveHash = (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash
    }
    $script:downloads = 0
    $script:tempFile = $null
    $failure = $null
    try { & $command } catch { $failure = $_.Exception.Message }
    if ($PWD.Path -ne $before) { throw "Location changed in $caseName" }
    if ($script:tempFile -and [IO.File]::Exists($script:tempFile)) { throw 'Temporary file leaked' }
    if ($caseName -in 'binary','conflict') {
      if (!$failure -or $script:downloads -or [IO.File]::Exists($dest) -or (Get-FileHash -LiteralPath $ruleFile).Hash -ne $oldHash) { throw "Rule preflight failed in $caseName" }
      Write-Output "PASS $baseFolder $caseName"
      continue
    }
    if ($caseName.StartsWith('existing')) {
      if ((Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash -ne $preserveHash) { throw "Overwritten sentinel in $caseName" }
      if ($failure -or $script:downloads) { throw "Expected no download in $caseName. $failure" }
    } else {
      $expectedDownloads = [int]($caseName -ne 'missing rule')
      if ($script:downloads -ne $expectedDownloads) { throw "Unexpected download count. $failure" }
      if ($caseName -eq 'unavailable') {
        if ($failure -cne 'Simulated transport error' -or [IO.File]::Exists($dest)) { throw 'Download failure guard failed' }
      } elseif ($caseName -eq 'corrupt') {
        if ($failure -cne 'Coach checksum mismatch.' -or [IO.File]::Exists($dest)) { throw "Mismatch guard failed. $failure" }
      } elseif ($failure -or (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash -ne $expected) { throw "Valid copy failed. $failure" }
    }
    if ($caseName -eq 'project [x]' -and [IO.File]::ReadAllText($sibling) -cne 'preserve me') {
      throw 'Sibling file changed'
    }
    if ($caseName -in 'valid','project [x]','missing rule') {
      $written = [IO.File]::ReadAllText($ruleFile)
      if (!$written.Contains("read $baseFolder/skills/level-up-coach/SKILL.md") -or !$written.Contains('Handle tiny edits directly')) { throw 'Wrong routing rule' }
      if ($caseName -eq 'valid') {
        if ($isClaude -and [IO.File]::ReadAllText($prior) -cne '# Existing rules') { throw 'Changed CLAUDE.md' }
        if (!$isClaude -and !$written.StartsWith("# Existing rules`r`n`r`nLevel Up Coach")) { throw 'Lost AGENTS.md content' }
      }
      & $command
      if ([IO.File]::ReadAllText($ruleFile) -cne $written -or $script:downloads -ne $expectedDownloads) { throw 'Repeat install changed setup' }
    } elseif ([IO.File]::Exists($ruleFile)) { throw 'Unexpected rule on skipped or failed install' }
    Write-Output "PASS $baseFolder $caseName"
  }
} finally {
  Set-Location -LiteralPath $origin
  $resolved = (Resolve-Path -LiteralPath $root).ProviderPath
  if ($resolved -ne [IO.Path]::GetFullPath($root) -or
      [IO.Path]::GetDirectoryName($resolved) -ne [IO.Path]::GetTempPath().TrimEnd('\') -or
      [IO.Path]::GetFileName($resolved) -notmatch '^Coach test [0-9a-f-]{36}$') {
    throw 'Unexpected fixture directory'
  }
  Remove-Item -LiteralPath $resolved -Recurse -Force
}
}
foreach ($baseFolder in $pins.Keys) { Test-CoachInstaller $baseFolder }
