import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Modal, Platform } from 'react-native';
import { APP_VERSION, API_URL } from '../constants/config';
import { ArrowDownToLine } from 'lucide-react-native';

export default function UpdateModal() {
  // Web browser users should never see the mobile Play Store update modal
  if (Platform.OS === 'web') {
    return null;
  }

  const [updateRequired, setUpdateRequired] = useState(false);
  const [playStoreUrl, setPlayStoreUrl] = useState('https://play.google.com/store/apps/details?id=com.aaskitt.original');

  useEffect(() => {
    checkVersion();
  }, []);

  const checkVersion = async () => {
    try {
      const res = await fetch(`${API_URL}/config`);
      const data = await res.json();

      const minVersion = data.minRequiredVersion || '1.0.0';
      if (data.playStoreUrl && data.playStoreUrl !== '') {
        setPlayStoreUrl(data.playStoreUrl);
      }

      if (isVersionOlder(APP_VERSION, minVersion)) {
        setUpdateRequired(true);
      }
    } catch (err) {
      console.log('Update check failed:', err);
    }
  };

  const isVersionOlder = (current: string, required: string) => {
    const v1 = current.split('.').map(Number);
    const v2 = required.split('.').map(Number);
    for (let i = 0; i < Math.max(v1.length, v2.length); i++) {
      const num1 = v1[i] || 0;
      const num2 = v2[i] || 0;
      if (num1 < num2) return true;
      if (num1 > num2) return false;
    }
    return false;
  };

  const handleUpdate = () => {
    Linking.openURL(playStoreUrl).catch(() => {
      alert("Could not open Play Store. Please update manually from the Play Store.");
    });
  };

  if (!updateRequired) return null;

  return (
    <Modal visible={true} transparent={true} animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <ArrowDownToLine size={28} color="#0f172a" />
          </View>
          <Text style={styles.title}>Update Required</Text>
          <Text style={styles.subtitle}>
            A new, improved version of Aaskitt is available. Please update to continue using the app.
          </Text>

          <TouchableOpacity style={styles.updateBtn} onPress={handleUpdate}>
            <Text style={styles.updateBtnText}>Update Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 22,
  },
  updateBtn: {
    backgroundColor: '#0f172a',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 100,
    width: '100%',
  },
  updateBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  }
});
