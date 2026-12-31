@echo off
devtools\bin\7z.exe a -tzip "panorama.zip" "panorama" -mx=0 -mm=Copy -mcp=20127 -mtc- -mcl- -mcu- -mtp=2
devtools\bin\ZipToPCode.exe "panorama.zip"
