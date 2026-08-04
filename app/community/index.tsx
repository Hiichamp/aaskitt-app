import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Plus, Users, ChevronRight, Shield, Tag, X, TrendingUp, Coins } from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { API_URL } from '../../constants/config';
import BottomNavBar from '../../components/BottomNavBar';

// ─── Join Confirmation Modal ──────────────────────────────────────────────────
function JoinModal({ group, onJoin, onDismiss }: { group: any; onJoin: () => void; onDismiss: () => void }) {
  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {/* Avatar */}
          {group.dp
            ? <Image source={{ uri: group.dp }} style={styles.modalAvatarImg} />
            : (
              <View style={styles.modalAvatar}>
                <Text style={styles.modalAvatarText}>{group.name.charAt(0).toUpperCase()}</Text>
              </View>
            )
          }

          <Text style={styles.modalGroupName}>{group.name}</Text>
          <Text style={styles.modalBy}>by {group.creatorNickname}</Text>

          {/* Tags */}
          {group.tags?.length > 0 && (
            <View style={styles.modalTagsRow}>
              {group.tags.map((t: string) => (
                <View key={t} style={styles.modalTag}>
                  <Text style={styles.modalTagText}># {t}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Rules preview */}
          {!!group.rules && (
            <View style={styles.modalRulesBox}>
              <Text style={styles.modalRulesLabel}>📋 Rules</Text>
              <Text style={styles.modalRulesText} numberOfLines={4}>{group.rules}</Text>
            </View>
          )}

          <View style={styles.modalBtns}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onDismiss}>
              <Text style={styles.cancelBtnText}>Not now</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.joinConfirmBtn} onPress={onJoin}>
              <Text style={styles.joinConfirmBtnText}>Join Group →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function CommunityIndexScreen() {
  const router = useRouter();
  const { anonymousId, nickname, requireName, expoPushToken } = useAuth();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingGroup, setPendingGroup] = useState<any>(null);  // group waiting for join confirm
  const [joining, setJoining] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/groups`);
      const data = await res.json();
      setGroups(Array.isArray(data) ? data : []);
    } catch { /* ignore */ }
    finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchGroups(); }, [fetchGroups]));

  const handleGroupPress = (item: any) => {
    const isMod = item.creatorId === anonymousId;
    const isMember = item.members?.some((m: any) => m.anonymousId === anonymousId);

    if (isMod || isMember) {
      // Already a member or mod — go straight in
      router.push(`/community/${item._id}`);
    } else {
      // Show join confirmation popup
      if (!nickname) {
        requireName(() => setPendingGroup(item));
      } else {
        setPendingGroup(item);
      }
    }
  };

  const handleJoinConfirm = async () => {
    if (!pendingGroup || !nickname) return;
    setJoining(true);
    try {
      const res = await fetch(`${API_URL}/groups/${pendingGroup._id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonymousId, nickname, expoPushToken: expoPushToken || undefined }),
      });
      if (res.ok) {
        const groupId = pendingGroup._id;
        setPendingGroup(null);
        router.push(`/community/${groupId}`);
      } else {
        const data = await res.json();
        Alert.alert('Error', data.error || 'Could not join group.');
      }
    } catch {
      Alert.alert('Error', 'Network error.');
    } finally {
      setJoining(false);
    }
  };

  const renderGroup = ({ item }: { item: any }) => {
    const isMod = item.creatorId === anonymousId;
    const isMember = item.members?.some((m: any) => m.anonymousId === anonymousId);
    const initials = item.name.charAt(0).toUpperCase();

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.card}
        onPress={() => handleGroupPress(item)}
      >
        {/* Left Avatar */}
        {item.dp
          ? <Image source={{ uri: item.dp }} style={styles.cardAvatarImg} />
          : (
            <View style={styles.cardAvatar}>
              <Text style={styles.cardAvatarText}>{initials}</Text>
            </View>
          )
        }

        {/* Middle Body */}
        <View style={styles.cardBody}>
          {/* Top Title & Status Badge Row */}
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
            {isMod ? (
              <View style={styles.modBadge}>
                <Shield size={10} color="#7c3aed" />
                <Text style={styles.modBadgeText}>Mod</Text>
              </View>
            ) : isMember ? (
              <View style={styles.memberBadge}>
                <Text style={styles.memberBadgeText}>Joined</Text>
              </View>
            ) : null}
          </View>

          {/* Description / Rules */}
          {!!item.rules && (
            <Text style={styles.cardRules} numberOfLines={1}>{item.rules}</Text>
          )}

          {/* Tag Pills Row */}
          {item.tags?.length > 0 && (
            <View style={styles.cardTagsRow}>
              {item.tags.slice(0, 3).map((t: string) => (
                <View key={t} style={styles.cardTag}>
                  <Text style={styles.cardTagText}>{String(t).replace(/^#/, '')}</Text>
                </View>
              ))}
              {item.tags.length > 3 && (
                <View style={styles.cardTagMorePill}>
                  <Text style={styles.cardTagMoreText}>+{item.tags.length - 3}</Text>
                </View>
              )}
            </View>
          )}

          {/* Clean Footer Meta Row */}
          <View style={styles.cardFooterRow}>
            <Text style={styles.cardMetaText}>
              👥 {item.members?.length || 1} {item.members?.length === 1 ? 'member' : 'members'}  •  by <Text style={styles.cardMetaAuthor}>{item.creatorNickname || 'Anonymous'}</Text>
            </Text>
          </View>
        </View>

        {/* Right Arrow */}
        <ChevronRight size={18} color="#94a3b8" />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Community</Text>
          <Text style={styles.headerSub}>Join or create a group</Text>
        </View>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => router.push('/community/create')}
          activeOpacity={0.82}
        >
          <Plus size={18} color="#fff" />
          <Text style={styles.createBtnText}>Create</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#0f172a" size="large" />
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={item => item._id}
          renderItem={renderGroup}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchGroups(); }} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Users size={40} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No groups yet</Text>
              <Text style={styles.emptyText}>Be the first to create a group!</Text>
              <TouchableOpacity
                style={styles.emptyCreateBtn}
                onPress={() => router.push('/community/create')}
              >
                <Plus size={16} color="#fff" />
                <Text style={styles.emptyCreateText}>Create Group</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            <View style={styles.monetizationCard}>
              <View style={styles.monetizationHeader}>
                <TrendingUp size={20} color="#7e22ce" strokeWidth={2.5} />
                <Text style={styles.monetizationTitle}>Reach 1K Members & Earn 💸</Text>
              </View>
              <Text style={styles.monetizationDesc}>
                Grow your group to 1,000 members and unlock monetization. Get paid for the community you build — exclusive badges, revenue sharing and more.
              </Text>
              <View style={styles.monetizationBadge}>
                <Coins size={14} color="#7e22ce" />
                <Text style={styles.monetizationBadgeText}>Monetization unlocks at 1,000 members</Text>
              </View>
            </View>
          }
        />
      )}

      {/* Join Confirmation Modal */}
      {pendingGroup && !joining && (
        <JoinModal
          group={pendingGroup}
          onJoin={handleJoinConfirm}
          onDismiss={() => setPendingGroup(null)}
        />
      )}
      {joining && (
        <View style={styles.joiningOverlay}>
          <ActivityIndicator color="#fff" size="large" />
          <Text style={styles.joiningText}>Joining...</Text>
        </View>
      )}

      <BottomNavBar
        activeTab="community"
        onHomePress={() => router.push('/')}
        onComposePress={() => router.push('/')}
        onChatsPress={() => router.push('/chats')}
        onCommunityPress={() => {}}
        onProfilePress={() => router.push('/profile')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#0f172a', letterSpacing: -0.5 },
  headerSub: { fontSize: 12, color: '#94a3b8', fontWeight: '500', marginTop: 2 },
  createBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#0f172a', borderRadius: 20,
    paddingHorizontal: 16, paddingVertical: 9,
  },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  list: { padding: 16, gap: 10, paddingBottom: 120 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 4,
  },
  cardAvatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardAvatarImg: {
    width: 48,
    height: 48,
    borderRadius: 16,
  },
  cardAvatarText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
  },
  cardBody: {
    flex: 1,
    gap: 5,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
    letterSpacing: -0.2,
  },
  cardRules: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 17,
  },
  cardTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  cardTag: {
    backgroundColor: '#dcfce7',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  cardTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#166534',
  },
  cardTagMorePill: {
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  cardTagMoreText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  cardMetaText: {
    fontSize: 11.5,
    color: '#94a3b8',
    fontWeight: '500',
  },
  cardMetaAuthor: {
    fontWeight: '700',
    color: '#64748b',
  },
  modBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f3e8ff',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  modBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#7c3aed',
  },
  memberBadge: {
    backgroundColor: '#dcfce7',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  memberBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#166534',
  },

  emptyBox: { alignItems: 'center', paddingTop: 80, gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#334155', marginTop: 8 },
  emptyText: { fontSize: 14, color: '#94a3b8' },
  emptyCreateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#0f172a', borderRadius: 20,
    paddingHorizontal: 20, paddingVertical: 10, marginTop: 16,
  },
  emptyCreateText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  // Join modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center', padding: 24,
  },
  modalCard: {
    backgroundColor: '#fff', borderRadius: 24, padding: 24,
    width: '100%', alignItems: 'center', gap: 10,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 10,
  },
  modalAvatar: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
    marginBottom: 4,
  },
  modalAvatarImg: { width: 60, height: 60, borderRadius: 30, marginBottom: 4 },
  modalAvatarText: { color: '#fff', fontWeight: '900', fontSize: 26 },
  modalGroupName: { fontSize: 20, fontWeight: '900', color: '#0f172a', textAlign: 'center' },
  modalBy: { fontSize: 12, color: '#94a3b8', fontWeight: '600' },
  modalTagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  modalTag: {
    backgroundColor: '#f0fdf4', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: '#bbf7d0',
  },
  modalTagText: { fontSize: 12, fontWeight: '700', color: '#16a34a' },
  modalRulesBox: {
    backgroundColor: '#f8fafc', borderRadius: 14, padding: 14, width: '100%',
    borderWidth: 1, borderColor: '#e2e8f0', gap: 4,
  },
  modalRulesLabel: { fontSize: 12, fontWeight: '800', color: '#334155' },
  modalRulesText: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  modalBtns: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 },
  cancelBtn: {
    flex: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center',
    backgroundColor: '#f1f5f9',
  },
  cancelBtnText: { color: '#64748b', fontWeight: '700', fontSize: 14 },
  joinConfirmBtn: {
    flex: 2, borderRadius: 14, paddingVertical: 12, alignItems: 'center',
    backgroundColor: '#0f172a',
  },
  joinConfirmBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  // Joining overlay
  joiningOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', gap: 12,
  },
  joiningText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  // Monetization Card Banner
  monetizationCard: {
    backgroundColor: '#fcf5ff',
    borderRadius: 20,
    padding: 18,
    marginTop: 14,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#f0abfc',
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
    gap: 10,
  },
  monetizationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monetizationTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#7e22ce',
    letterSpacing: -0.2,
  },
  monetizationDesc: {
    fontSize: 13,
    color: '#6b21a8',
    lineHeight: 19,
    fontWeight: '500',
  },
  monetizationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f3e8ff',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#e9d5ff',
  },
  monetizationBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7e22ce',
  },
});
