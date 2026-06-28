import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Plus, User } from 'lucide-react-native';

type BottomNavBarProps = {
  activeTab?: 'home' | 'profile' | 'none';
  onHomePress: () => void;
  onComposePress: () => void;
  onProfilePress: () => void;
};

export default function BottomNavBar({ activeTab = 'home', onHomePress, onComposePress, onProfilePress }: BottomNavBarProps) {
  const insets = useSafeAreaInsets();
  // On Android with gesture nav, insets.bottom can be 0; add a minimum breathing room
  const bottomSpacing = Math.max(insets.bottom, 12);

  return (
    <View style={[styles.container, { bottom: bottomSpacing + 8 }]}>
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.navItem} onPress={onHomePress}>
          <Home size={22} color={activeTab === 'home' ? '#0f172a' : '#94a3b8'} />
          <Text style={[styles.navText, activeTab === 'home' && styles.navTextActive]}>Feed</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.composeBtn} onPress={onComposePress}>
          <Plus size={26} color="#fff" />
        </TouchableOpacity>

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
    width: '82%',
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
  navText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94a3b8',
  },
  navTextActive: {
    color: '#0f172a',
  },
  composeBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
});
