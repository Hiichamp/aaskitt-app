import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { api } from '../../services/api';
import PostCard from '../../components/PostCard';
import BottomNavBar from '../../components/BottomNavBar';
import SEOHead from '../../components/SEOHead';

export default function PostScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const fetchPost = async () => {
      try {
        const data = await api.getPost(id as string);
        if (data.error) {
          setPost(null);
        } else {
          setPost(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPost();
  }, [id]);

  const handleDelete = () => {
    router.replace('/community');
  };

  const handleBack = () => {
    // Safe back — if app was opened cold from notification, go to community instead
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/community');
    }
  };

  const rawText = (post?.text || post?.content || '').trim();
  const postTitle = rawText ? (rawText.length > 70 ? rawText.substring(0, 67) + '...' : rawText) : 'Discussion Post';
  const groupName = post?.groupName || 'Community';
  const gSlug = post?.groupSlug || post?.groupId || 'community';
  const pSlug = post?.slug || (typeof id === 'string' ? id : '');
  const canonicalPath = `/community/${gSlug}/${pSlug}`;
  const replaceBrowserUrl = (post?.slug && post?.groupSlug) ? `/community/${post.groupSlug}/${post.slug}` : undefined;

  return (
    <SafeAreaView style={styles.container}>
      {post ? (
        <SEOHead
          title={`${postTitle} | ${groupName}`}
          description={rawText || `Join the discussion on Aaskitt`}
          canonicalPath={canonicalPath}
          image={post.image || undefined}
          type="article"
          replaceBrowserUrl={replaceBrowserUrl}
          h1={postTitle}
          h2={`in ${groupName} Community`}
        />
      ) : null}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0f172a" />
        </View>
      ) : post ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Auto-expand comments on post detail — user came here to see the post */}
          <PostCard post={post} onDelete={handleDelete} expanded={true} />
        </ScrollView>
      ) : (
        <View style={styles.center}>
          <Text style={styles.errorEmoji}>🗑️</Text>
          <Text style={styles.errorText}>Post not found or deleted.</Text>
          <TouchableOpacity onPress={() => router.replace('/community')} style={styles.homeBtn}>
            <Text style={styles.homeBtnText}>Go to Community</Text>
          </TouchableOpacity>
        </View>
      )}

      <BottomNavBar 
        activeTab="none"
        onHomePress={() => router.push('/shop')}
        onCommunityPress={() => router.push('/community')}
        onChatsPress={() => router.push('/chats')}
        onProfilePress={() => router.push('/profile')} 
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 16,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
    maxWidth: 960, width: '100%', alignSelf: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  backBtn: { padding: 4 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  scrollContent: { padding: 16, paddingBottom: 120, maxWidth: 960, width: '100%', alignSelf: 'center' },
  errorEmoji: { fontSize: 40 },
  errorText: { color: '#64748b', fontSize: 16, fontWeight: '500' },
  homeBtn: { backgroundColor: '#0f172a', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20, marginTop: 8 },
  homeBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});

