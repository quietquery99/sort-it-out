# Read public store addresses from the NY directory and the store detail pages.
# Target's film recycling policy is separate from the location export.
$ErrorActionPreference = 'Stop'
$origin = 'https://www.target.com'
$directory = (Invoke-WebRequest -UseBasicParsing "$origin/store-locator/store-directory/new-york").Content
$city = '^/sl/(atlantic-terminal|bronx-.+|brooklyn-.+|chelsea-23rd-and-8th|college-point|flushing|forest-hills|gateway|harlem-.+|jackson-heights|kips-bay|lic-court-square|lower-east-side-.+|manhattan-.+|queens-.+|staten-island.*|times-square-.+|tribeca|upper-east-side-.+|upper-west-side-.+)/\d+$'
$paths = [regex]::Matches($directory, '/sl/[-a-z0-9]+/\d+') | ForEach-Object { $_.Value } | Where-Object { $_ -match $city } | Sort-Object -Unique
$districts = @{ '100'='Manhattan'; '101'='Manhattan'; '102'='Manhattan'; '103'='Staten Island'; '104'='Bronx'; '111'='Queens'; '112'='Brooklyn'; '113'='Queens'; '114'='Queens'; '116'='Queens' }
$stores = foreach ($path in $paths) {
  $url = $origin + $path
  $id = $path.Split('/')[-1]
  $page = (Invoke-WebRequest -UseBasicParsing $url).Content.Replace('\"','"')
  $match = [regex]::Match($page, '"moduleData":(\{"name":"Target Store [^"]+","store_id":"' + $id + '",.{1,850}?"geo":\{[^}]+\})')
  if (!$match.Success) { throw "Missing branch data for $path" }
  $store = ($match.Groups[1].Value + '}') | ConvertFrom-Json
  $zip = $store.address.postal_code.Substring(0,5)
  $borough = $districts[$zip.Substring(0,3)]
  $lat = $store.geo.latitude
  $lng = $store.geo.longitude
  if (!$borough -or !$store.address.street_address -or $store.address.address_region -ne 'NY' -or
    $lat -lt 40.47 -or $lat -gt 40.93 -or $lng -lt -74.27 -or $lng -gt -73.68) { throw "Check branch $path" }
  [ordered]@{id="target-$id"; name=$store.name.Replace('Target Store ', 'Target - '); address=$store.address.street_address;
    borough=$borough; zip=$zip; lat=$lat; lng=$lng; phone=$store.telephone; website=$url}
  Start-Sleep -Milliseconds 300
}
if (($stores.id | Sort-Object -Unique).Count -ne $paths.Count -or ($stores.borough | Sort-Object -Unique).Count -ne 5) { throw 'Check store directory coverage.' }
$file = Join-Path $PSScriptRoot '../src/data/target-stores.generated.json'
[System.IO.File]::WriteAllText($file, ($stores | ConvertTo-Json -Depth 3 -Compress), [System.Text.UTF8Encoding]::new($false))
Write-Output "Exported $($stores.Count) branches."
