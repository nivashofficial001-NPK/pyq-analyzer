import type { CapacitorConfig } from "@capacitor/cli";

// Fully standalone Android APK: loads UI directly from inside the APK (no PC or server needed).
// The user enters their own Gemini API key inside the app's Settings screen (stored on device only).
const config: CapacitorConfig = {
  appId: "com.pyqanalyzer.app",
  appName: "PYQ Analyzer",
  webDir: "mobile-shell",
  android: {
    allowMixedContent: false,
    backgroundColor: "#FFFFFF",
  },
};

export default config;
