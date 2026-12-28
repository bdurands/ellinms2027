; Instalador oficial de Ellin 2027 (MapleStory v83)
; Compilar con Inno Setup 6 (ISCC.exe)

#define MyAppName "Ellin 2027"
#define MyAppVersion "1.0"
#define MyAppPublisher "EllinMS"
#define MyAppURL "https://ellin.ms"
#define MyAppExeName "Ellin2027Launcher.exe"

[Setup]
AppId={{8E2C7B4A-2027-4F91-B5C3-E1112027ABCD}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}

; Carpeta por defecto fuera de Program Files para evitar problemas de permisos al parchear
DefaultDirName=C:\EllinMS2027
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest

; Icono del instalador y del desinstalador
SetupIconFile=..\Assets\app.ico
UninstallDisplayIcon={app}\{#MyAppExeName}

; Salida del instalador (DiskSpanning necesario porque el cliente supera 2 GB)
OutputDir=D:\ELLINMS2027_Installer
OutputBaseFilename=Ellin2027Setup
DiskSpanning=yes
DiskSliceSize=1900000000
Compression=lzma2/fast
SolidCompression=no

WizardStyle=modern
ShowLanguageDialog=no

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Crear un acceso directo en el Escritorio ({#MyAppName})"; GroupDescription: "Accesos directos:"

[Files]
Source: "D:\ELLINMS2027\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.part,*.tmp,*.log,local_version.json,launcher_config.json"
Source: "local_version.json"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\{#MyAppExeName}"; Tasks: desktopicon
Name: "{autoprograms}\{#MyAppName}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\{#MyAppExeName}"
Name: "{autoprograms}\{#MyAppName}\Desinstalar {#MyAppName}"; Filename: "{uninstallexe}"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Ejecutar {#MyAppName} al finalizar"; Flags: nowait postinstall skipifsilent shellexec
