import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ShieldCheck, LogOut, Pencil, Zap } from 'lucide-react-native';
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
  const { anonymousId, nickname, email, joinedAt, logout, setShowNameModal } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);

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

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out? This will switch you back to guest mode.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: async () => {
          await logout();
          router.replace('/');
        }}
      ]
    );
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
        <View style={{ width: 24 }} />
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
              <Text style={styles.nickname}>{nickname || 'Guest User'}</Text>
              {nickname && (
                <TouchableOpacity onPress={() => setShowNameModal(true)} style={{ padding: 4 }}>
                  <Pencil size={15} color="#64748b" />
                </TouchableOpacity>
              )}
            </View>

            {/* Email / Google Badge */}
            {email ? (
              <View style={styles.emailBadge}>
                <ShieldCheck size={14} color="#16a34a" />
                <Text style={styles.emailBadgeText}>{email}</Text>
              </View>
            ) : null}

            <Text style={styles.joinedAt}>Joined {joinedAt}</Text>
            
            {nickname ? (
              <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <LogOut size={14} color="#ef4444" style={{ marginRight: 4 }} />
                <Text style={styles.logoutText}>Log Out</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.signInBtn} onPress={() => setShowNameModal(true)}>
                <Zap size={15} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.signInBtnText}>Sign In with Google</Text>
              </TouchableOpacity>
            )}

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
        onCommunityPress={() => router.push('/community')}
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
  anonAvatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#f1f5f9', borderWidth: 2, borderColor: '#e2e8f0', borderStyle: 'dashed' },
  nickname: { fontSize: 24, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  joinedAt: { fontSize: 13, color: '#64748b', fontWeight: '600', marginBottom: 12 },
  
  emailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginTop: 6,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#dcfce7',
  },
  emailBadgeText: {
    fontSize: 12,
    color: '#16a34a',
    fontWeight: '700',
  },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000000',
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 22,
    marginTop: 4,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  signInBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 18,
    backgroundColor: '#fef2f2',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fecaca',
    marginBottom: 20,
  },
  logoutText: { color: '#ef4444', fontSize: 13, fontWeight: '700' },
  
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', alignSelf: 'flex-start', marginLeft: 16, marginBottom: 12 },
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  emptyText: { textAlign: 'center', color: '#94a3b8', marginTop: 40, fontSize: 15, fontWeight: '500' }
});
