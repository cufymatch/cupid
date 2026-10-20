@echo off
set "JAVA_HOME=C:\Program Files\Java\jdk-17"
set "ANDROID_HOME=C:\Users\Aditya Chauhan\AppData\Local\Android\Sdk"
pushd "%~dp0"
call "C:\Users\Aditya Chauhan\Desktop\Cup\gradle\gradle-8.2\bin\gradle.bat" assembleDebug
popd
