import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text, Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShoppingBag, MessageSquare, User, Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

type BottomNavBarProps = {
  activeTab?: 'home' | 'shop' | 'community' | 'chats' | 'profile' | 'none';
  onHomePress?: () => void;
  onComposePress?: () => void;
  onProfilePress?: () => void;
  onChatsPress?: () => void;
  onCommunityPress?: () => void;
  chatRequestCount?: number;
};

export default function BottomNavBar({
  activeTab = 'community',
  onHomePress,
  onChatsPress,
  onProfilePress,
  onCommunityPress,
  chatRequestCount = 0,
}: BottomNavBarProps) {
  const router = useRouter();
  const { requireName, communityUnreadCount, resetCommunityUnreadCount, anonymousId, socket } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomSpacing = Math.max(insets.bottom, 12);
  const [isKeyboardVisible, setKeyboardVisible] = React.useState(false);
  const [internalMsgCount, setInternalMsgCount] = React.useState(0);

  React.useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardVisible(true)
    );
    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardVisible(false)
    );

    return () => {
      keyboardDidHideListener.remove();
      keyboardDidShowListener.remove();
    };
  }, []);

  React.useEffect(() => {
    if (!anonymousId) return;
    let isMounted = true;
    const fetchCounts = async () => {
      try {
        const reqs = await api.getChatRequests(anonymousId);
        if (isMounted && Array.isArray(reqs)) {
          setInternalMsgCount(reqs.length);
        }
      } catch {}
    };
    fetchCounts();

    if (socket) {
      const onUpdate = () => fetchCounts();
      socket.on('new_chat_request', onUpdate);
      socket.on('chat_request_accepted', onUpdate);
      socket.on('new_message', onUpdate);
      return () => {
        isMounted = false;
        socket.off('new_chat_request', onUpdate);
        socket.off('chat_request_accepted', onUpdate);
        socket.off('new_message', onUpdate);
      };
    }
    return () => {
      isMounted = false;
    };
  }, [anonymousId, socket]);

  if (isKeyboardVisible) return null;

  const handleHomePress = () => {
    if (onHomePress) {
      onHomePress();
    } else {
      router.push('/shop');
    }
  };

  const handleCommunityPress = () => {
    resetCommunityUnreadCount();
    if (onCommunityPress) {
      onCommunityPress();
    } else {
      router.push('/community');
    }
  };

  const handleChatsPress = () => {
    if (onChatsPress) {
      onChatsPress();
    } else {
      router.push('/chats');
    }
  };

  const handleProfilePress = () => {
    if (onProfilePress) {
      onProfilePress();
    } else {
      router.push('/profile');
    }
  };

  const effectiveMsgCount = chatRequestCount > 0 ? chatRequestCount : internalMsgCount;

  return (
    <View style={[styles.container, { bottom: bottomSpacing + 8 }]}>
      <View style={styles.navBar}>
        {/* 1. Community (First) */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={handleCommunityPress}
          activeOpacity={0.7}
        >
          <View style={styles.iconWrap}>
            <Users size={22} color={activeTab === 'community' ? '#0f172a' : '#94a3b8'} strokeWidth={activeTab === 'community' ? 2.4 : 2} />
            {communityUnreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{communityUnreadCount > 9 ? '9+' : communityUnreadCount}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.navText, activeTab === 'community' && styles.navTextActive]}>Community</Text>
        </TouchableOpacity>

        {/* 2. Shop (Second) */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={handleHomePress}
          activeOpacity={0.7}
        >
          <ShoppingBag size={22} color={(activeTab === 'home' || activeTab === 'shop') ? '#0f172a' : '#94a3b8'} strokeWidth={(activeTab === 'home' || activeTab === 'shop') ? 2.4 : 2} />
          <Text style={[styles.navText, (activeTab === 'home' || activeTab === 'shop') && styles.navTextActive]}>Shop</Text>
        </TouchableOpacity>

        {/* 3. Messages */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={handleChatsPress}
          activeOpacity={0.7}
        >
          <View style={styles.iconWrap}>
            <MessageSquare size={22} color={activeTab === 'chats' ? '#0f172a' : '#94a3b8'} strokeWidth={activeTab === 'chats' ? 2.4 : 2} />
            {effectiveMsgCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{effectiveMsgCount > 9 ? '9+' : effectiveMsgCount}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.navText, activeTab === 'chats' && styles.navTextActive]}>Messages</Text>
        </TouchableOpacity>

        {/* 4. Profile */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={handleProfilePress}
          activeOpacity={0.7}
        >
          <User size={22} color={activeTab === 'profile' ? '#0f172a' : '#94a3b8'} strokeWidth={activeTab === 'profile' ? 2.4 : 2} />
          <Text style={[styles.navText, activeTab === 'profile' && styles.navTextActive]}>Profile</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    width: '90%',
    maxWidth: 420,
    height: 66,
    borderRadius: 33,
    justifyContent: 'space-around',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconWrap: { position: 'relative' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#ef4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  navText: { fontSize: 10, fontWeight: '700', color: '#94a3b8' },
  navTextActive: { color: '#0f172a', fontWeight: '800' },
});
