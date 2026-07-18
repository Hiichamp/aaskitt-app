import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, LogOut } from 'lucide-react-native';
import { useRouter } from 'expo-router';

// Safe avatar component that won't crash if SVG fails to load
const SafeAvatar = ({ name, size = 80 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import PostCard from '../components/PostCard';
import BottomNavBar from '../components/BottomNavBar';

export default function ProfileScreen() {
  const router = useRouter();
  const { anonymousId, nickname, joinedAt, logout } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // After logout, nickname becomes null — redirect to home
  const wasLoggedOutRef = React.useRef(false);
  useEffect(() => {
    if (wasLoggedOutRef.current && !nickname) {
      wasLoggedOutRef.current = false;
      router.replace('/');
    }
  }, [nickname]);

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            wasLoggedOutRef.current = true;
            await logout();
            setLoggingOut(false);
          },
        },
      ]
    );
  };

  useEffect(() => {
    const fetchMyPosts = async () => {
      if (!anonymousId) return;
      try {
        const data = await api.getUserPosts(anonymousId);
        setPosts(data);
      } catch (err) {
        console.error('Error fetching my posts', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMyPosts();
  }, [anonymousId]);

  const viewedPosts = React.useRef(new Set());
  const viewabilityConfig = React.useRef({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 1000,
  }).current;

  const onViewableItemsChanged = React.useRef(({ viewableItems }: any) => {
    viewableItems.forEach((viewable: any) => {
      if (viewable.isViewable && viewable.item && viewable.item._id) {
        const id = viewable.item._id;
        if (!viewedPosts.current.has(id)) {
          viewedPosts.current.add(id);
          setPosts((prev: any) => 
            prev.map((p: any) => p._id === id ? { ...p, views: (p.views || 0) + 1 } : p)
          );
          api.incrementView(id).catch(() => {});
        }
      }
    });
  }).current;

  const handleDelete = (id: string) => {
    setPosts((prev: any) => prev.filter((p: any) => p._id !== id));
  };

  const renderItem = ({ item }: { item: any }) => (
    <PostCard 
      post={item} 
      onDelete={handleDelete} 
      expanded={expandedPostId === item._id}
      onToggleExpand={() => setExpandedPostId(expandedPostId === item._id ? null : item._id)}
    />
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn} disabled={loggingOut}>
          {loggingOut
            ? <ActivityIndicator size="small" color="#ef4444" />
            : <LogOut size={18} color="#ef4444" />
          }
        </TouchableOpacity>
      </View>

      <FlatList
        data={posts}
        keyExtractor={item => item._id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        ListHeaderComponent={
          <View style={styles.profileInfo}>
            <View style={styles.avatarWrapper}>
              {nickname ? (
                <SafeAvatar name={nickname} size={80} />
              ) : (
                <View style={styles.anonAvatar} />
              )}
            </View>
            <Text style={styles.nickname}>{nickname || 'Anonymous'}</Text>
            <Text style={styles.joinedAt}>Joined {joinedAt}</Text>
            <Text style={styles.sectionTitle}>My Posts</Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator size="small" color="#0f172a" style={{ marginTop: 40 }} />
          ) : (
            <Text style={styles.emptyText}>You haven't posted anything yet.</Text>
          )
        }
      />

      <BottomNavBar
        activeTab="profile"
        onHomePress={() => router.push('/')}
        onComposePress={() => router.push('/')}
        onChatsPress={() => router.push('/chats')}
        onProfilePress={() => {}}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingVertical: 16, 
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2
  },
  backBtn: { padding: 4 },
  logoutBtn: { padding: 6, backgroundColor: '#fef2f2', borderRadius: 12 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', letterSpacing: -0.5 },
  profileInfo: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: '#f8fafc',
  },
  avatarWrapper: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    backgroundColor: '#0f172a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
    borderWidth: 3,
    borderColor: '#fff'
  },
  anonAvatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#94a3b8' },
  nickname: { fontSize: 26, fontWeight: '900', color: '#0f172a', marginTop: 16, letterSpacing: -0.5 },
  joinedAt: { fontSize: 13, color: '#64748b', marginTop: 4, fontWeight: '600', letterSpacing: 0.5 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', alignSelf: 'flex-start', marginTop: 40, marginBottom: 8 },
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  emptyText: { textAlign: 'center', color: '#94a3b8', marginTop: 40, fontSize: 15, fontWeight: '500' }
});
