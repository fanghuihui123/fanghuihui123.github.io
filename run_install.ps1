$env:Path = 'C:\Program Files\nodejs;' + $env:Path
Set-Location 'E:\FYH\try'

Write-Output "=== Running: npm install ==="
npm install 2>&1 | Tee-Object -FilePath 'E:\FYH\try\npm_output.txt'
Write-Output ""

Write-Output "=== Running: npm run dev ==="
npm run dev 2>&1
