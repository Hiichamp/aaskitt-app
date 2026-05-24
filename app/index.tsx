import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, Plus } from 'lucide-react-native';
import { SvgUri } from 'react-native-svg';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import ComposeBox from '../components/ComposeBox';
import PostCard from '../components/PostCard';
import NameModal from '../components/NameModal';

export default function HomeFeed() {
  const { ready, location, socket, nickname } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const flatListRef = useRef(null);

  const fetchPosts = async () => {
    if (!ready) return;
    try {
      const data = await api.getNearbyPosts(location?.latitude, location?.longitude);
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
  }, [ready, location]);

  useEffect(() => {
    if (!socket) return;
    
    const handlePostAdded = (newPost) => {
      setPosts((prev) => [newPost, ...prev]);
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

  const onRefresh = () => {
    setRefreshing(true);
    fetchPosts();
  };

  const scrollToTopAndCompose = () => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  if (!ready || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MapPin size={24} color="#000" />
          <View style={styles.headerTitles}>
            <Text style={styles.title}>AASKITT</Text>
            <Text style={styles.subtitle}>Anonymous Hyperlocal Discussions</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {nickname ? (
            <View style={styles.avatarPill}>
              <SvgUri width="20" height="20" uri={`https://api.dicebear.com/7.x/initials/svg?seed=${nickname}&backgroundColor=000000&textColor=ffffff`} />
              <Text style={styles.avatarPillText}>{nickname}</Text>
            </View>
          ) : (
            <View style={styles.avatarPill}>
              <View style={styles.anonAvatar} />
              <Text style={styles.avatarPillText}>Anonymous</Text>
            </View>
          )}
        </View>
      </View>

      <FlatList
        ref={flatListRef}
        data={posts}
        keyExtractor={item => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#000" />}
        ListHeaderComponent={<ComposeBox onPostCreated={(p) => scrollToTopAndCompose()} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>👻</Text>
            <Text style={styles.emptyTitle}>The silence is loud here...</Text>
            <Text style={styles.emptySubtitle}>Be the first to say something nearby.</Text>
          </View>
        }
        renderItem={({ item }) => <PostCard post={item} onDelete={(id) => setPosts(prev => prev.filter(p => p._id !== id))} />}
      />

      <TouchableOpacity style={styles.fab} onPress={scrollToTopAndCompose}>
        <Plus size={24} color="#fff" />
      </TouchableOpacity>

      <NameModal />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitles: { justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '900', color: '#111827', letterSpacing: -0.5 },
  subtitle: { fontSize: 10, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5 },
  headerRight: { justifyContent: 'center' },
  avatarPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, gap: 6 },
  anonAvatar: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#9ca3af' },
  avatarPillText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  listContent: { padding: 16, paddingBottom: 100 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#6b7280' },
  fab: { position: 'absolute', bottom: 24, right: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 }
});
