import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { API_URL } from '../constants/config';

// Google strictly requires registered domains for OAuth (rejects local LAN IPs like 172.x / 192.168.x with Error 400).
const OAUTH_BASE_URL = Platform.OS === 'web' ? 'http://localhost:5000' : 'https://backend.aaskitt.com';

// Ensure WebBrowser completes auth session if redirected back
WebBrowser.maybeCompleteAuthSession();

export interface GoogleAuthResult {
  idToken?: string;
  googleUser?: {
    id: string;
    email?: string;
    name?: string;
    photo?: string;
  };
  // If the backend OAuth bridge already completed auth, this carries the full server response.
  // AuthContext should use this directly and skip the redundant api.googleAuth() call.
  _backendResult?: {
    success: boolean;
    anonymousId: string;
    nickname?: string | null;
    email?: string;
    photoUrl?: string;
    isNewUser?: boolean;
    isGoogleLinked?: boolean;
    createdAt?: string | number;
  };
}

// Verified Web Client ID for Google Auth (from Firebase: Project aaskitt-6ba85 / 600387765525)
const GOOGLE_WEB_CLIENT_ID = '600387765525-tg6rnfkkv19mhu2v7bcrjhegjp9pp6fb.apps.googleusercontent.com';

/**
 * Universal Google Sign-In
 * - Mobile (Android/iOS): Native Google Play Services Bottom-Sheet with ALL device Google accounts.
 * - In-App Browser (Expo Go & Standalone): Secure Backend OAuth Bridge (No auth.expo.io dependency).
 * - Web Browser (Chrome/Firefox/Safari): Official Google Identity Services (GSI) / OAuth Popup Window.
 */
export async function performGoogleSignIn(
  currentAnonymousId?: string | null,
  currentNickname?: string | null
): Promise<GoogleAuthResult> {
  if (Platform.OS === 'web') {
    return performWebGoogleSignIn();
  }

  // Mobile (Android / iOS / Expo Go): In-App Browser OAuth Bridge
  return performInAppBrowserGoogleSignIn(currentAnonymousId, currentNickname);
}

async function performInAppBrowserGoogleSignIn(
  currentAnonymousId?: string | null,
  currentNickname?: string | null
): Promise<GoogleAuthResult> {
  // Deep-link URI the backend will redirect back to after sign-in
  const returnUrl = AuthSession.makeRedirectUri({
    scheme: 'aaskittapp',
    path: 'google-auth',
  });

  // ALWAYS use the production backend URL so Google GSI accepts the JavaScript origin.
  // Local IPs (10.x.x.x / 192.168.x.x) are NOT whitelisted by Google → origin_mismatch.
  let authUrl = `${OAUTH_BASE_URL}/api/auth/google/oauth?returnUrl=${encodeURIComponent(returnUrl)}&anonId=${encodeURIComponent(currentAnonymousId || '')}`;
  if (currentNickname && !currentNickname.startsWith('Guest_')) {
    authUrl += `&nickname=${encodeURIComponent(currentNickname)}`;
  }
  
  console.log('[GoogleAuth] Opening OAuth bridge:', authUrl);
  const result = await WebBrowser.openAuthSessionAsync(authUrl, returnUrl);
  console.log('[GoogleAuth] WebBrowser result type:', result.type);
  
  if (result.type === 'success' && result.url) {
    console.log('[GoogleAuth] Callback URL:', result.url);

    // NOTE: new URL() crashes on custom schemes like aaskittapp:// in React Native.
    // Use manual string parsing instead.
    const callbackUrl = result.url;
    // Extract query string — handle both ?key=val and #key=val
    const qIdx = callbackUrl.indexOf('?');
    const hIdx = callbackUrl.indexOf('#');
    let paramStr = '';
    if (qIdx !== -1) {
      paramStr = callbackUrl.slice(qIdx + 1);
      // Strip any hash fragment from the end
      const hInParam = paramStr.indexOf('#');
      if (hInParam !== -1) paramStr = paramStr.slice(0, hInParam);
    } else if (hIdx !== -1) {
      paramStr = callbackUrl.slice(hIdx + 1);
    }

    const params = new URLSearchParams(paramStr);
    const authDataRaw = params.get('auth_data');
    
    if (authDataRaw) {
      try {
        const authData = JSON.parse(decodeURIComponent(authDataRaw));
        console.log('[GoogleAuth] Parsed auth_data:', JSON.stringify(authData));
        // The backend bridge already registered/logged in the user.
        // Return the full backend result so AuthContext can skip the extra api.googleAuth() call.
        return {
          _backendResult: authData,
          googleUser: {
            id: authData.anonymousId || authData.email || 'user',
            email: authData.email,
            name: authData.nickname,
            photo: authData.photoUrl,
          },
        };
      } catch (e) {
        console.error('[GoogleAuth] Failed to parse auth_data:', e);
      }
    } else {
      console.warn('[GoogleAuth] No auth_data in callback URL. paramStr:', paramStr);
    }
  } else if (result.type === 'cancel' || result.type === 'dismiss') {
    // User closed the browser
    throw new Error('Sign in cancelled');
  }
  
  throw new Error('Google sign-in failed. Please try again.');
}

/**
 * Load Google Identity Services SDK dynamically on Web
 */
function loadGoogleGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('Window not available'));
    if ((window as any).google?.accounts?.oauth2) return resolve();

    const existingScript = document.getElementById('google-gsi-script');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve());
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In SDK'));
    document.head.appendChild(script);
  });
}

/**
 * Web Google Sign-In using Official Google GSI Popup or OAuth Popup
 */
async function performWebGoogleSignIn(): Promise<GoogleAuthResult> {
  if (typeof window === 'undefined') {
    throw new Error('Window is not available');
  }

  // 1. Try Google Identity Services (GSI) Token Client with popup
  try {
    await loadGoogleGsiScript();
    if ((window as any).google?.accounts?.oauth2) {
      return new Promise<GoogleAuthResult>((resolve, reject) => {
        try {
          const client = (window as any).google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_WEB_CLIENT_ID,
            scope: 'email profile openid',
            prompt: 'select_account',
            callback: async (tokenResponse: any) => {
              if (tokenResponse.error) {
                if (tokenResponse.error === 'access_denied' || tokenResponse.error.includes('cancel') || tokenResponse.error === 'popup_closed_by_user') {
                  return reject(new Error('Sign in cancelled'));
                }
                return reject(new Error(tokenResponse.error_description || tokenResponse.error));
              }
              if (tokenResponse.access_token) {
                try {
                  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                  });
                  const userInfo = await userInfoRes.json();
                  if (userInfo && (userInfo.sub || userInfo.email)) {
                    return resolve({
                      googleUser: {
                        id: userInfo.sub || userInfo.email,
                        email: userInfo.email,
                        name: userInfo.name,
                        photo: userInfo.picture,
                      },
                    });
                  }
                } catch (fetchErr: any) {
                  return reject(new Error('Failed to fetch Google profile: ' + fetchErr.message));
                }
              }
              reject(new Error('Could not retrieve Google profile'));
            },
          });

          client.requestAccessToken({ prompt: 'select_account' });
        } catch (initErr) {
          reject(initErr);
        }
      });
    }
  } catch (gsiErr) {
    console.warn('GSI popup error, trying standard OAuth popup:', gsiErr);
  }

  // 2. Fallback: Standard Google OAuth Popup Window
  return new Promise<GoogleAuthResult>((resolve, reject) => {
    const width = 500;
    const height = 620;
    const left = (window.screen.width - width) / 2;
    const top = (window.screen.height - height) / 2;
    const redirectUri = window.location.origin;
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${GOOGLE_WEB_CLIENT_ID}&response_type=token&scope=email%20profile%20openid&redirect_uri=${encodeURIComponent(redirectUri)}&prompt=select_account`;

    const popup = window.open(
      authUrl,
      'google_oauth_popup',
      `width=${width},height=${height},top=${top},left=${left},status=no,toolbar=no,menubar=no`
    );

    if (!popup) {
      return reject(new Error('Google Sign-In popup was blocked by your browser. Please allow popups.'));
    }

    const checkInterval = setInterval(async () => {
      try {
        if (!popup || popup.closed) {
          clearInterval(checkInterval);
          return reject(new Error('Sign in cancelled'));
        }

        if (popup.location && popup.location.origin === window.location.origin) {
          const hash = popup.location.hash || popup.location.search || '';
          if (hash.includes('access_token=') || hash.includes('id_token=')) {
            clearInterval(checkInterval);
            const params = new URLSearchParams(hash.replace(/^[#?]/, ''));
            const accessToken = params.get('access_token');
            popup.close();

            if (accessToken) {
              const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${accessToken}` },
              });
              const userData = await userRes.json();
              if (userData && (userData.sub || userData.email)) {
                return resolve({
                  googleUser: {
                    id: userData.sub || userData.email,
                    email: userData.email,
                    name: userData.name,
                    photo: userData.picture,
                  },
                });
              }
            }
          }
        }
      } catch (e) {
        // Cross-origin restriction until popup redirects back to same origin - safe to ignore
      }
    }, 500);
  });
}

export async function performGoogleSignOut(): Promise<void> {
  // Web / In-App browser session clear
}




