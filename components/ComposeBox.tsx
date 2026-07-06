import React, { useState, forwardRef, useImperativeHandle } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  LayoutAnimation, Platform, UIManager, Dimensions,
} from 'react-native';
import { MapPin, Send, X } from 'lucide-react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

const LOCATIONS = [
  { name: 'Ashoknagar',     lat: 17.3850, lng: 78.5280 },
  { name: 'Padmarao Nagar', lat: 17.3900, lng: 78.5100 },
  { name: 'Dilshuknagar',   lat: 17.3690, lng: 78.5280 },
  { name: 'Ameerpet',       lat: 17.4375, lng: 78.4483 },
  { name: 'Hi-tech City',   lat: 17.4435, lng: 78.3772 },
  { name: 'Gachibowli',     lat: 17.4401, lng: 78.3489 },
];

const { width } = Dimensions.get('window');
// 2 columns, accounting for card padding (18*2) and gap (10)
const PILL_WIDTH = (width - 36 - 36 - 10) / 2;

const ComposeBox = forwardRef(({ onPostCreated }: { onPostCreated: (post: any) => void }, ref) => {
  const { requireName, anonymousId, nickname, location } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [content, setContent] = useState('');
  const [posting, setPosting] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<typeof LOCATIONS[0] | null>(null);
  const [locationError, setLocationError] = useState(false);

  useImperativeHandle(ref, () => ({ expand: handleExpand }));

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
    setSelectedLocation(null);
    setLocationError(false);
  };

  const handlePost = async () => {
    if (!content.trim()) return;
    if (!selectedLocation) { setLocationError(true); return; }
    setLocationError(false);
    
    setPosting(true);
    try {
      const res = await api.createPost({
        anonymousId,
        nickname,
        content: content.trim(),
        latitude: location ? location.latitude : selectedLocation.lat,
        longitude: location ? location.longitude : selectedLocation.lng,
        locationName: selectedLocation.name,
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

  /* ─── Collapsed state ─── */
  if (!expanded) {
    return (
      <TouchableOpacity activeOpacity={0.85} style={styles.collapsedCard} onPress={handleExpand}>
        <View style={styles.collapsedInner}>
          <View style={styles.collapsedAvatar}>
            <Text style={styles.collapsedAvatarText}>{(nickname || 'A').charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.collapsedText}>What's on your mind?</Text>
        </View>
        <View style={styles.collapsedPostBtn}>
          <Text style={styles.collapsedPostBtnText}>Post</Text>
        </View>
      </TouchableOpacity>
    );
  }

  /* ─── Expanded state ─── */
  return (
    <View style={styles.expandedCard}>

      {/* Header row */}
      <View style={styles.expandedHeader}>
        <View style={styles.expandedAvatar}>
          <Text style={styles.expandedAvatarText}>{(nickname || 'A').charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.expandedHeaderInfo}>
          <Text style={styles.expandedNickname}>{nickname || 'Anonymous'}</Text>
          <View style={styles.publicBadge}>
            <Text style={styles.publicBadgeText}>🌍 Public</Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleCancel} style={styles.closeBtn}>
          <X size={18} color="#94a3b8" />
        </TouchableOpacity>
      </View>

      {/* Text input */}
      <TextInput
        placeholder="Ask or say anything..."
        placeholderTextColor="#94a3b8"
        multiline
        autoFocus
        // @ts-ignore
        style={[styles.input, { outlineStyle: 'none' }]}
        value={content}
        onChangeText={setContent}
        maxLength={1000}
      />

      {/* Character count */}
      <Text style={styles.charCount}>{content.length}/1000</Text>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Location picker */}
      <View style={styles.locationSection}>
        <View style={styles.locationHeader}>
          <MapPin size={14} color={locationError ? '#ef4444' : '#475569'} />
          <Text style={[styles.locationTitle, locationError && styles.locationTitleError]}>
            Choose your area <Text style={styles.requiredStar}>*</Text>
          </Text>
          {selectedLocation && (
            <View style={styles.selectedBadge}>
              <Text style={styles.selectedBadgeText}>✓ {selectedLocation.name}</Text>
            </View>
          )}
        </View>

        {/* 2-column grid of location pills */}
        <View style={styles.locationGrid}>
          {LOCATIONS.map((loc) => {
            const isActive = selectedLocation?.name === loc.name;
            return (
              <TouchableOpacity
                key={loc.name}
                activeOpacity={0.75}
                style={[styles.locationPill, { width: PILL_WIDTH }, isActive && styles.locationPillActive]}
                onPress={() => { setSelectedLocation(loc); setLocationError(false); }}
              >
                <MapPin size={11} color={isActive ? '#fff' : '#64748b'} />
                <Text style={[styles.locationPillText, isActive && styles.locationPillTextActive]} numberOfLines={1}>
                  {loc.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {locationError && (
          <View style={styles.errorRow}>
            <Text style={styles.errorText}>Please select your area before posting.</Text>
          </View>
        )}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.postBtn, (!content.trim() || posting) && styles.postBtnDisabled]}
          onPress={handlePost}
          disabled={!content.trim() || posting}
          activeOpacity={0.85}
        >
          {posting ? (
            <Text style={styles.postBtnText}>Posting...</Text>
          ) : (
            <View style={styles.postBtnInner}>
              <Text style={styles.postBtnText}>Post</Text>
              <Send size={15} color="#fff" />
            </View>
          )}
        </TouchableOpacity>
      </View>

    </View>
  );
});

const styles = StyleSheet.create({
  /* ── Collapsed ── */
  collapsedCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  collapsedInner: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  collapsedAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' },
  collapsedAvatarText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  collapsedText: { color: '#94a3b8', fontSize: 15, fontWeight: '500', flex: 1 },
  collapsedPostBtn: { backgroundColor: '#0f172a', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 },
  collapsedPostBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  /* ── Expanded card ── */
  expandedCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },

  /* ── Header ── */
  expandedHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  expandedAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' },
  expandedAvatarText: { color: '#fff', fontSize: 17, fontWeight: '900' },
  expandedHeaderInfo: { flex: 1 },
  expandedNickname: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  publicBadge: { backgroundColor: '#f0fdf4', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start', marginTop: 3 },
  publicBadgeText: { fontSize: 10, fontWeight: '700', color: '#16a34a' },
  closeBtn: { padding: 6, backgroundColor: '#f8fafc', borderRadius: 20 },

  /* ── Input ── */
  input: {
    fontSize: 17,
    color: '#1e293b',
    lineHeight: 26,
    minHeight: 90,
    textAlignVertical: 'top',
    fontWeight: '400',
    marginBottom: 4,
  },
  charCount: { fontSize: 11, color: '#cbd5e1', fontWeight: '600', textAlign: 'right', marginBottom: 14 },
  divider: { height: 1, backgroundColor: '#f1f5f9', marginBottom: 14 },

  /* ── Location ── */
  locationSection: { marginBottom: 16 },
  locationHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  locationTitle: { fontSize: 12, fontWeight: '700', color: '#475569', letterSpacing: 0.3 },
  locationTitleError: { color: '#ef4444' },
  requiredStar: { color: '#ef4444' },
  selectedBadge: { marginLeft: 'auto', backgroundColor: '#f0fdf4', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  selectedBadgeText: { fontSize: 11, fontWeight: '700', color: '#16a34a' },

  locationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  locationPillActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  locationPillText: { fontSize: 13, fontWeight: '600', color: '#475569', flex: 1 },
  locationPillTextActive: { color: '#fff' },

  errorRow: { backgroundColor: '#fef2f2', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, marginTop: 6 },
  errorText: { fontSize: 12, color: '#ef4444', fontWeight: '600' },

  /* ── Footer ── */
  footer: { flexDirection: 'row', justifyContent: 'flex-end' },
  postBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 18,
  },
  postBtnDisabled: { backgroundColor: '#e2e8f0' },
  postBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  postBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});

export default ComposeBox;
