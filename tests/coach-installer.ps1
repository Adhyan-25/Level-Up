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
$bytes = [Text.Encoding]::UTF8.GetBytes($text)
$digest = (Get-FileHash -InputStream ([IO.MemoryStream]::new($bytes)) -Algorithm SHA256).Hash
if ($digest -ne '39dec510dfcc06acd54bb0d7a9e4b4d61da72014995b992aeb45ca76030e5f99') {
  throw 'Review the displayed command before updating its digest'
}
$command = [scriptblock]::Create($text)
$fixture = Join-Path $repo 'public/downloads/level-up-coach/SKILL.md'
$expected = '7da3bbf2bb9e45cf97108ca656b0977b79fe7e40d6355d10695a191fd62a73e2'
if ((Get-FileHash -LiteralPath $fixture -Algorithm SHA256).Hash -ne $expected) { throw 'Invalid fixture' }

# Substitute only the download. The installed Markdown is never executed.
function Invoke-WebRequest {
  param([string]$Uri, [switch]$UseBasicParsing, [string]$OutFile)
  if ($Uri -cne 'https://raw.githubusercontent.com/Adhyan-25/Level-Up/17a546a13f55f853c16c23c25250274b048bfd59/public/downloads/level-up-coach/SKILL.md') { throw 'Unexpected URL' }
  if ($PWD.Path -ne [IO.Path]::GetDirectoryName($dest)) { throw 'Unexpected download directory' }
  $script:downloads += 1
  $script:tempFile = $OutFile
  Write-Output "Mock download to $OutFile"
  if ($caseName -eq 'unavailable') { throw 'Simulated transport error' }
  [IO.File]::Copy($fixture, $OutFile, $true)
  if ($caseName -eq 'corrupt') { [IO.File]::AppendAllText($OutFile, 'corrupt') }
}
if ((Get-Command Invoke-WebRequest).CommandType -ne 'Function') { throw 'Download mock unavailable' }
$origin = $PWD.Path
$root = Join-Path ([IO.Path]::GetTempPath()) ('Coach test ' + [guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($root)
try {
  foreach ($caseName in 'valid','corrupt','unavailable','existing','existing [brackets]','project [x]') {
    $folder = Join-Path $root $caseName
    [void][IO.Directory]::CreateDirectory($folder)
    Set-Location -LiteralPath $folder
    $before = $PWD.Path
    $dest = Join-Path $folder '.agents\skills\level-up-coach\SKILL.md'
    if ($caseName -eq 'project [x]') {
      # A wildcard lookup would see the sibling's file and skip the empty project.
      $sibling = Join-Path $root 'project x\.agents\skills\level-up-coach\SKILL.md'
      [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($sibling))
      [IO.File]::WriteAllText($sibling, 'preserve me')
    }
    if ($caseName.StartsWith('existing')) {
      [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dest))
      [IO.File]::WriteAllText($dest, 'preserve me')
    }
    $script:downloads = 0
    $script:tempFile = $null
    $failure = $null
    try { & $command } catch { $failure = $_.Exception.Message }
    if ($PWD.Path -ne $before) { throw "Location changed in $caseName" }
    if ($script:tempFile -and [IO.File]::Exists($script:tempFile)) { throw 'Temporary file leaked' }
    if ($caseName.StartsWith('existing')) {
      if ([IO.File]::ReadAllText($dest) -cne 'preserve me') { throw "Overwritten sentinel in $caseName" }
      if ($failure -or $script:downloads) { throw "Expected no download in $caseName. $failure" }
    } else {
      if ($script:downloads -ne 1) { throw "Expected one fixture copy. $failure" }
      if ($caseName -eq 'unavailable') {
        if ($failure -cne 'Simulated transport error' -or [IO.File]::Exists($dest)) { throw 'Download failure guard failed' }
      } elseif ($caseName -eq 'corrupt') {
        if ($failure -cne 'Coach checksum mismatch.' -or [IO.File]::Exists($dest)) { throw "Mismatch guard failed. $failure" }
      } elseif ($failure -or (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash -ne $expected) { throw "Valid copy failed. $failure" }
    }
    if ($caseName -eq 'project [x]' -and [IO.File]::ReadAllText($sibling) -cne 'preserve me') {
      throw 'Sibling file changed'
    }
    Write-Output "PASS $caseName"
  }
} finally {
  Set-Location -LiteralPath $origin
  [IO.Directory]::Delete($root, $true)
}
