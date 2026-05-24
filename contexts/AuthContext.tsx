import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { initSocket } from '../services/socket';
import { Socket } from 'socket.io-client';
import { api } from '../services/api';

type AuthContextType = {
  anonymousId: string | null;
  nickname: string | null;
  location: { latitude: number, longitude: number } | null;
  socket: Socket | null;
  showNameModal: boolean;
  setShowNameModal: (v: boolean) => void;
  requireName: (callback: () => void) => void;
  saveNickname: (name: string) => Promise<void>;
  ready: boolean;
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [anonymousId, setAnonymousId] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number, longitude: number } | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [pendingCallback, setPendingCallback] = useState<(() => void) | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const setup = async () => {
      try {
        let storedId = await AsyncStorage.getItem('anonymousId');
        if (!storedId) {
          storedId = 'anon_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
          await AsyncStorage.setItem('anonymousId', storedId);
        }
        setAnonymousId(storedId);

        const storedName = await AsyncStorage.getItem('nickname');
        if (storedName) {
          setNickname(storedName);
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        }

        const s = initSocket(storedId);
        setSocket(s);
        
        api.ping(storedId).catch(() => {});
        setReady(true);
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
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <AuthContext.Provider value={{
      anonymousId, nickname, location, socket, showNameModal, setShowNameModal, requireName, saveNickname, ready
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
