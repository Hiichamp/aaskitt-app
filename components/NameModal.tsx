import React, { useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, StyleSheet, TouchableWithoutFeedback, Keyboard } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

export default function NameModal() {
  const { showNameModal, setShowNameModal, saveNickname } = useAuth();
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleContinue = async () => {
    if (!name.trim()) return;
    setLoading(true);
    await saveNickname(name.trim());
    setLoading(false);
  };

  return (
    <Modal visible={showNameModal} transparent animationType="fade">
      <TouchableWithoutFeedback onPress={() => { setShowNameModal(false); Keyboard.dismiss(); }}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContainer}>
              <Text style={styles.emoji}>👻</Text>
              <Text style={styles.title}>Choose a Name</Text>
              <Text style={styles.subtitle}>Pick an anonymous nickname to join the conversation.</Text>
              
              <TextInput
                style={styles.input}
                placeholder="e.g. Ashwin, Ghost"
                placeholderTextColor="#9ca3af"
                maxLength={20}
                value={name}
                onChangeText={setName}
                autoFocus
              />

              <TouchableOpacity style={styles.button} onPress={handleContinue} disabled={loading || !name.trim()}>
                <Text style={styles.buttonText}>{loading ? 'Saving...' : 'Continue'}</Text>
              </TouchableOpacity>
            </KeyboardAvoidingView>
          </TouchableWithoutFeedback>
        </View>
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
  input: { width: '100%', backgroundColor: '#f3f4f6', borderRadius: 12, padding: 16, fontSize: 16, color: '#111827', marginBottom: 20, fontWeight: '600' },
  button: { width: '100%', backgroundColor: '#000', borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' }
});
