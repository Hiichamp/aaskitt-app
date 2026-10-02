import React, { useEffect } from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import * as WebBrowser from 'expo-web-browser';

export default function GoogleAuthCallbackScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { loginWithGoogle } = useAuth();

  useEffect(() => {
    let isMounted = true;

    async function processAuth() {
      try {
        // Complete any pending in-app browser auth session
        WebBrowser.maybeCompleteAuthSession();

        const authDataRaw = params.auth_data as string;
        if (authDataRaw) {
          const authData = JSON.parse(decodeURIComponent(authDataRaw));
          console.log('[GoogleAuthScreen] Received auth_data:', authData?.email);

          if (authData && authData.success) {
            await loginWithGoogle({
              googleUser: {
                id: authData.anonymousId || authData.email || 'user',
                email: authData.email,
                name: authData.nickname,
                photo: authData.photoUrl,
              },
              _backendResult: authData,
            } as any);
          }
        }
      } catch (err) {
        console.error('[GoogleAuthScreen] Process error:', err);
      } finally {
        if (isMounted) {
          router.replace('/community');
        }
      }
    }

    processAuth();

    return () => {
      isMounted = false;
    };
  }, [params.auth_data]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#38bdf8" />
      <Text style={styles.text}>Completing Google Sign In...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  text: {
    color: '#94a3b8',
    fontSize: 15,
    fontWeight: '600',
  },
});
