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
  email: string | null;
  location: { latitude: number, longitude: number } | null;
  socket: Socket | null;
  joinedAt: string | null;
  showNameModal: boolean;
  setShowNameModal: (v: boolean) => void;
  requireName: (callback: () => void) => void;
  saveNickname: (name: string) => Promise<void>;
  googleLogin: (userInfo: { email: string; googleId?: string; name?: string; photoUrl?: string }) => Promise<{ success: boolean; error?: string; isNewUser?: boolean }>;
  updateUserNickname: (newName: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  expoPushToken: string | null;
  ready: boolean;
  communityUnreadCount: number;
  resetCommunityUnreadCount: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [anonymousId, setAnonymousId] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number, longitude: number } | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [pendingCallback, setPendingCallback] = useState<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [communityUnreadCount, setCommunityUnreadCount] = useState(0);

  const resetCommunityUnreadCount = () => {
    setCommunityUnreadCount(0);
  };

  useEffect(() => {
    if (!socket) return;
    const handleCommunityNewMsg = () => {
      setCommunityUnreadCount(prev => prev + 1);
    };
    socket.on('communityNewMsg', handleCommunityNewMsg);
    return () => {
      socket.off('communityNewMsg', handleCommunityNewMsg);
    };
  }, [socket]);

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

        const storedEmail = await AsyncStorage.getItem('email');
        if (storedEmail) {
          setEmail(storedEmail);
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
                  setExpoPushToken(token);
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
              try {
                const loc = await Location.getCurrentPositionAsync({
                  accuracy: Location.Accuracy.Balanced,
                });
                if (loc) {
                  setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
                  return;
                }
              } catch (e) {
                const lastLoc = await Location.getLastKnownPositionAsync({});
                if (lastLoc) {
                  setLocation({ latitude: lastLoc.coords.latitude, longitude: lastLoc.coords.longitude });
                  return;
                }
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

  const googleLogin = async (userInfo: { email: string; googleId?: string; name?: string; photoUrl?: string }) => {
    try {
      const res = await api.loginWithGoogle({
        ...userInfo,
        currentAnonymousId: anonymousId || undefined,
      });

      if (res.error) {
        return { success: false, error: res.error };
      }

      if (res.anonymousId && res.nickname) {
        const formattedJoin = res.createdAt
          ? new Date(res.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          : (joinedAt || 'Recently');

        await AsyncStorage.setItem('anonymousId', res.anonymousId);
        await AsyncStorage.setItem('nickname', res.nickname);
        if (res.email) await AsyncStorage.setItem('email', res.email);
        await AsyncStorage.setItem('joinedAt', formattedJoin);

        setAnonymousId(res.anonymousId);
        setNickname(res.nickname);
        setEmail(res.email || userInfo.email);
        setJoinedAt(formattedJoin);

        // Reconnect socket with restored / newly assigned identity
        try {
          if (socket) socket.disconnect();
          const s = initSocket(res.anonymousId);
          setSocket(s);
        } catch (socketErr) {
          console.warn('Socket reconnect error:', socketErr);
        }

        // Register push token for restored identity
        if (expoPushToken) {
          api.savePushToken(res.anonymousId, expoPushToken).catch(() => {});
        }
        api.ping(res.anonymousId).catch(() => {});

        setShowNameModal(false);

        if (pendingCallback) {
          pendingCallback();
          setPendingCallback(null);
        }

        return { success: true, isNewUser: res.isNewUser };
      }

      return { success: false, error: 'Failed to authenticate user.' };
    } catch (err: any) {
      console.error('Google login error:', err);
      return { success: false, error: err.message || 'Network error during Google Sign-In.' };
    }
  };

  const updateUserNickname = async (newName: string) => {
    if (!anonymousId) return { success: false, error: 'User not initialized' };
    try {
      const res = await api.updateNickname(anonymousId, newName);
      if (res.nickname) {
        await AsyncStorage.setItem('nickname', res.nickname);
        setNickname(res.nickname);
        return { success: true };
      }
      return { success: false, error: res.error || 'Failed to update nickname' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error' };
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

  const logout = async () => {
    await AsyncStorage.removeItem('anonymousId');
    await AsyncStorage.removeItem('nickname');
    await AsyncStorage.removeItem('email');
    await AsyncStorage.removeItem('joinedAt');
    
    // Auto-generate new identity immediately
    const newId = 'anon_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    const newJoinDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    
    await AsyncStorage.setItem('anonymousId', newId);
    await AsyncStorage.setItem('joinedAt', newJoinDate);
    
    setAnonymousId(newId);
    setJoinedAt(newJoinDate);
    setNickname(null);
    setEmail(null);
    
    try {
      if (socket) socket.disconnect();
      const s = initSocket(newId);
      setSocket(s);
    } catch(e) {}
  };

  return (
    <AuthContext.Provider value={{
      anonymousId, nickname, email, location, socket, joinedAt, showNameModal, setShowNameModal, requireName, saveNickname, googleLogin, updateUserNickname, logout, expoPushToken, ready,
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
