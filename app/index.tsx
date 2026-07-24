import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, Plus, Bell } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { API_URL } from '../constants/config';
import ComposeBox from '../components/ComposeBox';
import PostCard from '../components/PostCard';
import NameModal from '../components/NameModal';
import SkeletonLoader from '../components/SkeletonLoader';
import BottomNavBar from '../components/BottomNavBar';

// Safe avatar component that won't crash if SVG fails to load
const SafeAvatar = ({ name, size = 22 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.45, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

export default function HomeFeed() {
  const router = useRouter();
  const { ready, location, socket, nickname, anonymousId, setShowNameModal } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeSubCategory, setActiveSubCategory] = useState<string | null>(null);
  const [chatRequestCount, setChatRequestCount] = useState(0);
  const [chatPartnerIds, setChatPartnerIds] = useState<Set<string>>(new Set());
  const flatListRef = useRef<FlatList>(null);
  const composeBoxRef = useRef<{ expand: () => void } | null>(null);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'rooms', label: '🏠 Rooms' },
  ];

  const ROOM_FILTERS = [
    { id: null,         label: 'All Rooms',       emoji: '🏘' },
    { id: 'male',       label: 'Male Vacancy',     emoji: '👨' },
    { id: 'female',     label: 'Female Vacancy',   emoji: '👩' },
    { id: 'family',     label: 'Family Room',      emoji: '👨‍👩‍👧' },
    { id: '1bhk',       label: '1 BHK',            emoji: '🛏' },
    { id: '2bhk',       label: '2 BHK',            emoji: '🛏🛏' },
    { id: 'penthouse',  label: 'Penthouse',         emoji: '🏙' },
  ];

  const fetchPosts = async () => {
    if (!ready) return;
    setLoading(true);
    try {
      const data = await api.getNearbyPosts(
        location?.latitude,
        location?.longitude,
        activeCategory,
        activeCategory === 'rooms' ? activeSubCategory ?? undefined : undefined
      );
      setPosts(data);
    } catch (err) {
      console.error('Fetch posts error', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [ready, location, activeCategory, activeSubCategory]);

  useEffect(() => {
    if (!socket) return;
    
    const handlePostAdded = (newPost) => {
      setPosts((prev) => {
        if (prev.some(p => p._id === newPost._id)) return prev;
        return [newPost, ...prev];
      });
    };
    
    const handlePostDeleted = (deletedId) => {
      setPosts((prev) => prev.filter(p => p._id !== deletedId));
    };

    socket.on('postAdded', handlePostAdded);
    socket.on('postDeleted', handlePostDeleted);

    return () => {
      socket.off('postAdded', handlePostAdded);
      socket.off('postDeleted', handlePostDeleted);
    };
  }, [socket]);

  // Fetch total unread count (requests + unread messages) + real-time updates
  const refreshUnreadCount = useCallback(async () => {
    if (!anonymousId) return;
    try {
      const data = await api.getUnreadCount(anonymousId);
      setChatRequestCount(data.total ?? 0);
    } catch (_) {}
  }, [anonymousId]);

  // Refresh badge every time home screen comes into focus (e.g. after user comes back from chats)
  useFocusEffect(
    useCallback(() => {
      refreshUnreadCount();
      // Also refresh who we're already chatting with
      if (anonymousId) {
        api.getMyChats(anonymousId).then((chats: any[]) => {
          if (!Array.isArray(chats)) return;
          const ids = new Set<string>();
          chats.forEach((c: any) => {
            const otherId = c.fromAnonymousId === anonymousId ? c.toAnonymousId : c.fromAnonymousId;
            ids.add(otherId);
          });
          setChatPartnerIds(ids);
        }).catch(() => {});
      }
    }, [refreshUnreadCount, anonymousId])
  );

  useEffect(() => {
    if (!socket) return;
    const handler = () => refreshUnreadCount();
    socket.on('new_chat_request', handler);
    socket.on('new_message', handler);
    socket.on('chat_request_accepted', handler);
    return () => {
      socket.off('new_chat_request', handler);
      socket.off('new_message', handler);
      socket.off('chat_request_accepted', handler);
    };
  }, [socket, refreshUnreadCount]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPosts();
  };

  const scrollToTopAndCompose = () => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    setTimeout(() => {
      composeBoxRef.current?.expand();
    }, 100); // small delay to ensure it scrolls and then expands
  };

  const viewedPosts = useRef(new Set());
  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 1000,
  }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    viewableItems.forEach((viewable: any) => {
      if (viewable.isViewable && viewable.item && viewable.item._id) {
        const id = viewable.item._id;
        if (!viewedPosts.current.has(id)) {
          viewedPosts.current.add(id);
          // Increment locally in the list safely without replacing array ref completely if possible
          setPosts((prev: any) => 
            prev.map((p: any) => p._id === id ? { ...p, views: (p.views || 0) + 1 } : p)
          );
          api.incrementView(id).catch(() => {});
        }
      }
    });
  }).current;

  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadCount = async () => {
    if (!anonymousId) return;
    try {
      const res = await fetch(`${API_URL}/notifications/${anonymousId}/unread-count`);
      const data = await res.json();
      setUnreadCount(data.count || 0);
    } catch (err) {}
  };

  useEffect(() => {
    fetchUnreadCount();
  }, [anonymousId]);

  // Listen to socket to update badge real-time
  useEffect(() => {
    if (!socket) return;
    const handleNewNotif = () => fetchUnreadCount();
    // Update badge when someone comments/replies
    socket.on('commentAdded', handleNewNotif);
    // Update badge when someone creates a new post (only for others, not self)
    const handleNewPost = ({ senderNickname }: { senderNickname: string }) => {
      // Avoid incrementing badge for own posts (nickname comparison is best-effort)
      if (senderNickname !== nickname) {
        fetchUnreadCount();
      }
    };
    socket.on('newPostNotification', handleNewPost);
    return () => {
      socket.off('commentAdded', handleNewNotif);
      socket.off('newPostNotification', handleNewPost);
    };
  }, [socket, nickname]);

  if (!ready) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <MapPin size={24} color="#000" />
            <View style={styles.headerTitles}>
              <Text style={styles.title} numberOfLines={1}>AASKITT</Text>
              <Text style={styles.subtitle} numberOfLines={1}>Student Market Place</Text>
            </View>
          </View>
        </View>
        <SkeletonLoader />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MapPin size={24} color="#000" />
          <View style={styles.headerTitles}>
            <Text style={styles.title} numberOfLines={1}>AASKITT</Text>
            <Text style={styles.subtitle} numberOfLines={1}>Student Market Place</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.notificationBtn} 
            onPress={() => {
              setUnreadCount(0);
              router.push('/notifications');
            }}
          >
            <Bell size={22} color="#0f172a" />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          {nickname ? (
            <View style={styles.avatarPill}>
              <SafeAvatar name={nickname} size={22} />
              <Text style={styles.avatarPillText} numberOfLines={1} ellipsizeMode="tail">{nickname}</Text>
            </View>
          ) : (
            <View style={styles.avatarPill}>
              <View style={styles.anonAvatar} />
              <Text style={styles.avatarPillText} numberOfLines={1}>Anonymous</Text>
            </View>
          )}
        </View>
      </View>

      {/* Main Tabs */}
      <View style={styles.tabsContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScroll}
          data={tabs}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.tab, activeCategory === item.id && styles.activeTab]}
              onPress={() => {
                setActiveCategory(item.id);
                setActiveSubCategory(null);
              }}
            >
              <Text style={[styles.tabText, activeCategory === item.id && styles.activeTabText]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Sub-filters: only visible when Rooms tab is active */}
      {activeCategory === 'rooms' && (
        <View style={styles.subFilterContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subFilterScroll}>
            {ROOM_FILTERS.map((f) => {
              const isActive = activeSubCategory === f.id;
              return (
                <TouchableOpacity
                  key={String(f.id)}
                  activeOpacity={0.75}
                  style={[styles.subFilterChip, isActive && styles.subFilterChipActive]}
                  onPress={() => setActiveSubCategory(f.id)}
                >
                  <Text style={styles.subFilterEmoji}>{f.emoji}</Text>
                  <Text style={[styles.subFilterText, isActive && styles.subFilterTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {loading ? (
        <SkeletonLoader />
      ) : (
        <FlatList
          ref={flatListRef}
          data={posts}
          keyExtractor={item => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#000" />}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          ListHeaderComponent={<ComposeBox ref={composeBoxRef} onPostCreated={(p) => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>👻</Text>
              <Text style={styles.emptyTitle}>
                {activeCategory === 'rooms' ? 'No Room posts yet.' : 'The silence is loud here...'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeCategory === 'rooms' ? 'Be the first to post about a room!' : 'Be the first to say something nearby.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onDelete={(id) => setPosts((prev: any) => prev.filter((p: any) => p._id !== id))}
              expanded={expandedPostId === item._id}
              onToggleExpand={() => setExpandedPostId(expandedPostId === item._id ? null : item._id)}
              chatPartnerIds={chatPartnerIds}
            />
          )}
        />
      )}

      <BottomNavBar
        activeTab="home"
        onHomePress={scrollToTopAndCompose}
        onComposePress={scrollToTopAndCompose}
        onChatsPress={() => router.push('/chats' as any)}
        onCommunityPress={() => router.push('/community')}
        onProfilePress={() => router.push('/profile')}
        chatRequestCount={chatRequestCount}
      />

      <NameModal />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 8, elevation: 2 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  headerTitles: { justifyContent: 'center', flexShrink: 1 },
  title: { fontSize: 22, fontWeight: '900', color: '#0f172a', letterSpacing: -0.5 },
  subtitle: { fontSize: 10, color: '#64748b', fontWeight: '700', letterSpacing: 0.5 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 16, flexShrink: 0 },
  notificationBtn: { padding: 4, position: 'relative' },
  badge: { position: 'absolute', top: -2, right: -2, backgroundColor: '#ef4444', minWidth: 16, height: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#fff' },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: 'bold' },
  avatarPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, gap: 8, borderWidth: 1, borderColor: '#e2e8f0', maxWidth: 120 },
  anonAvatar: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#94a3b8' },
  avatarPillText: { fontSize: 13, fontWeight: '800', color: '#0f172a', flexShrink: 1 },
  listContent: { padding: 16, paddingBottom: 130 },
  emptyState: { alignItems: 'center', marginTop: 80 },
  emptyEmoji: { fontSize: 56, marginBottom: 20 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  emptySubtitle: { fontSize: 15, color: '#64748b', fontWeight: '500' },
  tabsContainer: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  tabsScroll: { paddingHorizontal: 16, gap: 8, paddingVertical: 10 },
  tab: { paddingVertical: 7, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#f1f5f9' },
  activeTab: { backgroundColor: '#0f172a' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  activeTabText: { color: '#ffffff' },

  // Sub-filters
  subFilterContainer: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingBottom: 10 },
  subFilterScroll: { paddingHorizontal: 14, gap: 8, paddingTop: 2 },
  subFilterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 20, backgroundColor: '#f8fafc',
    borderWidth: 1.5, borderColor: '#e2e8f0',
  },
  subFilterChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  subFilterEmoji: { fontSize: 13 },
  subFilterText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  subFilterTextActive: { color: '#fff' },
});
