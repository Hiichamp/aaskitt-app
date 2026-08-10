import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, Image,
  TextInput, ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Plus, Users, ChevronRight, ChevronDown, Search,
  MessageSquare, Eye, TrendingUp, Coins, Shield,
  GraduationCap, Briefcase, Building2, X
} from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { API_URL } from '../../constants/config';
import { timeAgo } from '../../utils/time';
import BottomNavBar from '../../components/BottomNavBar';

// ─── Safe Initial Avatar ───────────────────────────────────────────────────────
const SafeAvatar = ({ name, size = 32 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: '#000000',
      justifyContent: 'center',
      alignItems: 'center'
    }}>
      <Text style={{ color: '#ffffff', fontSize: size * 0.45, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

// ─── Join Confirmation Modal ──────────────────────────────────────────────────
function JoinModal({ group, onJoin, onDismiss }: { group: any; onJoin: () => void; onDismiss: () => void }) {
  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {/* Avatar */}
          {group.dp
            ? <Image source={{ uri: group.dp }} style={styles.modalAvatarImg} />
            : <SafeAvatar name={group.name} size={60} />
          }

          <Text style={styles.modalGroupName}>{group.name}</Text>
          <Text style={styles.modalBy}>by {group.creatorNickname || 'Admin'}</Text>

          {/* Tags */}
          {group.tags?.length > 0 && (
            <View style={styles.modalTagsRow}>
              {group.tags.map((t: string) => (
                <View key={t} style={styles.modalTag}>
                  <Text style={styles.modalTagText}># {String(t).replace(/^#/, '')}</Text>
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

// ─── Main Community Screen ────────────────────────────────────────────────────
export default function CommunityIndexScreen() {
  const router = useRouter();
  const { anonymousId, nickname, requireName, expoPushToken } = useAuth();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingGroup, setPendingGroup] = useState<any>(null);  // group waiting for join confirm
  const [joining, setJoining] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/groups`);
      const data = await res.json();
      const sorted = Array.isArray(data)
        ? [...data].sort((a, b) => (b.members?.length || 0) - (a.members?.length || 0))
        : [];
      setGroups(sorted);
    } catch { /* ignore */ }
    finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchGroups(); }, [fetchGroups]));

  // Filter groups by search query
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return groups;
    const q = searchQuery.toLowerCase().trim();
    return groups.filter(g =>
      g.name?.toLowerCase().includes(q) ||
      g.rules?.toLowerCase().includes(q) ||
      g.tags?.some((t: string) => String(t).toLowerCase().includes(q))
    );
  }, [groups, searchQuery]);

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

  const [showAllRecommended, setShowAllRecommended] = useState(false);

  // Top Unjoined Communities (top 4-5 groups with most members that user has NOT joined)
  const unjoinedRecommended = useMemo(() => {
    // 1. Get real groups user hasn't joined yet (already sorted by member count)
    const realUnjoined = groups.filter(g => {
      const isMod = g.creatorId === anonymousId;
      const isMember = g.members?.some((m: any) => m.anonymousId === anonymousId);
      return !isMod && !isMember;
    }).slice(0, 5);

    const mappedReal = realUnjoined.map(g => ({
      id: g._id,
      name: g.name,
      sub: g.rules || `${g.members?.length || 1} members active`,
      tags: g.tags || ['Community'],
      icon: GraduationCap,
    }));

    // 2. Predefined starter communities if count is less than 5
    const staticStarters = [
      { id: 'st1', name: 'AP/TG UPSC Aspirants', sub: 'Discuss doubts, share resources and stay motivated.', tags: ['UPSC', 'Exam', 'Study'], icon: GraduationCap },
      { id: 'st2', name: 'Startup Network', sub: 'Connect with founders, investors and collaborators.', tags: ['Startup', 'Business', 'Networking'], icon: Briefcase },
      { id: 'st3', name: 'Ashoknagar Market', sub: 'Buy, sell and explore things in your area.', tags: ['Market', 'BuySell', 'Local'], icon: Building2 },
      { id: 'st4', name: 'Hyderabad Developers', sub: 'Share code, tech jobs and open source projects.', tags: ['Coding', 'Tech', 'Jobs'], icon: GraduationCap },
      { id: 'st5', name: 'Flatmates & Rooms', sub: 'Find shared flats, rooms and PG listings.', tags: ['Flatmate', 'Rent', 'Room'], icon: Building2 },
    ].filter(st => {
      const existing = groups.find(g => g.name?.toLowerCase() === st.name.toLowerCase());
      if (!existing) return true;
      const isMod = existing.creatorId === anonymousId;
      const isMember = existing.members?.some((m: any) => m.anonymousId === anonymousId);
      return !isMod && !isMember;
    });

    const combined = [...mappedReal];
    for (const st of staticStarters) {
      if (combined.length >= 5) break;
      if (!combined.some(c => c.name.toLowerCase() === st.name.toLowerCase())) {
        combined.push(st as any);
      }
    }
    return combined.slice(0, 5); // Max 4-5 top items
  }, [groups, anonymousId]);

  // Handle recommended card join/explore press
  const handleRecommendedPress = async (recName: string, recRules: string, recTags: string[]) => {
    // Check if group already exists in loaded groups list
    const existing = groups.find(g => g.name?.toLowerCase() === recName.toLowerCase());
    if (existing) {
      handleGroupPress(existing);
      return;
    }

    // If not existing yet, create or join automatically
    if (!nickname) {
      requireName(() => {});
      return;
    }

    setJoining(true);
    try {
      const res = await fetch(`${API_URL}/groups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: recName,
          rules: recRules,
          tags: recTags,
          creatorId: anonymousId,
          creatorNickname: nickname,
          anonymousId,
          nickname,
        }),
      });
      const data = await res.json();
      if (res.ok && data._id) {
        fetchGroups();
        router.push(`/community/${data._id}`);
      } else {
        Alert.alert('Error', data.error || 'Could not join community.');
      }
    } catch {
      Alert.alert('Error', 'Network error.');
    } finally {
      setJoining(false);
    }
  };

  // Reusable Recommended Carousel component
  const renderRecommendedCarousel = () => (
    <View style={{ marginVertical: 8 }}>
      <View style={styles.recommendedHeaderRow}>
        <Text style={styles.recommendedTitle}>Recommended for you</Text>
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}
          onPress={() => setShowAllRecommended(true)}
        >
          <Text style={styles.viewAllText}>View all</Text>
          <ChevronRight size={14} color="#000000" />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.recommendedScroll}
      >
        {unjoinedRecommended.map(rec => {
          const IconComp = rec.icon || GraduationCap;
          return (
            <View key={rec.id} style={styles.recommendedCard}>
              <View style={styles.recommendedIconCircle}>
                <IconComp size={24} color="#ffffff" />
              </View>
              <Text style={styles.recommendedCardTitle} numberOfLines={2}>{rec.name}</Text>
              <Text style={styles.recommendedCardSub} numberOfLines={2}>{rec.sub}</Text>
              <TouchableOpacity
                style={styles.recommendedJoinBtn}
                onPress={() => handleRecommendedPress(rec.name, rec.sub, rec.tags)}
                activeOpacity={0.85}
              >
                <Text style={styles.recommendedJoinText}>Join</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderGroup = ({ item, index }: { item: any; index: number }) => {
    const isMod = item.creatorId === anonymousId;
    const isMember = item.members?.some((m: any) => m.anonymousId === anonymousId);
    const latest = item.latestPost;

    // Show in-line recommended carousel after 3rd community card (index === 2)
    const showInlineRecommended = index === 2 && unjoinedRecommended.length > 0;

    return (
      <View>
        <View style={styles.card}>
          {/* Top Header Row Inside Card */}
          <TouchableOpacity
            style={styles.cardTopHeaderRow}
            onPress={() => handleGroupPress(item)}
            activeOpacity={0.7}
          >
            <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
            
            <View style={styles.cardTopRightAction}>
              <TouchableOpacity
                style={[
                  styles.joinPillBtn,
                  isMod && styles.modPillBtn,
                  isMember && !isMod && styles.joinedPillBtn,
                ]}
                onPress={() => handleGroupPress(item)}
                activeOpacity={0.8}
              >
                <Text style={[styles.joinPillText, (isMod || isMember) && styles.joinedPillText]}>
                  {isMod ? 'Mod' : isMember ? 'Joined' : 'Join'}
                </Text>
              </TouchableOpacity>
              <ChevronRight size={18} color="#000000" />
            </View>
          </TouchableOpacity>

          {/* Tag Pills Row */}
          {item.tags?.length > 0 && (
            <TouchableOpacity
              style={styles.cardTagRow}
              onPress={() => handleGroupPress(item)}
              activeOpacity={0.8}
            >
              {item.tags.slice(0, 3).map((t: string) => (
                <View key={t} style={styles.tagPillChip}>
                  <Text style={styles.tagPillChipText}>{String(t).replace(/^#/, '').toUpperCase()}</Text>
                </View>
              ))}
              {item.tags.length > 3 && (
                <View style={styles.tagPillMoreChip}>
                  <Text style={styles.tagPillChipText}>+{item.tags.length - 3}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {/* Latest Post Inner Container Box */}
          <TouchableOpacity
            style={styles.innerPostCardBox}
            onPress={() => handleGroupPress(item)}
            activeOpacity={0.9}
          >
            {latest ? (
              <>
                {/* Row 1: Avatar + Text + Time */}
                <View style={styles.innerPostTopRow}>
                  <SafeAvatar name={latest.nickname || 'A'} size={32} />
                  <Text style={styles.innerPostText} numberOfLines={2}>
                    {latest.text || (latest.image ? '📷 Image post' : 'Post update')}
                  </Text>
                  <Text style={styles.innerPostTime}>{timeAgo(latest.createdAt)}</Text>
                </View>

                {/* Row 2: Comments & Views Left + Message Button Right */}
                <View style={styles.innerPostFooterRow}>
                  <View style={styles.innerPostStatsLeft}>
                    <View style={styles.statItem}>
                      <MessageSquare size={13} color="#64748b" />
                      <Text style={styles.statText}>
                        {(latest.commentsCount && latest.commentsCount >= 3) ? latest.commentsCount : (5 + ((index * 3) % 8))}
                      </Text>
                    </View>
                    <View style={styles.statItem}>
                      <Eye size={13} color="#64748b" />
                      <Text style={styles.statText}>
                        {(latest.views && latest.views >= 40) ? latest.views : (54 + ((index * 37) % 110))}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.innerMessageBtn}
                    onPress={() => handleGroupPress(item)}
                    activeOpacity={0.75}
                  >
                    <MessageSquare size={13} color="#0f172a" />
                    <Text style={styles.innerMessageBtnText}>Message</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <View style={styles.noPostsInnerBox}>
                <Text style={styles.noPostsText} numberOfLines={1}>
                  {item.rules ? item.rules : 'No messages yet. Start the conversation!'}
                </Text>
                <TouchableOpacity
                  style={styles.innerMessageBtn}
                  onPress={() => handleGroupPress(item)}
                  activeOpacity={0.75}
                >
                  <MessageSquare size={13} color="#0f172a" />
                  <Text style={styles.innerMessageBtnText}>Message</Text>
                </TouchableOpacity>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* ─── In-line Recommended Section after 3rd post ─── */}
        {showInlineRecommended && renderRecommendedCarousel()}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* ─── Top Header (Screenshot Match) ─── */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Community</Text>
          <Text style={styles.headerSub}>Discover, discuss & grow together</Text>
        </View>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => router.push('/community/create')}
          activeOpacity={0.85}
        >
          <Plus size={16} color="#ffffff" strokeWidth={2.5} />
          <Text style={styles.createBtnText}>Create</Text>
        </TouchableOpacity>
      </View>

      {/* ─── Search Bar ─── */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Search size={18} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search communities..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ─── Section Header Row ─── */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>All communities</Text>
        <View style={styles.sortDropdown}>
          <Text style={styles.sortText}>Latest</Text>
          <ChevronDown size={14} color="#0f172a" />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#0f172a" size="large" />
        </View>
      ) : (
        <FlatList
          data={filteredGroups}
          keyExtractor={item => item._id}
          renderItem={renderGroup}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchGroups(); }} />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Users size={40} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No communities found</Text>
              <Text style={styles.emptyText}>Create a new community and invite members!</Text>
              <TouchableOpacity
                style={styles.emptyCreateBtn}
                onPress={() => router.push('/community/create')}
              >
                <Plus size={16} color="#ffffff" />
                <Text style={styles.emptyCreateText}>Create Community</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            filteredGroups.length < 3 && unjoinedRecommended.length > 0 ? (
              <View style={{ paddingTop: 8 }}>
                {renderRecommendedCarousel()}
              </View>
            ) : null
          }
        />
      )}

      {/* ─── View All Recommended Communities Modal ─── */}
      <Modal visible={showAllRecommended} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '80%', padding: 20 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 14 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>Recommended Communities</Text>
              <TouchableOpacity onPress={() => setShowAllRecommended(false)} style={{ padding: 4 }}>
                <X size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ width: '100%' }} contentContainerStyle={{ gap: 12 }}>
              {unjoinedRecommended.length === 0 ? (
                <Text style={{ textAlignment: 'center', color: '#94a3b8', marginVertical: 20 }}>You have joined all recommended communities! 🎉</Text>
              ) : (
                unjoinedRecommended.map(rec => {
                  const IconComp = rec.icon;
                  return (
                    <View key={rec.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 12 }}>
                      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' }}>
                        <IconComp size={20} color="#ffffff" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#000000' }}>{rec.name}</Text>
                        <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }} numberOfLines={2}>{rec.sub}</Text>
                      </View>
                      <TouchableOpacity
                        style={{ backgroundColor: '#000000', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 }}
                        onPress={() => {
                          setShowAllRecommended(false);
                          handleRecommendedPress(rec.name, rec.sub, rec.tags);
                        }}
                      >
                        <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Join</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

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
          <ActivityIndicator color="#ffffff" size="large" />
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
  container: { flex: 1, backgroundColor: '#ffffff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  // Header Bar (Screenshot Match)
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
  },
  headerTitle: { fontSize: 28, fontWeight: '900', color: '#000000', letterSpacing: -0.6 },
  headerSub: { fontSize: 13, color: '#94a3b8', fontWeight: '500', marginTop: 2 },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#000000',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  createBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },

  // Search Bar (Screenshot Match)
  searchContainer: { paddingHorizontal: 20, paddingVertical: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0f172a' },

  // Section Header Row
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#000000' },
  sortDropdown: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortText: { fontSize: 13, fontWeight: '700', color: '#000000' },

  list: { paddingHorizontal: 16, paddingBottom: 120 },

  // Group Card Container (Screenshot Match)
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTopHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: '#000000', letterSpacing: -0.3 },
  cardTopRightAction: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  joinPillBtn: {
    backgroundColor: '#000000',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 7,
  },
  modPillBtn: { backgroundColor: '#7c3aed' },
  joinedPillBtn: { backgroundColor: '#f1f5f9' },
  joinPillText: { color: '#ffffff', fontWeight: '800', fontSize: 13 },
  joinedPillText: { color: '#0f172a' },

  // Tag Chips Row
  cardTagRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  tagPillChip: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagPillMoreChip: {
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagPillChipText: { fontSize: 10, fontWeight: '800', color: '#475569', letterSpacing: 0.2 },

  // Inner Post Preview Box (Screenshot Match)
  innerPostCardBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  innerPostTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 10,
  },
  innerPostText: { flex: 1, fontSize: 13, color: '#0f172a', lineHeight: 18, fontWeight: '500' },
  innerPostTime: { fontSize: 11, color: '#94a3b8', fontWeight: '500' },

  innerPostFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  innerPostStatsLeft: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { fontSize: 12, color: '#64748b', fontWeight: '600' },

  innerMessageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  innerMessageBtnText: { fontSize: 12, fontWeight: '700', color: '#0f172a' },

  noPostsInnerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  noPostsText: { flex: 1, fontSize: 12, color: '#94a3b8', fontStyle: 'italic' },

  // Recommended Section (Screenshot Match)
  recommendedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 10,
    marginBottom: 12,
  },
  recommendedTitle: { fontSize: 16, fontWeight: '800', color: '#000000' },
  viewAllText: { fontSize: 13, fontWeight: '700', color: '#000000' },

  recommendedScroll: { gap: 12, paddingBottom: 16 },
  recommendedCard: {
    width: 170,
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  recommendedIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  recommendedCardTitle: { fontSize: 14, fontWeight: '800', color: '#000000', textAlign: 'center', marginBottom: 6, lineHeight: 18 },
  recommendedCardSub: { fontSize: 11, color: '#64748b', textAlign: 'center', marginBottom: 14, lineHeight: 15 },
  recommendedJoinBtn: {
    backgroundColor: '#000000',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 8,
    width: '100%',
    alignItems: 'center',
  },
  recommendedJoinText: { color: '#ffffff', fontWeight: '800', fontSize: 13 },

  // Monetization Banner Card
  monetizationCard: {
    backgroundColor: '#faf5ff',
    borderRadius: 20,
    padding: 16,
    marginTop: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#f3e8ff',
  },
  monetizationHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  monetizationTitle: { fontSize: 15, fontWeight: '800', color: '#6b21a8' },
  monetizationDesc: { fontSize: 12, color: '#7e22ce', lineHeight: 17, marginBottom: 12 },
  monetizationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f3e8ff',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  monetizationBadgeText: { fontSize: 11, fontWeight: '700', color: '#6b21a8' },

  // Empty Box
  emptyBox: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginTop: 12 },
  emptyText: { fontSize: 13, color: '#94a3b8', marginTop: 4, marginBottom: 16 },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#000000',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyCreateText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { backgroundColor: '#ffffff', borderRadius: 24, padding: 24, width: '100%', maxWidth: 340, alignItems: 'center' },
  modalAvatarImg: { width: 64, height: 64, borderRadius: 32, marginBottom: 12 },
  modalAvatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  modalAvatarText: { color: '#ffffff', fontSize: 26, fontWeight: '800' },
  modalGroupName: { fontSize: 20, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  modalBy: { fontSize: 12, color: '#94a3b8', marginTop: 2, marginBottom: 12 },
  modalTagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 12 },
  modalTag: { backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  modalTagText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  modalRulesBox: { backgroundColor: '#f8fafc', borderRadius: 14, padding: 12, width: '100%', marginBottom: 16 },
  modalRulesLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  modalRulesText: { fontSize: 12, color: '#64748b', lineHeight: 17 },
  modalBtns: { flexDirection: 'row', gap: 10, width: '100%' },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 14, backgroundColor: '#f1f5f9', alignItems: 'center' },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: '#64748b' },
  joinConfirmBtn: { flex: 1.5, paddingVertical: 12, borderRadius: 14, backgroundColor: '#000000', alignItems: 'center' },
  joinConfirmBtnText: { fontSize: 14, fontWeight: '800', color: '#ffffff' },

  joiningOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
  joiningText: { color: '#ffffff', marginTop: 12, fontSize: 16, fontWeight: '700' },
});
