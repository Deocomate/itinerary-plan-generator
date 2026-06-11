; Inno Setup script — build AsiaMystika_Setup.exe from dist_app output.
; Requires Inno Setup 6+: https://jrsoftware.org/isinfo.php

#define AppName "Asia Mystika Itinerary Generator"
#define AppVersion "1.0.0"
#define AppPublisher "Asia Mystika"
#define AppExeName "AsiaMystika_Itinerary_Generator.exe"
#define BuildDir "dist_app\AsiaMystika_Itinerary_Generator"

[Setup]
AppId={{A3F8C2E1-9B4D-4F6A-8C1E-2D5E7A9B0C3F}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
OutputDir=installer_output
OutputBaseFilename=AsiaMystika_Setup_v{#AppVersion}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#BuildDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(AppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
