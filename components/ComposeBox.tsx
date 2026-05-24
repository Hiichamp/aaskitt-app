import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, LayoutAnimation } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import * as Location from 'expo-location';

export default function ComposeBox({ onPostCreated }) {
  const { requireName, anonymousId, nickname } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [content, setContent] = useState('');
  const [posting, setPosting] = useState(false);

  const handleExpand = () => {
    requireName(() => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setExpanded(true);
    });
  };

  const handleCancel = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(false);
    setContent('');
  };

  const handlePost = async () => {
    if (!content.trim()) return;
    setPosting(true);
    try {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const res = await api.createPost({
        anonymousId,
        nickname,
        content: content.trim(),
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude
      });
      onPostCreated(res);
      handleCancel();
    } catch (err) {
      console.error(err);
      alert('Could not get location or post failed.');
    } finally {
      setPosting(false);
    }
  };

  if (!expanded) {
    return (
      <TouchableOpacity activeOpacity={0.9} style={styles.collapsedCard} onPress={handleExpand}>
        <Text style={styles.collapsedText}>[+] Ask or say anything...</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.expandedCard}>
      <TextInput
        style={styles.input}
        placeholder="Ask or say anything..."
        placeholderTextColor="#9ca3af"
        multiline
        autoFocus
        value={content}
        onChangeText={setContent}
        maxLength={1000}
      />
      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <TouchableOpacity onPress={handleCancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>POSTING AS {nickname?.toUpperCase()}</Text>
          </View>
        </View>
        <TouchableOpacity 
          style={[styles.postBtn, (!content.trim() || posting) && styles.postBtnDisabled]}
          onPress={handlePost}
          disabled={!content.trim() || posting}
        >
          <Text style={styles.postBtnText}>{posting ? '...' : 'Post ➤'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  collapsedCard: { backgroundColor: '#fff', padding: 16, borderRadius: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, marginBottom: 16 },
  collapsedText: { color: '#6b7280', fontSize: 16, fontWeight: '500' },
  expandedCard: { backgroundColor: '#fff', padding: 16, borderRadius: 16, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 12, elevation: 4, marginBottom: 16 },
  input: { fontSize: 18, color: '#111827', minHeight: 80, textAlignVertical: 'top', marginBottom: 16 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#f3f4f6', paddingTop: 12 },
  footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cancelText: { color: '#6b7280', fontSize: 14, fontWeight: '600' },
  badge: { backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  badgeText: { fontSize: 9, fontWeight: '800', color: '#4b5563', letterSpacing: 0.5 },
  postBtn: { backgroundColor: '#000', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  postBtnDisabled: { backgroundColor: '#d1d5db' },
  postBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' }
});
