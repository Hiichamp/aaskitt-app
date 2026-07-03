import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, MessageSquare, User } from 'lucide-react-native';

type BottomNavBarProps = {
  activeTab?: 'home' | 'chats' | 'profile' | 'none';
  onHomePress: () => void;
  onComposePress: () => void;
  onProfilePress: () => void;
  onChatsPress: () => void;
  chatRequestCount?: number;
};

export default function BottomNavBar({
  activeTab = 'home',
  onHomePress,
  onChatsPress,
  onProfilePress,
  chatRequestCount = 0,
}: BottomNavBarProps) {
  const insets = useSafeAreaInsets();
  const bottomSpacing = Math.max(insets.bottom, 12);

  return (
    <View style={[styles.container, { bottom: bottomSpacing + 8 }]}>
      <View style={styles.navBar}>
        {/* Feed */}
        <TouchableOpacity style={styles.navItem} onPress={onHomePress}>
          <Home size={22} color={activeTab === 'home' ? '#0f172a' : '#94a3b8'} />
          <Text style={[styles.navText, activeTab === 'home' && styles.navTextActive]}>Feed</Text>
        </TouchableOpacity>

        {/* Messages */}
        <TouchableOpacity style={styles.navItem} onPress={onChatsPress}>
          <View style={styles.iconWrap}>
            <MessageSquare size={22} color={activeTab === 'chats' ? '#0f172a' : '#94a3b8'} />
            {chatRequestCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{chatRequestCount > 9 ? '9+' : chatRequestCount}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.navText, activeTab === 'chats' && styles.navTextActive]}>Messages</Text>
        </TouchableOpacity>

        {/* Profile */}
        <TouchableOpacity style={styles.navItem} onPress={onProfilePress}>
          <User size={22} color={activeTab === 'profile' ? '#0f172a' : '#94a3b8'} />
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
    width: '88%',
    height: 68,
    borderRadius: 34,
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
    position: 'absolute', top: -4, right: -8,
    backgroundColor: '#ef4444', minWidth: 16, height: 16,
    borderRadius: 8, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#fff',
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  navText: { fontSize: 10, fontWeight: '700', color: '#94a3b8' },
  navTextActive: { color: '#0f172a' },
});
