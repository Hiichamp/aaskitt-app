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
import { signInWithGoogle } from '../services/googleAuth';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

type AuthContextType = {
  anonymousId: string | null;
  nickname: string | null;
  location: { latitude: number, longitude: number } | null;
  socket: Socket | null;
  joinedAt: string | null;
  showNameModal: boolean;
  setShowNameModal: (v: boolean) => void;
  requireName: (callback: () => void) => void;
  saveNickname: (name: string) => Promise<void>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  ready: boolean;
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [anonymousId, setAnonymousId] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number, longitude: number } | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [pendingCallback, setPendingCallback] = useState<(() => void) | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const setup = async () => {
      try {
        let storedId = await AsyncStorage.getItem('anonymousId');
        let storedJoinDate = await AsyncStorage.getItem('joinedAt');
        if (!storedId) {
          storedId = 'anon_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
          storedJoinDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
          await AsyncStorage.setItem('anonymousId', storedId);
          await AsyncStorage.setItem('joinedAt', storedJoinDate);
        }
        setAnonymousId(storedId);
        setJoinedAt(storedJoinDate || 'Recently');

        const storedName = await AsyncStorage.getItem('nickname');
        if (storedName) {
          setNickname(storedName);
        }

        try {
          const s = initSocket(storedId);
          setSocket(s);
        } catch (socketErr) {
          console.warn('Socket init failed:', socketErr);
        }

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
                  api.savePushToken(storedId, token).catch(() => { });
                }
              }
            }
          } catch (notifErr) {
            console.warn('Push notification setup failed:', notifErr);
          }
        })();

        // Set ready instantly so the app boots up
        setReady(true);

        // Retrieve GPS location asynchronously in the background
        (async () => {
          try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            const servicesEnabled = await Location.hasServicesEnabledAsync();

            if (status === 'granted' && servicesEnabled) {
              let loc = await Location.getLastKnownPositionAsync({});
              if (!loc) {
                loc = await Location.getCurrentPositionAsync({
                  accuracy: Location.Accuracy.Balanced,
                });
              }
              if (loc) {
                setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
                return;
              }
            }
            setLocation({ latitude: 17.3850, longitude: 78.4867 }); // Fallback to Hyderabad
          } catch (locErr: any) {
            console.log('Location fallback:', locErr.message || locErr);
            setLocation({ latitude: 17.3850, longitude: 78.4867 }); // Fallback to Hyderabad
          }
        })();
      } catch (err) {
        console.error('Setup error:', err);
        setReady(true);
      }
    };
    setup();
  }, []);

  const requireName = (callback: () => void) => {
    if (nickname) {
      callback();
    } else {
      setPendingCallback(() => callback);
      setShowNameModal(true);
    }
  };

  const saveNickname = async (name: string) => {
    if (!anonymousId) return;
    try {
      const res = await api.registerAnonymous(anonymousId, name);
      if (res.nickname) {
        await AsyncStorage.setItem('nickname', res.nickname);
        setNickname(res.nickname);
        setShowNameModal(false);
        if (pendingCallback) {
          pendingCallback();
          setPendingCallback(null);
        }
      } else if (res.error) {
        Platform.OS === 'web' ? alert(res.error) : require('react-native').Alert.alert('Error', res.error);
      }
    } catch (err) {
      console.error(err);
      Platform.OS === 'web'
        ? alert('Network error! Make sure backend is running.')
        : require('react-native').Alert.alert('Network Error', 'Cannot connect to backend server. Make sure your PC backend is running and phone is on same Wi-Fi.');
    }
  };

  const loginWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const result = await signInWithGoogle();
      if (!result.success) {
        if (result.cancelled) return { success: false };
        return { success: false, error: result.error };
      }
      const res = await api.googleSignIn(result.idToken, anonymousId || '');
      if (res.error) return { success: false, error: res.error };

      await AsyncStorage.setItem('anonymousId', res.anonymousId);
      await AsyncStorage.setItem('nickname', res.nickname);
      setAnonymousId(res.anonymousId);
      setNickname(res.nickname);
      setShowNameModal(false);
      if (pendingCallback) {
        pendingCallback();
        setPendingCallback(null);
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Google Sign-In failed' };
    }
  };

  const logout = async () => {
    // Sign out from Google in background — never block logout on this
    setTimeout(() => {
      try {
        const { GoogleSignin } = require('@react-native-google-signin/google-signin');
        GoogleSignin.signOut().catch(() => {});
      } catch (_) {}
    }, 0);

    // Clear all stored data immediately
    try {
      await AsyncStorage.multiRemove(['anonymousId', 'nickname', 'joinedAt']);
    } catch (_) {}

    // Generate a fresh anonymous ID for the new session
    const newId = 'anon_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    const newJoinDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    try {
      await AsyncStorage.setItem('anonymousId', newId);
      await AsyncStorage.setItem('joinedAt', newJoinDate);
    } catch (_) {}

    // Reset state — this triggers the useEffect in profile.tsx to navigate home
    setNickname(null);
    setAnonymousId(newId);
    setJoinedAt(newJoinDate);
    setShowNameModal(false);
    setPendingCallback(null);
  };

  return (
    <AuthContext.Provider value={{
      anonymousId, nickname, location, socket, joinedAt, showNameModal, setShowNameModal,
      requireName, saveNickname, loginWithGoogle, logout, ready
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
