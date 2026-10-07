import React, { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import { AuthProvider } from '../contexts/AuthContext';
import { View, Text, LogBox, StyleSheet, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import UpdateModal from '../components/UpdateModal';
import NameModal from '../components/NameModal';

// Suppress non-critical warnings that can interfere with production
LogBox.ignoreLogs([
  'Remote debugger',
  'Require cycle',
  'VirtualizedLists should never be nested',
]);

// Global error boundary to prevent total crash
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('App Error Boundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc', padding: 20 }}>
          <Text style={{ fontSize: 48, marginBottom: 16 }}>😵</Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: '#0f172a', marginBottom: 8, textAlign: 'center' }}>
            Something went wrong
          </Text>
          <Text style={{ fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 24 }}>
            Please restart the app. If the issue persists, try clearing app data.
          </Text>
          <Text style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center' }}>
            {this.state.error?.message || 'Unknown error'}
          </Text>
        </View>
      );
    }

    return this.props.children;
  }
}

// Inner component that handles push notifications and navigation
function NotificationHandler() {
  const router = useRouter();
  const notifListener = useRef<any>(null);
  const responseListener = useRef<any>(null);

  useEffect(() => {
    const handleNotificationResponse = (response: any) => {
      try {
        const data = response?.notification?.request?.content?.data as any;
        setTimeout(() => {
          if (!data) {
            router.push('/chats');
            return;
          }

          if (data.type === 'chat_request' || data.type === 'chat_requests') {
            router.push('/chats');
          } else if (data.type === 'chat' || data.type === 'chat_accepted' || data.chatId) {
            if (data.chatId) {
              router.push(`/chat/${data.chatId}`);
            } else {
              router.push('/chats');
            }
          } else if (data.groupId) {
            router.push(`/community/${data.groupId}`);
          } else if (data.postId) {
            router.push(`/post/${data.postId}`);
          } else if (data.community) {
            router.push('/community');
          } else {
            router.push('/chats');
          }
        }, 300);
      } catch (err) {
        console.warn('Notification navigation error:', err);
      }
    };

    notifListener.current = Notifications.addNotificationReceivedListener(() => {});
    responseListener.current = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);

    Notifications.getLastNotificationResponseAsync().then(response => {
      if (response) {
        handleNotificationResponse(response);
      }
    });

    return () => {
      if (notifListener.current) notifListener.current.remove();
      if (responseListener.current) responseListener.current.remove();
    };
  }, []);

  return null;
}

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const styleId = 'aaskitt-global-input-style';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
          input, textarea, [contenteditable="true"] {
            outline: none !important;
            outline-style: none !important;
            box-shadow: none !important;
          }
          input:focus, textarea:focus, [contenteditable="true"]:focus {
            outline: none !important;
            outline-style: none !important;
            box-shadow: none !important;
          }
          *:focus {
            outline: none !important;
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <View style={styles.outerContainer}>
          <View style={styles.webContainer}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#f8fafc' } }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="home" />
              <Stack.Screen name="chats" />
              <Stack.Screen name="profile" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="google-auth" />
            </Stack>
            <NotificationHandler />
            <UpdateModal />
            <NameModal />
          </View>
        </View>
      </AuthProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
    width: '100%',
    height: '100%',
  },
  webContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#f8fafc',
  },
});
