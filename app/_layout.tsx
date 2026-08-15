import React, { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import { AuthProvider } from '../contexts/AuthContext';
import { View, Text, LogBox } from 'react-native';
import * as Notifications from 'expo-notifications';
import UpdateModal from '../components/UpdateModal';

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

// Inner component that needs router (must be inside Stack/Router context)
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

          // Chat Request -> navigate to /chats (Messages Tab) where pending requests are shown
          if (data.type === 'chat_request' || data.type === 'chat_requests') {
            router.push('/chats');
          }
          // Direct Chat Message or Accepted Request -> navigate to 1-on-1 chat room or /chats
          else if (data.type === 'chat' || data.type === 'chat_accepted' || data.chatId) {
            if (data.chatId) {
              router.push(`/chat/${data.chatId}`);
            } else {
              router.push('/chats');
            }
          }
          // Community Group -> navigate into group
          else if (data.groupId) {
            router.push(`/community/${data.groupId}`);
          }
          // Single Post -> navigate to post details
          else if (data.postId) {
            router.push(`/post/${data.postId}`);
          }
          // Community List
          else if (data.community) {
            router.push('/community');
          }
          // Fallback -> Messages Tab
          else {
            router.push('/chats');
          }
        }, 300);
      } catch (err) {
        console.warn('Notification navigation error:', err);
      }
    };

    // Handle notification received while app is OPEN (foreground)
    notifListener.current = Notifications.addNotificationReceivedListener(_notification => {
      // App is open — notification banner shows automatically
    });

    // Handle tap on notification when app is in BACKGROUND or FOREGROUND
    responseListener.current = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);

    // Handle tap on notification when app was KILLED / COLD STARTED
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
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
        </Stack>
        <NotificationHandler />
        <UpdateModal />
      </AuthProvider>
    </ErrorBoundary>
  );
}
