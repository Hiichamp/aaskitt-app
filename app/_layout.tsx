import React, { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import { AuthProvider } from '../contexts/AuthContext';
import { View, Text, LogBox } from 'react-native';
import * as Notifications from 'expo-notifications';
import UpdateModal from '../components/UpdateModal';
import { configureGoogleSignIn } from '../services/googleAuth';

// Initialize Google Sign-In as early as possible
configureGoogleSignIn();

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
    // Handle notification received while app is OPEN (foreground)
    notifListener.current = Notifications.addNotificationReceivedListener(_notification => {
      // App is open — notification banner shows automatically, no action needed
    });

    // Handle tap on notification — works when app is CLOSED, BACKGROUND, or FOREGROUND
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      try {
        const data = response.notification.request.content.data as any;
        if (data?.postId) {
          // Small delay to let the app/router fully initialize before navigating
          setTimeout(() => {
            router.push(`/post/${data.postId}`);
          }, 300);
        }
      } catch (err) {
        console.warn('Notification navigation error:', err);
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
