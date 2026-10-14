import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
  Alert, Animated, Image, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ChevronLeft, Users, FileText, CheckCircle, Tag, X, Plus,
  Camera, TrendingUp, BadgeDollarSign, Star, Zap, Share2,
} from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { API_URL } from '../../constants/config';

// ─── Group DP upload via backend ─────────────────────────────────────────────
async function uploadGroupDp(base64: string, apiUrl: string): Promise<string> {
  const res = await fetch(`${apiUrl}/groups/upload-dp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base64: `data:image/jpeg;base64,${base64}` }),
  });
  const data = await res.json();
  if (!data.url) throw new Error('Upload failed');
  return data.url;
}

export default function CreateGroupScreen() {
  const router = useRouter();
  const { anonymousId, nickname, requireName, expoPushToken, location } = useAuth();

  const [dp, setDp] = useState<string | null>(null);      // local uri
  const [dpBase64, setDpBase64] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [rules, setRules] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);
  const [createdGroup, setCreatedGroup] = useState<any>(null);

  const checkAnim = useRef(new Animated.Value(0)).current;

  // ── Pick group DP ───────────────────────────────────────────────────────────
  const pickDP = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo access to set a group picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setDp(result.assets[0].uri);
      setDpBase64(result.assets[0].base64 || null);
    }
  };

  // ── Create group ────────────────────────────────────────────────────────────
  const handleCreate = async () => {
    requireName(async () => {
      if (!name.trim()) {
        Alert.alert('Group name required', 'Please enter a name for your group.');
        return;
      }
      setLoading(true);
      try {
        // Upload DP to Cloudinary via backend if selected
        let dpUrl: string | null = null;
        if (dpBase64) {
          try {
            dpUrl = await uploadGroupDp(dpBase64, API_URL);
          } catch {
            // non-blocking — continue without DP
          }
        }

        const res = await fetch(`${API_URL}/groups`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creatorId: anonymousId,
            creatorNickname: nickname,
            name: name.trim(),
            rules: rules.trim(),
            tags,
            dp: dpUrl,
            latitude: location?.latitude,
            longitude: location?.longitude,
            expoPushToken: expoPushToken || undefined,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setCreatedGroup(data);
          setCreated(true);
          Animated.spring(checkAnim, {
            toValue: 1, useNativeDriver: true, tension: 50, friction: 6,
          }).start();
        } else {
          Alert.alert('Error', data.error || 'Failed to create group.');
        }
      } catch {
        Alert.alert('Error', 'Network error. Please try again.');
      } finally {
        setLoading(false);
      }
    });
  };

  // ── Success screen ──────────────────────────────────────────────────────────
  if (created && createdGroup) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.successScreen} showsVerticalScrollIndicator={false}>
          <Animated.View style={[styles.successIconWrap, { transform: [{ scale: checkAnim }], opacity: checkAnim }]}>
            {createdGroup.dp
              ? <Image source={{ uri: createdGroup.dp }} style={styles.successDp} />
              : (
                <View style={styles.successDpFallback}>
                  <Text style={styles.successDpLetter}>{createdGroup.name.charAt(0).toUpperCase()}</Text>
                </View>
              )
            }
            <View style={styles.successCheck}>
              <CheckCircle size={26} color="#fff" fill="#22c55e" />
            </View>
          </Animated.View>

          <Text style={styles.successTitle}>Group Created! 🎉</Text>
          <Text style={styles.successGroupName}>{createdGroup.name}</Text>
          <Text style={styles.successSub}>You are the Admin of this group.</Text>

          {/* Share Community Link Box */}
          <View style={styles.shareBox}>
            <Text style={styles.shareLabel}>COMMUNITY LINK</Text>
            <View style={styles.shareLinkRow}>
              <Text style={styles.shareLinkText} numberOfLines={1}>
                {`https://aaskitt.com/community/${createdGroup.slug || createdGroup._id}`}
              </Text>
              <TouchableOpacity
                style={styles.shareActionBtn}
                onPress={async () => {
                  const url = `https://aaskitt.com/community/${createdGroup.slug || createdGroup._id}`;
                  const msg = `Join "${createdGroup.name}" on Aaskitt!\n\n${url}`;
                  if (Platform.OS === 'web') {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      await navigator.clipboard.writeText(url);
                      Alert.alert('Link Copied', 'Community link copied to clipboard!');
                      return;
                    }
                  }
                  try {
                    await Share.share({
                      title: `Join ${createdGroup.name} on Aaskitt`,
                      message: msg,
                      url,
                    });
                  } catch {}
                }}
                activeOpacity={0.8}
              >
                <Share2 size={14} color="#0f172a" />
                <Text style={styles.shareActionBtnText}>Share</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.shareHint}>Anyone with this link can join directly</Text>
          </View>

          <TouchableOpacity
            style={styles.enterBtn}
            onPress={() => router.replace(`/community/${createdGroup.slug || createdGroup._id}`)}
          >
            <Text style={styles.enterBtnText}>Enter Group →</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Create form ─────────────────────────────────────────────────────────────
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

          {/* ── Group DP Picker ── */}
          <View style={styles.dpSection}>
            <TouchableOpacity style={styles.dpCircle} onPress={pickDP} activeOpacity={0.8}>
              {dp
                ? <Image source={{ uri: dp }} style={styles.dpImage} />
                : (
                  <View style={styles.dpPlaceholder}>
                    <Camera size={28} color="#94a3b8" />
                    <Text style={styles.dpPlaceholderText}>Add Photo</Text>
                  </View>
                )
              }
              <View style={styles.dpEditBadge}>
                <Camera size={12} color="#fff" />
              </View>
            </TouchableOpacity>
            <Text style={styles.dpHint}>Group picture</Text>
          </View>

          {/* ── Group Name ── */}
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

          {/* ── Rules ── */}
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

          {/* ── Tags ── */}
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
                  if (t && !tags.includes(t) && tags.length < 10) setTags([...tags, t]);
                  setTagInput('');
                }}
              />
              <TouchableOpacity
                style={[styles.tagAddBtn, (!tagInput.trim() || tags.length >= 10) && { opacity: 0.35 }]}
                disabled={!tagInput.trim() || tags.length >= 10}
                onPress={() => {
                  const t = tagInput.trim();
                  if (t && !tags.includes(t) && tags.length < 10) setTags([...tags, t]);
                  setTagInput('');
                }}
              >
                <Plus size={18} color="#fff" />
              </TouchableOpacity>
            </View>
            {tags.length > 0 && (
              <View style={styles.tagsWrap}>
                {tags.map(t => (
                  <TouchableOpacity key={t} style={styles.tagChip} onPress={() => setTags(tags.filter(x => x !== t))}>
                    <Text style={styles.tagChipText}># {t}</Text>
                    <X size={11} color="#16a34a" />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* ── Admin info card ── */}
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrap}>
                <Star size={18} color="#b45309" fill="#fde68a" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>👑 You'll be the Admin</Text>
                <Text style={styles.infoText}>
                  As the group admin, you control everything — approve posts, remove members, set rules and
                  keep your community safe and thriving.
                </Text>
              </View>
            </View>
          </View>

          {/* ── Monetization card ── */}
          <View style={styles.monetCard}>
            <View style={styles.monetHeader}>
              <Zap size={20} color="#7c3aed" fill="#ede9fe" />
              <Text style={styles.monetTitle}>Monetization Ready 💰</Text>
            </View>
            <Text style={styles.monetDesc}>
              Grow your group to <Text style={styles.monetHighlight}>1,000 members</Text> to unlock creator earnings, paid memberships, and brand sponsorships!
            </Text>
            <View style={styles.monetMilestone}>
              <Text style={styles.monetMilestoneText}>⚡ Unlock at 1k members</Text>
            </View>
          </View>

          {/* ── Create button ── */}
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
    maxWidth: 680, width: '100%', alignSelf: 'center',
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },

  form: { padding: 20, gap: 24, paddingBottom: 120, maxWidth: 680, width: '100%', alignSelf: 'center' },

  // ── DP Picker ──
  dpSection: { alignItems: 'center', paddingVertical: 8 },
  dpCircle: {
    width: 96, height: 96, borderRadius: 48,
    overflow: 'hidden', position: 'relative',
  },
  dpImage: { width: 96, height: 96, borderRadius: 48 },
  dpPlaceholder: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: '#f1f5f9', borderWidth: 2, borderColor: '#e2e8f0',
    borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', gap: 4,
  },
  dpPlaceholderText: { fontSize: 11, color: '#94a3b8', fontWeight: '600' },
  dpEditBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#f8fafc',
  },
  dpHint: { fontSize: 12, color: '#94a3b8', marginTop: 6, fontWeight: '500' },

  // ── Fields ──
  fieldBlock: { gap: 8 },
  fieldLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fieldLabelText: { fontSize: 14, fontWeight: '700', color: '#334155' },
  optional: { fontWeight: '500', color: '#94a3b8' },

  input: {
    backgroundColor: '#fff', borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 15, color: '#0f172a',
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  inputMulti: { height: 100, paddingTop: 14 },
  charCount: { fontSize: 11, color: '#94a3b8', textAlign: 'right' },

  // ── Tags ──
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

  // ── Admin info card ──
  infoCard: {
    backgroundColor: '#fefce8', borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: '#fde68a',
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  infoIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#fde68a', justifyContent: 'center', alignItems: 'center',
  },
  infoTitle: { fontSize: 14, fontWeight: '800', color: '#78350f', marginBottom: 4 },
  infoText: { fontSize: 13, color: '#92400e', lineHeight: 19 },

  // ── Monetization card ──
  monetCard: {
    backgroundColor: '#faf5ff', borderRadius: 16, padding: 18,
    borderWidth: 1, borderColor: '#e9d5ff', gap: 10,
  },
  monetHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  monetTitle: { fontSize: 15, fontWeight: '800', color: '#5b21b6' },
  monetDesc: { fontSize: 13, color: '#6d28d9', lineHeight: 20 },
  monetHighlight: { fontWeight: '800', color: '#7c3aed' },
  monetMilestone: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#ede9fe', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  monetMilestoneText: { fontSize: 12, fontWeight: '700', color: '#7c3aed' },

  // ── Create button ──
  createBtn: {
    backgroundColor: '#0f172a', borderRadius: 16, paddingVertical: 16, alignItems: 'center',
    shadowColor: '#0f172a', shadowOpacity: 0.2, shadowRadius: 10, elevation: 4,
  },
  createBtnDisabled: { opacity: 0.45 },
  createBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  // ── Success screen ──
  successScreen: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  successIconWrap: { position: 'relative', marginBottom: 8 },
  successDp: { width: 88, height: 88, borderRadius: 44 },
  successDpFallback: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
  },
  successDpLetter: { color: '#fff', fontSize: 36, fontWeight: '900' },
  successCheck: {
    position: 'absolute', bottom: -4, right: -4,
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#22c55e', justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#f8fafc',
  },
  successTitle: { fontSize: 26, fontWeight: '900', color: '#0f172a', letterSpacing: -0.5 },
  successGroupName: { fontSize: 18, fontWeight: '700', color: '#334155' },
  successSub: { fontSize: 14, color: '#64748b', textAlign: 'center' },

  shareBox: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 18,
    width: '100%',
    marginTop: 14,
    gap: 8,
  },
  shareLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '700',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  shareLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  shareLinkText: {
    flex: 1,
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  shareActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  shareActionBtnText: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '800',
  },
  shareHint: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    marginTop: 2,
  },

  enterBtn: {
    backgroundColor: '#0f172a', borderRadius: 20,
    paddingHorizontal: 32, paddingVertical: 14, marginTop: 8,
  },
  enterBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
