import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, ScrollView, Platform, Share, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Share2, Users, ArrowLeft } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { API_URL } from '../../../constants/config';
import { api } from '../../../services/api';
import PostCard from '../../../components/PostCard';
import BottomNavBar from '../../../components/BottomNavBar';
import SEOHead from '../../../components/SEOHead';

export default function CommunityPostScreen() {
  const router = useRouter();
  const { group: groupParam, post: postParam } = useLocalSearchParams<{ group: string; post: string }>();
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!postParam) return;

    let isMounted = true;
    const fetchPost = async () => {
      try {
        setLoading(true);
        // Try fetching through community route first (supports both group slug and post slug)
        const res = await fetch(`${API_URL}/community/${groupParam || 'main'}/post/${postParam}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted) setPost(data);
          return;
        }

        // Fallback to standard post route
        const fallbackRes = await fetch(`${API_URL}/posts/${postParam}`);
        if (fallbackRes.ok) {
          const data = await fallbackRes.json();
          if (isMounted) setPost(data);
        } else {
          if (isMounted) setPost(null);
        }
      } catch (err) {
        console.error('Error fetching community post:', err);
        if (isMounted) setPost(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPost();
    return () => { isMounted = false; };
  }, [groupParam, postParam]);

  const handleDelete = () => {
    const targetGroup = post?.groupSlug || groupParam || '';
    if (targetGroup) {
      router.replace(`/community/${targetGroup}` as any);
    } else {
      router.replace('/community');
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      const targetGroup = post?.groupSlug || groupParam || '';
      if (targetGroup) {
        router.replace(`/community/${targetGroup}` as any);
      } else {
        router.replace('/community');
      }
    }
  };

  const handleShare = async () => {
    const groupSlug = post?.groupSlug || groupParam || 'community';
    const postSlug = post?.slug || postParam || '';
    const webUrl = `https://aaskitt.com/community/${groupSlug}/${postSlug}`;

    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: post?.text || post?.content || 'Aaskitt Discussion',
            url: webUrl,
          });
          return;
        } catch { /* ignore cancel */ }
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(webUrl);
        Alert.alert('Link Copied', 'Clean post URL copied to clipboard!');
        return;
      }
    }

    try {
      await Share.share({
        title: `${post?.nickname || 'Community'} on Aaskitt`,
        message: `${post?.text || post?.content || 'Check out this discussion on Aaskitt'}\n\n${webUrl}`,
      });
    } catch { /* ignore */ }
  };

  // SEO metadata computation
  const rawText = (post?.text || post?.content || '').trim();
  const postTitle = rawText
    ? (rawText.length > 70 ? rawText.substring(0, 67) + '...' : rawText)
    : `${post?.nickname || 'Community'}'s Post`;
  const postDescription = rawText
    ? (rawText.length > 160 ? rawText.substring(0, 157) + '...' : rawText)
    : `Join this discussion by ${post?.nickname || 'Anonymous'} on Aaskitt.`;
  const groupName = post?.groupName || (groupParam ? groupParam.replace(/-/g, ' ') : 'Community');
  const groupSlug = post?.groupSlug || groupParam || 'community';
  const postSlug = post?.slug || postParam || '';
  const canonicalPath = `/community/${groupSlug}/${postSlug}`;
  const replaceBrowserUrl = (post?.slug && post?.groupSlug)
    ? `/community/${post.groupSlug}/${post.slug}`
    : undefined;

  const jsonLd = post ? {
    '@context': 'https://schema.org',
    '@type': 'DiscussionForumPosting',
    headline: postTitle,
    articleBody: rawText,
    datePublished: post.createdAt,
    author: {
      '@type': 'Person',
      name: post.nickname || 'Anonymous',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Aaskitt',
      url: 'https://aaskitt.com',
    },
  } : undefined;

  return (
    <SafeAreaView style={styles.container}>
      {post ? (
        <SEOHead
          title={`${postTitle} | ${groupName}`}
          description={postDescription}
          canonicalPath={canonicalPath}
          image={post.image || undefined}
          type="article"
          replaceBrowserUrl={replaceBrowserUrl}
          h1={postTitle}
          h2={`Discussion in ${groupName} Community`}
          jsonLd={jsonLd}
        />
      ) : null}

      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft size={24} color="#0f172a" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.headerTitleContainer}
          onPress={() => router.push(`/community/${groupSlug}` as any)}
          activeOpacity={0.7}
        >
          <Users size={16} color="#2563eb" style={{ marginRight: 6 }} />
          <Text style={styles.headerTitle} numberOfLines={1}>{groupName}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleShare} style={styles.shareBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Share2 size={20} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0f172a" />
        </View>
      ) : post ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Breadcrumb on Web */}
          {Platform.OS === 'web' && (
            <View style={styles.breadcrumbBar}>
              <TouchableOpacity onPress={() => router.push('/community')}>
                <Text style={styles.breadcrumbLink}>Community</Text>
              </TouchableOpacity>
              <Text style={styles.breadcrumbDivider}>&rsaquo;</Text>
              <TouchableOpacity onPress={() => router.push(`/community/${groupSlug}` as any)}>
                <Text style={styles.breadcrumbLink}>{groupName}</Text>
              </TouchableOpacity>
              <Text style={styles.breadcrumbDivider}>&rsaquo;</Text>
              <Text style={styles.breadcrumbCurrent} numberOfLines={1}>Discussion</Text>
            </View>
          )}

          {/* Post Card */}
          <PostCard post={post} onDelete={handleDelete} expanded={true} />

          {/* Back to community group CTA */}
          <TouchableOpacity
            style={styles.backToGroupBtn}
            onPress={() => router.push(`/community/${groupSlug}` as any)}
            activeOpacity={0.8}
          >
            <ArrowLeft size={16} color="#2563eb" />
            <Text style={styles.backToGroupText}>View all discussions in {groupName}</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <View style={styles.center}>
          <Text style={styles.errorEmoji}>🗑️</Text>
          <Text style={styles.errorText}>Discussion not found or has been removed.</Text>
          <TouchableOpacity
            onPress={() => router.replace(`/community/${groupParam || ''}` as any)}
            style={styles.homeBtn}
          >
            <Text style={styles.homeBtnText}>Back to Community</Text>
          </TouchableOpacity>
        </View>
      )}

      <BottomNavBar
        activeTab="community"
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '70%',
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  backBtn: { padding: 4 },
  shareBtn: { padding: 4 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  scrollContent: { padding: 16, paddingBottom: 120, maxWidth: 960, width: '100%', alignSelf: 'center' },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  breadcrumbLink: { fontSize: 13, color: '#2563eb', fontWeight: '600' },
  breadcrumbDivider: { marginHorizontal: 8, color: '#94a3b8', fontSize: 14 },
  breadcrumbCurrent: { fontSize: 13, color: '#64748b', fontWeight: '500', flex: 1 },
  backToGroupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    paddingVertical: 12,
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  backToGroupText: { fontSize: 14, fontWeight: '700', color: '#2563eb' },
  errorEmoji: { fontSize: 40 },
  errorText: { color: '#64748b', fontSize: 16, fontWeight: '500' },
  homeBtn: { backgroundColor: '#0f172a', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20, marginTop: 8 },
  homeBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
