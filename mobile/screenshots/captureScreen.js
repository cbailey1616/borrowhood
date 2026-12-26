import { Platform, Settings } from 'react-native';

// iOS passes a launch argument. Android reads its launch URI before loading
// CaptureApp and the API, since both initialize scene-specific data on import.
export let captureScreen = Platform.OS === 'ios' ? Settings.get('BorrowhoodCaptureScreen') || 'home' : null;

export function selectAndroidScreen(route) {
  captureScreen = route;
}
