# Standalone Android APK (`PYQ Analyzer`)

`PYQ Analyzer` is built as a **fully standalone Android APK** (`mobile-shell/` bundled directly inside the app via Capacitor). It runs on any Android phone **without a PC or backend server**.

- Papers, extracted questions, groups, and overrides are stored locally on the phone in IndexedDB.
- No API key is hardcoded inside the APK. Open **Settings** (gear icon) inside the app and enter your own Gemini API key (stored privately on the device).
- PDF export works offline on the device via bundled jsPDF + Capacitor Filesystem/Share.

## Deliverable

`android\app\build\outputs\apk\debug\app-debug.apk`

## Install on an Android Phone

1. Copy `app-debug.apk` to your Android phone (USB, Quick Share, Google Drive, or WhatsApp).
2. Tap `app-debug.apk` and allow **Install unknown apps** when prompted.
3. Open **PYQ Analyzer**, tap the **Settings** gear icon, paste your Gemini API key, and tap **Save settings**.
4. Create a subject, tap **Scan photo** or **Upload papers**, tap **Analyze & build PDF**, then export **Repeated PDF** or **Full PDF**.

## Rebuild Locally on Windows

```powershell
npx.cmd cap sync android
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
cd android
.\gradlew.bat assembleDebug --offline
```
