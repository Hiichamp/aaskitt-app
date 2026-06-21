import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { Home, Plus, User } from 'lucide-react-native';

type BottomNavBarProps = {
  activeTab?: 'home' | 'profile' | 'none';
  onHomePress: () => void;
  onComposePress: () => void;
  onProfilePress: () => void;
};

export default function BottomNavBar({ activeTab = 'home', onHomePress, onComposePress, onProfilePress }: BottomNavBarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.navItem} onPress={onHomePress}>
          <Home size={24} color={activeTab === 'home' ? '#0f172a' : '#94a3b8'} />
          <Text style={[styles.navText, activeTab === 'home' && styles.navTextActive]}>Feed</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.composeBtn} onPress={onComposePress}>
          <Plus size={28} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={onProfilePress}>
          <User size={24} color={activeTab === 'profile' ? '#0f172a' : '#94a3b8'} />
          <Text style={[styles.navText, activeTab === 'profile' && styles.navTextActive]}>Profile</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    width: '85%',
    height: 72,
    borderRadius: 36,
    justifyContent: 'space-around',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    paddingBottom: 2,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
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
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -24, // Beautifully float the floating plus button symmetrically!
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  }
});
