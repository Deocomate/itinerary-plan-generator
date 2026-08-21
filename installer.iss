; Inno Setup script — build AsiaMystika_Setup.exe from dist_app output.
; Requires Inno Setup 6+: https://jrsoftware.org/isinfo.php

#define AppName "Asia Mystika Itinerary Generator.v3"
#define AppVersion "3.0.0"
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
OutputDir=dist
OutputBaseFilename=AsiaMystika_Setup_v3
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64compatible
UsePreviousAppDir=yes
CloseApplications=yes
RestartApplications=no
DisableProgramGroupPage=yes
UninstallDisplayName={#AppName}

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

[Code]
var
  DataOptionPage: TInputOptionWizardPage;

function GetUserHomeDir(): String;
var
  HomeDir: String;
begin
  HomeDir := GetEnv('USERPROFILE');
  if HomeDir = '' then
    HomeDir := ExpandConstant('{userdocs}\..');
  Result := HomeDir;
end;

function GetUserDataDir(): String;
begin
  Result := GetUserHomeDir() + '\.asia_mystika_itinerary';
end;

function GetAppDbPath(): String;
begin
  Result := GetUserDataDir() + '\app.db';
end;

function GetBackupDir(): String;
begin
  Result := GetUserDataDir() + '\backups';
end;

function FindLegacyDatabase(): String;
var
  Candidate: String;
begin
  Result := '';
  Candidate := ExpandConstant('{app}\database\app.db');
  if FileExists(Candidate) then
  begin
    Result := Candidate;
    Exit;
  end;

  Candidate := ExpandConstant('{app}\app.db');
  if FileExists(Candidate) then
  begin
    Result := Candidate;
    Exit;
  end;

  Candidate := ExpandConstant('{localappdata}\Programs\Asia Mystika Itinerary Generator.v3\database\app.db');
  if FileExists(Candidate) then
  begin
    Result := Candidate;
    Exit;
  end;

  Candidate := ExpandConstant('{localappdata}\Programs\Asia Mystika Itinerary Generator.v3\app.db');
  if FileExists(Candidate) then
  begin
    Result := Candidate;
    Exit;
  end;
end;

function CheckIfExistingDataExists(): Boolean;
begin
  Result := FileExists(GetAppDbPath()) or (FindLegacyDatabase() <> '');
end;

procedure InitializeWizard;
var
  PromptText: String;
  HasExistingData: Boolean;
begin
  HasExistingData := CheckIfExistingDataExists();

  if HasExistingData then
  begin
    PromptText := 'Phát hiện dữ liệu hoặc phiên bản trước đó của Asia Mystika trên máy tính này.' + #13#10 +
                  'Vui lòng chọn phương thức xử lý cơ sở dữ liệu (Khách sạn, Tours, Điều khoản, Bản nháp):';
  end
  else
  begin
    PromptText := 'Lựa chọn phương thức thiết lập cơ sở dữ liệu cho ứng dụng:';
  end;

  DataOptionPage := CreateInputOptionPage(
    wpSelectDir,
    'Tùy chọn Cơ sở dữ liệu (Database Setup)',
    'Lựa chọn cách xử lý dữ liệu, bảng giá và cấu hình trên máy tính.',
    PromptText,
    True, False);

  DataOptionPage.Add('Giữ nguyên dữ liệu hiện có (Khuyến nghị) - Toàn bộ Khách sạn, Tour, Điều khoản và Bản nháp được bảo toàn. Hệ thống tự động tạo bản sao lưu dự phòng (backup).');
  DataOptionPage.Add('Cài đặt mới hoàn toàn - Đặt lại dữ liệu về mặc định ban đầu của nhà sản xuất (Dữ liệu cũ sẽ được tự động sao lưu an toàn vào thư mục backups trước khi làm mới).');

  // Default to Keep (index 0)
  DataOptionPage.SelectedValueIndex := 0;
end;

procedure BackupAndHandleDatabase();
var
  Timestamp: String;
  BackupDir: String;
  AppDb: String;
  LegacyDb: String;
  BackupDest: String;
begin
  BackupDir := GetBackupDir();
  AppDb := GetAppDbPath();
  LegacyDb := FindLegacyDatabase();
  Timestamp := GetDateTimeString('yyyymmdd_hhnnss', #0, #0);

  ForceDirectories(BackupDir);

  // 1. If standard DB exists
  if FileExists(AppDb) then
  begin
    BackupDest := BackupDir + '\app_backup_installer_' + Timestamp + '.db';
    CopyFile(AppDb, BackupDest, False);
    Log('[Setup] Auto-backup created: ' + BackupDest);

    if DataOptionPage.SelectedValueIndex = 1 then
    begin
      // Clean install selected: Move current DB to backups so app will re-seed
      RenameFile(AppDb, BackupDir + '\app_reset_before_clean_install_' + Timestamp + '.db');
      Log('[Setup] Clean install chosen. Existing DB moved to backups.');
    end;
  end
  // 2. If standard DB does not exist, but legacy DB exists
  else if LegacyDb <> '' then
  begin
    BackupDest := BackupDir + '\legacy_app_backup_' + Timestamp + '.db';
    CopyFile(LegacyDb, BackupDest, False);
    Log('[Setup] Legacy DB backed up: ' + BackupDest);

    if DataOptionPage.SelectedValueIndex = 0 then
    begin
      // Keep existing data: Migrate legacy DB to standard location
      ForceDirectories(GetUserDataDir());
      CopyFile(LegacyDb, AppDb, False);
      Log('[Setup] Legacy DB migrated to: ' + AppDb);
    end;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssInstall then
  begin
    BackupAndHandleDatabase();
  end;
end;

function InitializeUninstall(): Boolean;
var
  Msg: String;
  AppDb: String;
  BackupDir: String;
  Timestamp: String;
begin
  Result := True;
  AppDb := GetAppDbPath();
  if FileExists(AppDb) then
  begin
    Msg := 'Bạn có muốn GIỮ LẠI toàn bộ cơ sở dữ liệu và lịch sử làm việc (khách sạn, tours, bảng giá, điều khoản...)' + #13#10 +
           'trên máy tính này để tiếp tục sử dụng khi cài đặt lại sau này không?' + #13#10#13#10 +
           '- Chọn YES (Khuyến nghị): Giữ lại an toàn toàn bộ dữ liệu của bạn.' + #13#10 +
           '- Chọn NO: Xóa bỏ dữ liệu cá nhân.';
    if MsgBox(Msg, mbConfirmation, MB_YESNO or MB_DEFBUTTON1) = IDYES then
    begin
      Log('[Uninstall] User chose to preserve database.');
    end
    else
    begin
      BackupDir := GetBackupDir();
      Timestamp := GetDateTimeString('yyyymmdd_hhnnss', #0, #0);
      ForceDirectories(BackupDir);
      CopyFile(AppDb, BackupDir + '\app_backup_before_uninstall_' + Timestamp + '.db', False);
      DeleteFile(AppDb);
      Log('[Uninstall] User data deleted after backup.');
    end;
  end;
end;
