@ECHO OFF

ver > tempos.txt
findstr "XP" tempos.txt >nul
if %errorlevel% equ 0 (
if exist "c:\Documents and Settings\%username%\.android\adb_usb.ini" (
echo 0x2A47 >> c:\users\%username%\.android\adb_usb.ini
) else (
mkdir c:\Documents and Settings\%username%\.android\
copy adb_usb.ini  c:\Documents and Settings\%username%\.android\
) 
) else (
if exist "c:\users\%username%\.android\adb_usb.ini" (
echo 0x2A47 >> c:\users\%username%\.android\adb_usb.ini
) else (
mkdir c:\users\%username%\.android\
copy adb_usb.ini  c:\users\%username%\.android\
) 
)
