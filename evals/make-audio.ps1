# Windows' own offline voices, so the clips cost nothing. They are synthetic speech, not recordings.
Add-Type -AssemblyName System.Speech
$dir = Join-Path $PSScriptRoot 'audio'
New-Item -ItemType Directory -Force $dir | Out-Null
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name + ' ' + $_.VoiceInfo.Culture }
$clips = Get-Content (Join-Path $PSScriptRoot 'audio-clips.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($c in $clips) {
  $culture = if ($c.locale -eq 'da') { 'da-DK' } else { 'en-US' }
  $voice = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq $culture } | Select-Object -First 1
  if (-not $voice) { Write-Output "no voice for $culture"; continue }
  $s.SelectVoice($voice.VoiceInfo.Name)
  $s.SetOutputToWaveFile((Join-Path $dir ($c.locale + '-' + $c.index + '.wav')))
  $s.Speak($c.text)
}
$s.SetOutputToNull()
