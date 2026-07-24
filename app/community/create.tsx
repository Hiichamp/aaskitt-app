import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert, Animated
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Users, FileText, CheckCircle, Tag, X, Plus } from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { API_URL } from '../../constants/config';

export default function CreateGroupScreen() {
  const router = useRouter();
  const { anonymousId, nickname, requireName, expoPushToken } = useAuth();

  const [name, setName] = useState('');
  const [rules, setRules] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);
  const [createdGroup, setCreatedGroup] = useState<any>(null);

  const checkAnim = useRef(new Animated.Value(0)).current;

  const handleCreate = async () => {
    if (!nickname) {
      requireName(() => handleCreate());
      return;
    }
    if (!name.trim()) {
      Alert.alert('Group name required', 'Please enter a name for your group.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/groups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: anonymousId,
          creatorNickname: nickname,
          name: name.trim(),
          rules: rules.trim(),
          tags,
          expoPushToken: expoPushToken || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCreatedGroup(data);
        setCreated(true);
        Animated.spring(checkAnim, { toValue: 1, useNativeDriver: true, tension: 50, friction: 6 }).start();
      } else {
        Alert.alert('Error', data.error || 'Failed to create group.');
      }
    } catch {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (created && createdGroup) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.successScreen}>
          <Animated.View style={[styles.successIcon, {
            transform: [{ scale: checkAnim }],
            opacity: checkAnim,
          }]}>
            <CheckCircle size={64} color="#22c55e" />
          </Animated.View>
          <Text style={styles.successTitle}>Group Created! 🎉</Text>
          <Text style={styles.successGroupName}>{createdGroup.name}</Text>
          <Text style={styles.successSub}>You are the moderator of this group.</Text>

          <View style={styles.inviteBox}>
            <Text style={styles.inviteLabel}>Invite Code</Text>
            <Text style={styles.inviteCode}>{createdGroup.inviteCode}</Text>
            <Text style={styles.inviteHint}>Share this code with others to join your group</Text>
          </View>

          <TouchableOpacity
            style={styles.enterBtn}
            onPress={() => router.replace(`/community/${createdGroup._id}`)}
          >
            <Text style={styles.enterBtnText}>Enter Group →</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Group</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Group Name */}
          <View style={styles.fieldBlock}>
            <View style={styles.fieldLabel}>
              <Users size={16} color="#64748b" />
              <Text style={styles.fieldLabelText}>Group Name</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="e.g. BITS CSE 2026, Physics Nerds..."
              placeholderTextColor="#94a3b8"
              value={name}
              onChangeText={setName}
              maxLength={60}
              autoFocus
            />
            <Text style={styles.charCount}>{name.length}/60</Text>
          </View>

          {/* Rules */}
          <View style={styles.fieldBlock}>
            <View style={styles.fieldLabel}>
              <FileText size={16} color="#64748b" />
              <Text style={styles.fieldLabelText}>Group Rules <Text style={styles.optional}>(optional)</Text></Text>
            </View>
            <TextInput
              style={[styles.input, styles.inputMulti]}
              placeholder="Set rules for your group e.g. No spam, no promotions..."
              placeholderTextColor="#94a3b8"
              value={rules}
              onChangeText={setRules}
              maxLength={500}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
            <Text style={styles.charCount}>{rules.length}/500</Text>
          </View>

          {/* Tags */}
          <View style={styles.fieldBlock}>
            <View style={styles.fieldLabel}>
              <Tag size={16} color="#64748b" />
              <Text style={styles.fieldLabelText}>Post Tags <Text style={styles.optional}>(optional)</Text></Text>
            </View>
            <Text style={styles.tagHint}>If you add tags, members must select one before posting.</Text>
            <View style={styles.tagInputRow}>
              <TextInput
                style={styles.tagInput}
                placeholder="Add a tag..."
                placeholderTextColor="#94a3b8"
                value={tagInput}
                onChangeText={setTagInput}
                maxLength={20}
                returnKeyType="done"
                onSubmitEditing={() => {
                  const t = tagInput.trim();
                  if (t && !tags.includes(t) && tags.length < 10) {
                    setTags([...tags, t]);
                  }
                  setTagInput('');
                }}
              />
              <TouchableOpacity
                style={[styles.tagAddBtn, (!tagInput.trim() || tags.length >= 10) && { opacity: 0.35 }]}
                disabled={!tagInput.trim() || tags.length >= 10}
                onPress={() => {
                  const t = tagInput.trim();
                  if (t && !tags.includes(t) && tags.length < 10) {
                    setTags([...tags, t]);
                  }
                  setTagInput('');
                }}
              >
                <Plus size={18} color="#fff" />
              </TouchableOpacity>
            </View>
            {tags.length > 0 && (
              <View style={styles.tagsWrap}>
                {tags.map(t => (
                  <TouchableOpacity
                    key={t} style={styles.tagChip}
                    onPress={() => setTags(tags.filter(x => x !== t))}
                  >
                    <Text style={styles.tagChipText}># {t}</Text>
                    <X size={11} color="#16a34a" />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Info card */}
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>👑 You'll be the Moderator</Text>
            <Text style={styles.infoText}>As mod, you can delete messages and ban members who break the rules.</Text>
          </View>

          <TouchableOpacity
            style={[styles.createBtn, (!name.trim() || loading) && styles.createBtnDisabled]}
            onPress={handleCreate}
            disabled={!name.trim() || loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.createBtnText}>Create Group</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },

  form: { padding: 20, gap: 24, paddingBottom: 120 },

  fieldBlock: { gap: 8 },
  fieldLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fieldLabelText: { fontSize: 14, fontWeight: '700', color: '#334155' },
  optional: { fontWeight: '500', color: '#94a3b8' },

  input: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  inputMulti: { height: 100, paddingTop: 14 },
  charCount: { fontSize: 11, color: '#94a3b8', textAlign: 'right' },

  tagHint: { fontSize: 12, color: '#64748b', marginBottom: 6 },
  tagInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  tagInput: {
    flex: 1, backgroundColor: '#fff', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#0f172a',
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  tagAddBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
  },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  tagChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#f0fdf4', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1, borderColor: '#bbf7d0',
  },
  tagChipText: { fontSize: 12, fontWeight: '700', color: '#16a34a' },

  infoCard: {
    backgroundColor: '#fefce8',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#fde68a',
    gap: 4,
  },
  infoTitle: { fontSize: 14, fontWeight: '800', color: '#78350f' },
  infoText: { fontSize: 13, color: '#92400e', lineHeight: 18 },

  createBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  createBtnDisabled: { opacity: 0.45 },
  createBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  // Success screen
  successScreen: {
    flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12,
  },
  successIcon: { marginBottom: 8 },
  successTitle: { fontSize: 26, fontWeight: '900', color: '#0f172a', letterSpacing: -0.5 },
  successGroupName: { fontSize: 18, fontWeight: '700', color: '#334155' },
  successSub: { fontSize: 14, color: '#64748b', textAlign: 'center' },

  inviteBox: {
    backgroundColor: '#0f172a', borderRadius: 20, padding: 20,
    alignItems: 'center', width: '100%', marginTop: 12, gap: 6,
  },
  inviteLabel: { fontSize: 12, color: 'rgba(255,255,255,0.6)', fontWeight: '700', letterSpacing: 1 },
  inviteCode: { fontSize: 28, fontWeight: '900', color: '#fff', letterSpacing: 4 },
  inviteHint: { fontSize: 12, color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginTop: 4 },

  enterBtn: {
    backgroundColor: '#0f172a', borderRadius: 20,
    paddingHorizontal: 32, paddingVertical: 14, marginTop: 8,
  },
  enterBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
