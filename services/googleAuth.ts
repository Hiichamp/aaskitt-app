let GoogleSignin: any = null;
let statusCodes: any = {};

try {
  const gs = require('@react-native-google-signin/google-signin');
  GoogleSignin = gs.GoogleSignin;
  statusCodes = gs.statusCodes;
} catch (e) {
  console.warn('Google Sign-In native module not found (running in Expo Go)');
}

// ⚠️ IMPORTANT: Replace this with your actual Web Client ID from:
// Firebase Console → Project Settings → General → Your Apps → Web App → OAuth 2.0 Client ID
// OR Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client IDs (type: Web)
const WEB_CLIENT_ID = '600387765525-tg6rnfkkv19mhu2v7bcrjhegjp9pp6fb.apps.googleusercontent.com';

export const configureGoogleSignIn = () => {
  try {
    if (GoogleSignin) {
      GoogleSignin.configure({
        webClientId: WEB_CLIENT_ID,
        offlineAccess: false,
      });
    }
  } catch (error) {
    console.warn('GoogleSignin.configure failed:', error);
  }
};

export type GoogleSignInResult =
  | { success: true; idToken: string }
  | { success: false; cancelled: boolean; error: string };

export const signInWithGoogle = async (): Promise<GoogleSignInResult> => {
  try {
    if (!GoogleSignin) {
      return { success: false, cancelled: false, error: 'Google Sign-In is not available in Expo Go. Please build the app (eas build) to test this feature.' };
    }
    
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    await GoogleSignin.signOut(); // Always show account picker
    const userInfo = await GoogleSignin.signIn();
    const idToken = userInfo.data?.idToken;
    if (!idToken) {
      return { success: false, cancelled: false, error: 'No ID token received from Google.' };
    }
    return { success: true, idToken };
  } catch (error: any) {
    if (error.code === statusCodes.SIGN_IN_CANCELLED) {
      return { success: false, cancelled: true, error: 'Sign-in cancelled.' };
    } else if (error.code === statusCodes.IN_PROGRESS) {
      return { success: false, cancelled: false, error: 'Sign-in already in progress.' };
    } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return { success: false, cancelled: false, error: 'Google Play Services not available.' };
    }
    return { success: false, cancelled: false, error: error.message || 'Google Sign-In failed.' };
  }
};
