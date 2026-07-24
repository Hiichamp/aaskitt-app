import React, { useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, StyleSheet, TouchableWithoutFeedback, Keyboard, ActivityIndicator } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

// Safe avatar component that won't crash if SVG fails to load
const SafeAvatar = ({ name, size = 72 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

export default function NameModal() {
  const { showNameModal, setShowNameModal, saveNickname, nickname, joinedAt } = useAuth();
  const [name, setName] = useState(nickname || '');
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  React.useEffect(() => {
    if (showNameModal) {
      setName(nickname || '');
      setIsEditing(!nickname);
    }
  }, [showNameModal, nickname]);

  const handleContinue = async () => {
    if (!name.trim()) return;
    setLoading(true);
    await saveNickname(name.trim());
    setLoading(false);
  };

  return (
    <Modal visible={showNameModal} transparent animationType="fade">
      <TouchableWithoutFeedback onPress={() => { setShowNameModal(false); Keyboard.dismiss(); }}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'} 
          style={styles.overlay}
        >
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={styles.modalContainer}>
              {!isEditing && nickname ? (
                <>
                  <View style={styles.profileAvatar}>
                    <SafeAvatar name={nickname} size={72} />
                  </View>
                  <Text style={styles.profileName}>{nickname}</Text>
                  <Text style={styles.profileJoin}>Joined {joinedAt || 'Recently'}</Text>
                  
                  <TouchableOpacity style={styles.button} onPress={() => setShowNameModal(false)}>
                    <Text style={styles.buttonText}>Close</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.emoji}>👻</Text>
                  <Text style={styles.title}>{nickname ? 'Update Profile' : 'Choose a Name'}</Text>
                  <Text style={styles.subtitle}>{nickname ? 'Enter a new anonymous nickname.' : 'Pick an anonymous nickname to join the conversation.'}</Text>
                  
                  <TextInput
                    // @ts-ignore
                    style={[styles.input, { outlineStyle: 'none' }]}
                    placeholder="e.g. Ashwin, Ghost"
                    placeholderTextColor="#94a3b8"
                    maxLength={20}
                    value={name}
                    onChangeText={setName}
                    autoFocus
                  />

                  <TouchableOpacity style={styles.button} onPress={handleContinue} disabled={loading || !name.trim()}>
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.buttonText}>{nickname ? 'Update' : 'Continue'}</Text>
                    )}
                  </TouchableOpacity>

                  {nickname && (
                    <TouchableOpacity style={styles.cancelButton} onPress={() => setIsEditing(false)}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContainer: { backgroundColor: '#fff', borderRadius: 24, padding: 30, width: '100%', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 },
  emoji: { fontSize: 40, marginBottom: 15 },
  title: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#4b5563', textAlign: 'center', marginBottom: 25, lineHeight: 20 },
  profileAvatar: { width: 72, height: 72, borderRadius: 36, overflow: 'hidden', marginBottom: 16, backgroundColor: '#f8fafc' },
  profileName: { fontSize: 26, fontWeight: '900', color: '#0f172a', marginBottom: 6, letterSpacing: -0.5 },
  profileJoin: { fontSize: 13, color: '#64748b', fontWeight: '700', marginBottom: 32 },
  input: { width: '100%', backgroundColor: '#f8fafc', borderRadius: 16, padding: 18, fontSize: 16, color: '#0f172a', marginBottom: 20, fontWeight: '600', borderWidth: 1, borderColor: '#e2e8f0' },
  button: { width: '100%', backgroundColor: '#0f172a', borderRadius: 16, padding: 16, alignItems: 'center', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  cancelButton: { marginTop: 16, paddingVertical: 8 },
  cancelText: { color: '#64748b', fontSize: 15, fontWeight: '700' }
});
