import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ramadandata.app',
  appName: 'Ramadan Data',
  webDir: 'dist',
  // The phone app loads its screens live from the hosted app, so screen changes
  // reach users without a store update. Native plugin or icon changes still need one.
  server: {
    url: 'https://app.ramadandataapp.com.ng',
    androidScheme: 'https',
    // Bundled page shown when the hosted app cannot be reached (no internet).
    errorPath: 'offline.html',
  },
  // Black behind the web view so nothing flashes white while the app loads.
  backgroundColor: '#000000',
  plugins: {
    SplashScreen: {
      launchShowDuration: 2500,
      launchAutoHide: true,
      launchFadeOutDuration: 500,
      backgroundColor: '#000000',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
      iosSpinnerStyle: 'small',
      spinnerColor: '#ffffff',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1e3a5f',
      overlaysWebView: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon',
      iconColor: '#1e3a5f',
      sound: 'default',
    },
    Keyboard: {
      resize: 'none',
      resizeOnFullScreen: false,
    },
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false, // Disable for production
    initialFocus: true,
  },
  ios: {
    contentInset: 'automatic',
    scrollEnabled: true,
    allowsLinkPreview: false,
  },
};

export default config;