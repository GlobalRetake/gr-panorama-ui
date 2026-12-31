@echo off
cd /d "%~dp0"
rmdir "tmp" /s /q
mkdir "tmp"
cd game
xcopy *.* /s /y ..\tmp
cd ..\src
xcopy *.* /s /y ..\tmp
cd ..\tmp
cd gr
call build.bat
rmdir "pak01" /s /q
del build.bat
cd ..
call buildpanorama.bat
move /y code.pbin csgo\panorama\code.pbin
del buildpanorama.bat
rmdir "panorama" /s /q
rmdir "devtools" /s /q
..\src\devtools\bin\7z.exe a -tzip "gr-windows-latest.zip" * -mx=9 
for /d %%i in (*) do rmdir /s /q "%%i"
cd ..
move /y tmp\gr-windows-latest.zip gr-windows-latest.zip
rmdir "tmp" /s /q
