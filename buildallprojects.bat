@echo off
rmdir "out" /s /q
mkdir "out"
cd game
xcopy *.* /s ..\out
cd ..\src
xcopy *.* /s ..\out
cd ..\out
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
..\src\devtools\bin\7z.exe a -tzip "gr-windows-latest.zip" -mx=9 
for /d %%i in (*) do rmdir /s /q "%%i"
