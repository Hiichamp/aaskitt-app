import React, { useState, forwardRef, useImperativeHandle } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, LayoutAnimation, Platform, UIManager } from 'react-native';

// Enable LayoutAnimation on Android (required to prevent crash)
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const ComposeBox = forwardRef(({ onPostCreated }: { onPostCreated: (post: any) => void }, ref) => {
  const { requireName, anonymousId, nickname, location } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [content, setContent] = useState('');
  const [posting, setPosting] = useState(false);

  useImperativeHandle(ref, () => ({
    expand: () => {
      handleExpand();
    }
  }));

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
      // Use pre-fetched location from context or Delhi fallback if GPS is not available yet
      const latitude = location?.latitude || 28.6139;
      const longitude = location?.longitude || 77.2090;

      const res = await api.createPost({
        anonymousId,
        nickname,
        content: content.trim(),
        latitude,
        longitude
      });
      onPostCreated(res);
      handleCancel();
    } catch (err) {
      console.error(err);
      alert('Post failed. Please try again.');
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
        placeholder="Ask or say anything..."
        placeholderTextColor="#9ca3af"
        multiline
        autoFocus
        // @ts-ignore
        style={[styles.input, { outlineStyle: 'none' }]}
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
});

const styles = StyleSheet.create({
  collapsedCard: { backgroundColor: '#fff', padding: 18, borderRadius: 20, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2, marginBottom: 16, borderWidth: 1, borderColor: '#f3f4f6' },
  collapsedText: { color: '#94a3b8', fontSize: 16, fontWeight: '500' },
  expandedCard: { backgroundColor: '#fff', padding: 18, borderRadius: 20, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4, marginBottom: 16, borderWidth: 1, borderColor: '#f3f4f6' },
  input: { fontSize: 18, color: '#1e293b', minHeight: 100, textAlignVertical: 'top', marginBottom: 16, fontWeight: '400' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 16 },
  footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cancelText: { color: '#6b7280', fontSize: 14, fontWeight: '600' },
  badge: { backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  badgeText: { fontSize: 9, fontWeight: '800', color: '#4b5563', letterSpacing: 0.5 },
  postBtn: { backgroundColor: '#000', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  postBtnDisabled: { backgroundColor: '#d1d5db' },
  postBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' }
});

export default ComposeBox;
