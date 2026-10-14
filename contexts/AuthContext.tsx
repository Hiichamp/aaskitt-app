import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { initSocket } from '../services/socket';
import { Socket } from 'socket.io-client';
import { api } from '../services/api';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { performGoogleSignIn, performGoogleSignOut } from '../services/googleAuth';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  } as any),
});

type AuthContextType = {
  anonymousId: string | null;
  nickname: string | null;
  isGoogleLinked: boolean;
  googleEmail: string | null;
  location: { latitude: number, longitude: number } | null;
  locationName: string;
  isFallbackLocation: boolean;
  refreshLocation: () => Promise<void>;
  socket: Socket | null;
  joinedAt: string | null;
  showNameModal: boolean;
  setShowNameModal: (v: boolean) => void;
  modalStep: 'google' | 'nickname' | 'interests' | 'profile';
  setModalStep: (step: 'google' | 'nickname' | 'interests' | 'profile') => void;
  requireName: (callback: () => void) => void;
  requireNickname: (callback: () => void) => void;
  requireGoogle: (callback: () => void) => void;
  saveNickname: (name: string) => Promise<{ success: boolean; nickname?: string; error?: string }>;
  saveInterests: (interests: string[]) => Promise<{ success: boolean; error?: string }>;
  interests: string[];
  loginWithGoogle: (googleData?: { idToken?: string; googleUser?: any }) => Promise<any>;
  logout: () => Promise<void>;
  expoPushToken: string | null;
  ready: boolean;
  authLoading: boolean;
  setAuthLoading: (v: boolean) => void;
  communityUnreadCount: number;
  resetCommunityUnreadCount: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [anonymousId, setAnonymousId] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const [isGoogleLinked, setIsGoogleLinked] = useState<boolean>(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number, longitude: number } | null>(null);
  const [locationName, setLocationName] = useState<string>('Nearby');
  const [socket, setSocket] = useState<Socket | null>(null);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [modalStep, setModalStep] = useState<'google' | 'nickname' | 'interests' | 'profile'>('google');
  const [nextStepAfterNickname, setNextStepAfterNickname] = useState<'google' | null>(null);
  const [interests, setInterests] = useState<string[]>([]);
  const [pendingCallback, setPendingCallback] = useState<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [communityUnreadCount, setCommunityUnreadCount] = useState(0);

  const resetCommunityUnreadCount = () => {
    setCommunityUnreadCount(0);
  };

  const resolveLocationName = async (lat: number, lng: number) => {
    try {
      const places = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (places && places.length > 0) {
        const p = places[0];
        const locality = p.district || p.subregion || p.name || p.street;
        const city = p.city || p.region;
        if (locality && city && locality !== city) {
          setLocationName(`${locality}, ${city}`);
        } else if (locality || city) {
          setLocationName(locality || city || 'Nearby');
        }
      }
    } catch {
      // Fallback
      setLocationName('Nearby');
    }
  };

  const [isFallbackLocation, setIsFallbackLocation] = useState<boolean>(false);

  const refreshLocation = async () => {
    try {
      // 1. Web Browser Geolocation
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
        return new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              const lat = pos.coords.latitude;
              const lng = pos.coords.longitude;
              setLocation({ latitude: lat, longitude: lng });
              setIsFallbackLocation(false);
              await resolveLocationName(lat, lng);
              resolve();
            },
            (err) => {
              console.warn('[Location] Web geolocation error:', err.message);
              setLocation({ latitude: 17.3850, longitude: 78.4867 });
              setLocationName('Ashok Nagar, Hyderabad');
              setIsFallbackLocation(true);
              resolve();
            },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
          );
        });
      }

      // 2. Mobile (iOS / Android)
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        // Fast instant fix from last known position (cached in OS)
        let loc: Location.LocationObject | null = null;
        try {
          loc = await Location.getLastKnownPositionAsync({});
        } catch {}

        if (loc && loc.coords) {
          console.log('[Location] Mobile instant lastKnownPosition:', loc.coords.latitude, loc.coords.longitude);
          setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
          setIsFallbackLocation(false);
          resolveLocationName(loc.coords.latitude, loc.coords.longitude).catch(() => {});
        }

        // Refine with fresh position
        try {
          const freshLoc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          if (freshLoc && freshLoc.coords) {
            console.log('[Location] Mobile fresh GPS obtained:', freshLoc.coords.latitude, freshLoc.coords.longitude);
            setLocation({ latitude: freshLoc.coords.latitude, longitude: freshLoc.coords.longitude });
            setIsFallbackLocation(false);
            await resolveLocationName(freshLoc.coords.latitude, freshLoc.coords.longitude);
            return;
          }
        } catch (posErr) {
          console.warn('[Location] getCurrentPositionAsync failed, using cached position if available:', posErr);
          if (loc && loc.coords) return;
        }
      }
      setLocation({ latitude: 17.3850, longitude: 78.4867 });
      setLocationName('Ashok Nagar, Hyderabad');
      setIsFallbackLocation(true);
    } catch {
      setLocation({ latitude: 17.3850, longitude: 78.4867 });
      setLocationName('Ashok Nagar, Hyderabad');
      setIsFallbackLocation(true);
    }
  };

  useEffect(() => {
    if (!socket) return;
    const handleCommunityNewMsg = () => {
      setCommunityUnreadCount(prev => prev + 1);
    };
    socket.on('communityNewMsg', handleCommunityNewMsg);
    socket.on('newCommunityMessage', handleCommunityNewMsg);
    return () => {
      socket.off('communityNewMsg', handleCommunityNewMsg);
      socket.off('newCommunityMessage', handleCommunityNewMsg);
    };
  }, [socket]);

  useEffect(() => {
    const setup = async () => {
      try {
        let storedId = await AsyncStorage.getItem('anonymousId');
        let storedJoinDate = await AsyncStorage.getItem('joinedAt');
        let storedLinked = await AsyncStorage.getItem('isGoogleLinked');
        let storedEmail = await AsyncStorage.getItem('googleEmail');
        let storedName = await AsyncStorage.getItem('nickname');

        if (!storedId) {
          storedId = 'anon_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
          storedJoinDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
          await AsyncStorage.setItem('anonymousId', storedId);
          await AsyncStorage.setItem('joinedAt', storedJoinDate);
        }
        setAnonymousId(storedId);
        setJoinedAt(storedJoinDate || 'Recently');
        setIsGoogleLinked(storedLinked === 'true');
        setGoogleEmail(storedEmail || null);

        if (storedName && !storedName.startsWith('Guest_')) {
          setNickname(storedName);
        } else {
          setNickname(null);
        }

        // Restore interests from local storage
        const storedInterests = await AsyncStorage.getItem('userInterests');
        if (storedInterests) {
          try {
            const parsed = JSON.parse(storedInterests);
            if (Array.isArray(parsed)) setInterests(parsed);
          } catch (e) {}
        }

        try {
          const s = initSocket(storedId);
          setSocket(s);
        } catch (socketErr) {
          console.warn('Socket init failed:', socketErr);
        }

        // Sync with backend /me to restore latest user profile if available
        api.getMe(storedId).then(async (user) => {
          if (user && user.success) {
            if (user.nickname) {
              setNickname(user.nickname);
              await AsyncStorage.setItem('nickname', user.nickname);
            }
            if (user.isGoogleLinked) {
              setIsGoogleLinked(true);
              await AsyncStorage.setItem('isGoogleLinked', 'true');
            }
            if (user.email) {
              setGoogleEmail(user.email);
              await AsyncStorage.setItem('googleEmail', user.email);
            }
            if (user.interests && Array.isArray(user.interests)) {
              setInterests(user.interests);
              await AsyncStorage.setItem('userInterests', JSON.stringify(user.interests));
            }
          }
        }).catch(() => { });

        api.ping(storedId).catch(() => { });

        // Safely setup push notifications
        (async () => {
          try {
            if (Device.isDevice) {
              if (Platform.OS === 'android') {
                await Notifications.setNotificationChannelAsync('default', {
                  name: 'default',
                  importance: Notifications.AndroidImportance.MAX,
                  vibrationPattern: [0, 250, 250, 250],
                  lightColor: '#FF231F7C',
                });
              }
              const { status: existingStatus } = await Notifications.getPermissionsAsync();
              let finalStatus = existingStatus;
              if (existingStatus !== 'granted') {
                const { status } = await Notifications.requestPermissionsAsync();
                finalStatus = status;
              }
              if (finalStatus === 'granted') {
                const token = (await Notifications.getExpoPushTokenAsync({
                  projectId: Constants.expoConfig?.extra?.eas?.projectId ?? '029bedf8-7352-43d4-adb0-7909fe592d51'
                })).data;
                if (token) {
                  setExpoPushToken(token);
                  api.savePushToken(storedId, token).catch(() => { });
                }
              }
            }
          } catch (notifErr) {
            console.warn('Push notification setup failed:', notifErr);
          }
        })();

        // Set ready immediately so feed loads without blocking
        setReady(true);

        // Retrieve GPS location and locality asynchronously in background
        refreshLocation().catch(() => {});
      } catch (err) {
        console.error('Setup error:', err);
        setReady(true);
      }
    };
    setup();
  }, []);

  // Require nickname ONLY (for posting, creating community, joining community, commenting)
  const requireNickname = (callback: () => void) => {
    const hasNickname = nickname && !nickname.startsWith('Guest_');
    if (hasNickname) {
      callback();
    } else {
      setPendingCallback(() => callback);
      setNextStepAfterNickname(null);
      setModalStep('nickname');
      setShowNameModal(true);
    }
  };

  // Require Google Sign-In (for messaging someone, chat requests, WhatsApp order)
  const requireGoogle = (callback: () => void) => {
    const hasNickname = nickname && !nickname.startsWith('Guest_');
    if (hasNickname && isGoogleLinked) {
      callback();
    } else if (!hasNickname) {
      // Step 1: Prompt nickname -> once nickname is set, automatically transition to Google sign-in!
      setPendingCallback(() => callback);
      setNextStepAfterNickname('google');
      setModalStep('nickname');
      setShowNameModal(true);
    } else {
      // Already has nickname, prompt Google sign-in
      setPendingCallback(() => callback);
      setModalStep('google');
      setShowNameModal(true);
    }
  };

  const requireName = requireNickname;

  const saveNickname = async (name: string): Promise<{ success: boolean; nickname?: string; error?: string }> => {
    if (!anonymousId) return { success: false, error: 'No active session' };
    try {
      const res = await api.registerAnonymous(anonymousId, name);
      if (res && res.nickname) {
        await AsyncStorage.setItem('nickname', res.nickname);
        setNickname(res.nickname);

        if (nextStepAfterNickname === 'google') {
          setNextStepAfterNickname(null);
          setModalStep('google');
          return { success: true, nickname: res.nickname };
        }

        setShowNameModal(false);
        setModalStep('profile');
        if (pendingCallback) {
          const cb = pendingCallback;
          setPendingCallback(null);
          cb();
        }
        return { success: true, nickname: res.nickname };
      } else {
        const errMsg = res?.error || 'Failed to choose nickname';
        Platform.OS === 'web' ? alert(errMsg) : require('react-native').Alert.alert('Error', errMsg);
        return { success: false, error: errMsg };
      }
    } catch (err: any) {
      console.error('Error saving nickname:', err);
      const errMsg = 'Cannot connect to server. Please check your network connection.';
      Platform.OS === 'web'
        ? alert(errMsg)
        : require('react-native').Alert.alert('Network Error', errMsg);
      return { success: false, error: errMsg };
    }
  };

  const saveInterests = async (selectedInterests: string[]): Promise<{ success: boolean; error?: string }> => {
    if (!anonymousId) return { success: false, error: 'No active session' };
    try {
      const res = await api.saveInterests(anonymousId, selectedInterests);
      if (res && res.success) {
        setInterests(selectedInterests);
        await AsyncStorage.setItem('userInterests', JSON.stringify(selectedInterests));
        // If transitioning to Google sign-in (e.g. from requireGoogle),
        // keep modal visible on the 'google' step and let Google sign-in complete the callback!
        if (modalStep === 'google' || nextStepAfterNickname === 'google') {
          setNextStepAfterNickname(null);
          setModalStep('google');
          setShowNameModal(true);
          return { success: true };
        }

        setShowNameModal(false);
        setModalStep('profile');
        if (pendingCallback) {
          const cb = pendingCallback;
          setPendingCallback(null);
          cb();
        }
        return { success: true };
      } else {
        const errMsg = res?.error || 'Failed to save interests';
        return { success: false, error: errMsg };
      }
    } catch (err: any) {
      console.error('Error saving interests:', err);
      return { success: false, error: 'Cannot connect to server.' };
    }
  };

  const loginWithGoogle = async (googleData?: { idToken?: string; googleUser?: any }) => {
    setAuthLoading(true);
    try {
      let authPayload = googleData;
      if (!authPayload) {
        authPayload = await performGoogleSignIn(anonymousId, nickname);
      }
      if (!authPayload || (!authPayload.idToken && !authPayload.googleUser && !(authPayload as any)._backendResult)) {
        return;
      }

      // If the in-app browser OAuth bridge already completed the backend auth,
      // use that result directly to avoid a redundant second API call.
      let res: any;
      if ((authPayload as any)._backendResult) {
        res = (authPayload as any)._backendResult;
        console.log('[AuthContext] Using bridge _backendResult directly:', JSON.stringify(res));
      } else {
        res = await api.googleAuth({
          idToken: authPayload.idToken,
          googleUser: authPayload.googleUser,
          currentAnonymousId: anonymousId || undefined,
          currentNickname: nickname || undefined,
        });
      }

      if (res && res.success && res.anonymousId) {
        await AsyncStorage.setItem('anonymousId', res.anonymousId);
        setAnonymousId(res.anonymousId);

        await AsyncStorage.setItem('isGoogleLinked', 'true');
        setIsGoogleLinked(true);

        if (res.email) {
          await AsyncStorage.setItem('googleEmail', res.email);
          setGoogleEmail(res.email);
        }

        const joinDate = res.createdAt
          ? new Date(res.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          : (joinedAt || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
        await AsyncStorage.setItem('joinedAt', joinDate);
        setJoinedAt(joinDate);

        // Reconnect socket with permanent anonymousId
        try {
          if (socket) socket.disconnect();
          const s = initSocket(res.anonymousId);
          setSocket(s);
        } catch (sErr) {}

        if (expoPushToken) {
          api.savePushToken(res.anonymousId, expoPushToken).catch(() => {});
        }

        if (res.nickname) {
          // Existing user who already has chosen a nickname:
          await AsyncStorage.setItem('nickname', res.nickname);
          setNickname(res.nickname);

          // Restore existing interests if present
          if (res.interests && Array.isArray(res.interests)) {
            setInterests(res.interests);
            await AsyncStorage.setItem('userInterests', JSON.stringify(res.interests));
          }

          // Directly close modal — never prompt returning users with onboarding
          setShowNameModal(false);
          setModalStep('profile');

          if (pendingCallback) {
            const cb = pendingCallback;
            setPendingCallback(null);
            cb();
          }
        } else if (nickname) {
          // Session had a nickname set, save it for this user account
          await AsyncStorage.setItem('nickname', nickname);
          api.registerAnonymous(res.anonymousId, nickname).catch(() => {});
          setShowNameModal(false);
          setModalStep('profile');

          if (pendingCallback) {
            const cb = pendingCallback;
            setPendingCallback(null);
            cb();
          }
        } else {
          // New Google user without nickname:
          await AsyncStorage.removeItem('nickname');
          setNickname(null);
          setModalStep('nickname');
          setShowNameModal(true);
        }

        return res;
      } else if (res && res.error) {
        Platform.OS === 'web' ? alert(res.error) : require('react-native').Alert.alert('Sign-In Error', res.error);
      }
    } catch (err: any) {
      if (err.message !== 'Sign in cancelled' && err.code !== 'SIGN_IN_CANCELLED' && err.code !== '12501') {
        console.error('Google login error:', err);
        Platform.OS === 'web'
          ? alert('Google Sign-In: ' + (err.message || 'Please try again.'))
          : require('react-native').Alert.alert('Sign-In Notice', err.message || 'Could not complete Google Sign-In.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    try {
      await performGoogleSignOut();
    } catch (e) {
      console.warn('Google sign out error during logout:', e);
    }

    try {
      await AsyncStorage.removeItem('anonymousId');
      await AsyncStorage.removeItem('nickname');
      await AsyncStorage.removeItem('joinedAt');
      await AsyncStorage.removeItem('isGoogleLinked');
      await AsyncStorage.removeItem('googleEmail');
      
      // Auto-generate new guest identity
      const newId = 'anon_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      const newJoinDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      
      await AsyncStorage.setItem('anonymousId', newId);
      await AsyncStorage.setItem('joinedAt', newJoinDate);
      
      setAnonymousId(newId);
      setJoinedAt(newJoinDate);
      setNickname(null);
      setIsGoogleLinked(false);
      setGoogleEmail(null);
      setModalStep('google');
      setShowNameModal(false);
      setInterests([]);
      await AsyncStorage.removeItem('userInterests');
      
      if (socket) {
        socket.disconnect();
      }
      const s = initSocket(newId);
      setSocket(s);
    } catch(e) {
      console.error('Logout storage error:', e);
    }
  };

  return (
    <AuthContext.Provider value={{
      anonymousId, nickname, isGoogleLinked, googleEmail, location, locationName, isFallbackLocation, refreshLocation, socket, joinedAt,
      showNameModal, setShowNameModal, modalStep, setModalStep, requireName, requireNickname, requireGoogle, saveNickname,
      saveInterests, interests, loginWithGoogle, logout, expoPushToken, ready, authLoading, setAuthLoading,
      communityUnreadCount, resetCommunityUnreadCount
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
