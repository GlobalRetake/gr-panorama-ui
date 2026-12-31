@echo off
cls
del *.vpk
"..\..\src\devtools\bin\vpk.exe" -M -v "pak01"
"..\..\src\devtools\bin\vpk.exe" rehash pak01