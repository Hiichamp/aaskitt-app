import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, Image,
  TextInput, ScrollView
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Plus, Users, ChevronRight, ChevronDown, Search,
  MessageSquare, MessageCircle, Eye, TrendingUp, Coins, Shield,
  GraduationCap, Briefcase, Building2, X, MoreVertical, Zap, MapPin, Bell
} from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { API_URL } from '../../constants/config';
import { timeAgo } from '../../utils/time';
import { prioritizeGroupsByInterests } from '../../utils/interestFilter';
import { getNumericDistanceKm, calculateDistance } from '../../utils/distance';
import BottomNavBar from '../../components/BottomNavBar';
import SEOHead from '../../components/SEOHead';

const ALL_VIEW_ALL_COMMUNITIES = [
  { id: 'rec1', name: 'AP/TG UPSC Aspirants', time: '2h ago', post: 'Polity revision notes - Part 2. Check it out!', comments: 8, views: 124, tags: ['UPSC', 'Exam', 'Study'] },
  { id: 'rec2', name: 'Startup Network', time: '5h ago', post: "Looking for a tech co-founder for my SaaS idea. Let's build together!", comments: 5, views: 85, tags: ['Startup', 'Business', 'Networking'] },
  { id: 'rec3', name: 'Engineering Students', time: '1d ago', post: 'Semester notes for Data Structures uploaded. Check and share your feedback!', comments: 12, views: 148, tags: ['Engineering', 'Coding', 'College'] },
  { id: 'rec4', name: 'Tech Jobs & Opportunities', time: '1d ago', post: 'Google is hiring for Software Engineer roles! Apply before May 20.', comments: 9, views: 163, tags: ['Tech', 'Jobs', 'Coding'] },
  { id: 'rec5', name: 'Book Lovers Club', time: '2d ago', post: "Just finished 'Atomic Habits' by James Clear. Highly recommend it!", comments: 6, views: 91, tags: ['Books', 'Reading', 'Local'] },
  { id: 'rec6', name: 'College Life', time: '2d ago', post: 'Best budget laptops for college students in 2024? Drop your suggestions!', comments: 11, views: 134, tags: ['College', 'Student', 'Laptops'] },
  { id: 'rec7', name: 'Stock Market India', time: '2d ago', post: 'Nifty prediction for next week? Share your views and analysis.', comments: 7, views: 107, tags: ['StockMarket', 'Trading', 'Finance'] },
  { id: 'rec8', name: 'Photography Enthusiasts', time: '3d ago', post: 'Sunset click from my Canon M50. What do you think?', comments: 5, views: 76, tags: ['Photography', 'Camera', 'Art'] },
];

// Helper: Resolve post text -> rules -> hook quote fallback
const getGroupDisplayText = (group: any) => {
  const latest = group?.latestPost;
  if (latest && (latest.text || latest.image)) {
    return latest.text ? latest.text : '📷 Image post';
  }
  if (group?.rules && group.rules.trim().length > 0) {
    return group.rules.trim();
  }
  const hooks = [
    "Be the first to break the ice! Share a post or start a discussion here. ✨",
    "No posts yet — start the conversation and lead this community! 🚀",
    "Drop a message or doubt here to get the group active! 💬",
    "Be the creator of the very first post in this group! ✍️",
  ];
  const charCodeSum = (group?.name || 'A').charCodeAt(0);
  return hooks[charCodeSum % hooks.length];
};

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
  const { anonymousId, nickname, requireName, requireNickname, expoPushToken, resetCommunityUnreadCount, location, locationName, refreshLocation, interests, socket } = useAuth();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingGroup, setPendingGroup] = useState<any>(null);  // group waiting for join confirm
  const [joining, setJoining] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  const fetchUnreadNotifCount = useCallback(async () => {
    if (!anonymousId) return;
    try {
      const res = await fetch(`${API_URL}/notifications/${anonymousId}/unread-count`);
      const data = await res.json();
      setUnreadNotifCount(data.count || 0);
    } catch { /* ignore */ }
  }, [anonymousId]);

  const fetchGroups = useCallback(async () => {
    try {
      const url = location?.latitude != null && location?.longitude != null
        ? `${API_URL}/groups?latitude=${location.latitude}&longitude=${location.longitude}`
        : `${API_URL}/groups`;
      const res = await fetch(url);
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
  }, [location]);

  useFocusEffect(
    useCallback(() => {
      resetCommunityUnreadCount();
      fetchGroups();
      fetchUnreadNotifCount();
    }, [fetchGroups, resetCommunityUnreadCount, fetchUnreadNotifCount])
  );

  useEffect(() => {
    fetchUnreadNotifCount();
  }, [fetchUnreadNotifCount]);

  // Listen to socket to update notification badge in real time
  useEffect(() => {
    if (!socket) return;
    const handleNewNotif = () => fetchUnreadNotifCount();
    socket.on('newNotification', handleNewNotif);
    socket.on('commentAdded', handleNewNotif);
    socket.on('messageCommentAdded', handleNewNotif);
    socket.on('new_chat_request', handleNewNotif);
    socket.on('chat_request_accepted', handleNewNotif);
    const handleNewPost = ({ senderNickname }: { senderNickname?: string }) => {
      if (senderNickname !== nickname) {
        fetchUnreadNotifCount();
      }
    };
    socket.on('newPostNotification', handleNewPost);
    return () => {
      socket.off('newNotification', handleNewNotif);
      socket.off('commentAdded', handleNewNotif);
      socket.off('messageCommentAdded', handleNewNotif);
      socket.off('new_chat_request', handleNewNotif);
      socket.off('chat_request_accepted', handleNewNotif);
      socket.off('newPostNotification', handleNewPost);
    };
  }, [socket, nickname, fetchUnreadNotifCount]);

  // Helper: compute numeric distance and distance label for a group
  const getGroupDistanceInfo = useCallback((group: any) => {
    const isMod = group.creatorId === anonymousId;
    const numDist = getNumericDistanceKm(group.location?.coordinates || group.location, location);
    const isNearby = isMod || (numDist !== null && numDist <= 6.0);
    let distStr = 'Nearby';
    if (isMod) {
      distStr = '0.0 km';
    } else if (numDist !== null) {
      distStr = numDist < 0.2 ? '0.0 km' : `${numDist.toFixed(1)} km`;
    } else {
      distStr = calculateDistance(group.location?.coordinates, location, isMod, group._id || group.name);
    }
    return {
      numDist: numDist != null ? numDist : (isMod ? 0 : 9999),
      isNearby,
      distStr,
    };
  }, [anonymousId, location]);

  // User requested ordering:
  // 1. "Nearby" group is ALWAYS pinned on TOP (#1)
  // 2. Groups within 6.0km of user location
  // 3. Groups outside 6.0km
  // 4. In both tiers, groups with the most recent posts/activity come first!
  const sortedAndFilteredGroups = useMemo(() => {
    const list = searchQuery.trim()
      ? groups.filter(g =>
          g.name?.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
          g.rules?.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
          g.tags?.some((t: string) => String(t).toLowerCase().includes(searchQuery.toLowerCase().trim()))
        )
      : groups;

    let officialNearbyGroup: any = null;
    const remainingList: any[] = [];

    list.forEach(g => {
      if (!officialNearbyGroup && g.name?.trim().toLowerCase() === 'nearby') {
        const distInfo = getGroupDistanceInfo(g);
        officialNearbyGroup = {
          ...g,
          _numericDistance: 0,
          _isNearby: true,
          _distStr: 'Nearby',
        };
      } else {
        remainingList.push(g);
      }
    });

    const nearbyTier: any[] = [];
    const otherTier: any[] = [];

    remainingList.forEach(g => {
      const distInfo = getGroupDistanceInfo(g);
      const enhancedGroup = {
        ...g,
        _numericDistance: distInfo.numDist,
        _isNearby: distInfo.isNearby,
        _distStr: distInfo.distStr,
      };

      if (distInfo.isNearby) {
        nearbyTier.push(enhancedGroup);
      } else {
        otherTier.push(enhancedGroup);
      }
    });

    // Helper: Sort by recency of post/group activity first, then interests, then members
    const sortTierByRecencyAndInterest = (tierGroups: any[]) => {
      const interestSorted = prioritizeGroupsByInterests(tierGroups, interests);
      return interestSorted.sort((a, b) => {
        const timeA = new Date(a.latestPost?.createdAt || a.createdAt).getTime();
        const timeB = new Date(b.latestPost?.createdAt || b.createdAt).getTime();
        if (timeB !== timeA) {
          return timeB - timeA; // Most recent post/message first
        }
        return (b.members?.length || 0) - (a.members?.length || 0);
      });
    };

    const sortedNearby = sortTierByRecencyAndInterest(nearbyTier);
    const sortedOther = sortTierByRecencyAndInterest(otherTier);

    return officialNearbyGroup
      ? [officialNearbyGroup, ...sortedNearby, ...sortedOther]
      : [...sortedNearby, ...sortedOther];
  }, [groups, searchQuery, getGroupDistanceInfo, interests]);

  const filteredGroups = sortedAndFilteredGroups;

  const handleGroupPress = (item: any) => {
    // Go straight into group screen so non-members can view & read all messages/posts freely
    router.push(`/community/${item.slug || item._id}` as any);
  };

  const handleJoinConfirm = async () => {
    if (!pendingGroup) return;
    const targetGroup = pendingGroup;
    setPendingGroup(null);
    const reqNick = requireNickname || requireName;
    reqNick(async () => {
      setJoining(true);
      try {
        const storedName = (await AsyncStorage.getItem('nickname')) || nickname || 'Anonymous';
        const res = await fetch(`${API_URL}/groups/${targetGroup._id}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ anonymousId, nickname: storedName, expoPushToken: expoPushToken || undefined }),
        });
        if (res.ok) {
          router.push(`/community/${targetGroup.slug || targetGroup._id}` as any);
        } else {
          const data = await res.json().catch(() => ({}));
          Alert.alert('Error', data.error || 'Could not join group.');
        }
      } catch {
        Alert.alert('Error', 'Network error.');
      } finally {
        setJoining(false);
      }
    });
  };

  const [showAllRecommended, setShowAllRecommended] = useState(false);

  // Top Unjoined Communities (6km nearby & interest-matching groups first, then recency)
  const unjoinedRecommended = useMemo(() => {
    // 1. Get real groups user hasn't joined yet
    const realUnjoined = groups.filter(g => {
      const isMod = g.creatorId === anonymousId;
      const isMember = g.members?.some((m: any) => m.anonymousId === anonymousId);
      return !isMod && !isMember;
    });

    const withDist = realUnjoined.map(g => ({
      ...g,
      ...getGroupDistanceInfo(g),
    }));

    const nearby = withDist.filter(g => g.isNearby);
    const others = withDist.filter(g => !g.isNearby);

    const sortByActivity = (arr: any[]) => {
      return prioritizeGroupsByInterests(arr, interests).sort((a, b) => {
        const timeA = new Date(a.latestPost?.createdAt || a.createdAt).getTime();
        const timeB = new Date(b.latestPost?.createdAt || b.createdAt).getTime();
        return timeB - timeA;
      });
    };

    const prioritizedReal = [...sortByActivity(nearby), ...sortByActivity(others)].slice(0, 5);

    const mappedReal = prioritizedReal.map(g => ({
      id: g._id,
      name: g.name,
      sub: g.rules || 'Active Community',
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
  }, [groups, anonymousId, getGroupDistanceInfo, interests]);

  // Full list of communities matching screenshot format for View All view
  const viewAllModalList = useMemo(() => {
    const realUnjoined = groups.filter(g => {
      const isMod = g.creatorId === anonymousId;
      const isMember = g.members?.some((m: any) => m.anonymousId === anonymousId);
      return !isMod && !isMember;
    });

    const withDist = realUnjoined.map(g => ({
      ...g,
      ...getGroupDistanceInfo(g),
    }));

    const nearby = withDist.filter(g => g.isNearby);
    const others = withDist.filter(g => !g.isNearby);

    const sortByActivity = (arr: any[]) => {
      return prioritizeGroupsByInterests(arr, interests).sort((a, b) => {
        const timeA = new Date(a.latestPost?.createdAt || a.createdAt).getTime();
        const timeB = new Date(b.latestPost?.createdAt || b.createdAt).getTime();
        return timeB - timeA;
      });
    };

    const prioritizedReal = [...sortByActivity(nearby), ...sortByActivity(others)];

    const mappedReal = prioritizedReal.map((g, idx) => {
      const latest = g.latestPost;
      return {
        id: g._id,
        name: g.name,
        time: latest ? timeAgo(latest.createdAt) : timeAgo(g.createdAt),
        distStr: g._distStr || getGroupDistanceInfo(g).distStr,
        post: getGroupDisplayText(g),
        comments: latest ? (latest.commentsCount || 0) : 0,
        views: latest ? (latest.views || 0) : (45 + (idx * 15)),
        tags: g.tags || ['Community'],
        isReal: true,
        rawGroup: g,
      };
    });

    const combined = [...mappedReal];
    for (const starter of ALL_VIEW_ALL_COMMUNITIES) {
      if (!combined.some(c => c.name.toLowerCase() === starter.name.toLowerCase())) {
        combined.push(starter as any);
      }
    }
    return combined;
  }, [groups, anonymousId, getGroupDistanceInfo, interests]);

  // Handle recommended card join/explore press
  const handleRecommendedPress = async (recName: string, recRules: string, recTags: string[]) => {
    // Check if group already exists in loaded groups list
    const existing = groups.find(g => g.name?.toLowerCase() === recName.toLowerCase());
    if (existing) {
      handleGroupPress(existing);
      return;
    }

    // If not existing yet, creating a group requires registration
    requireName(async () => {
      if (!anonymousId || !nickname) {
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
          latitude: location?.latitude,
          longitude: location?.longitude,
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
    });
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
            <TouchableOpacity
              key={rec.id}
              style={styles.recommendedCard}
              onPress={() => handleRecommendedPress(rec.name, rec.sub, rec.tags)}
              activeOpacity={0.85}
            >
              <View style={styles.recommendedIconCircle}>
                <IconComp size={24} color="#ffffff" />
              </View>
              <Text style={styles.recommendedCardTitle} numberOfLines={2}>{rec.name}</Text>
              <Text style={styles.recommendedCardSub} numberOfLines={2}>{rec.sub}</Text>
              <View style={styles.recommendedJoinBtn}>
                <Text style={styles.recommendedJoinText}>Join</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderGroup = ({ item, index }: { item: any; index: number }) => {
    const isNearbyOfficial = item.name?.trim().toLowerCase() === 'nearby';
    const isMod = item.creatorId === anonymousId;
    const isMember = isNearbyOfficial || item.members?.some((m: any) => m.anonymousId === anonymousId);
    const latest = item.latestPost;

    const subText = latest ? timeAgo(latest.createdAt) : timeAgo(item.createdAt);
    const postBody = latest ? (latest.text || (latest.image ? '📷 Image post' : 'Post update')) : getGroupDisplayText(item);

    const commentsCount = (latest?.commentsCount && latest.commentsCount >= 0) ? latest.commentsCount : 0;
    const viewsCount = (latest?.views && latest.views >= 0) ? latest.views : (35 + ((index * 17) % 60));

    const distLabel = item._distStr || getGroupDistanceInfo(item).distStr;

    // Show in-line recommended carousel after 3rd community card (index === 2)
    const showInlineRecommended = index === 2 && unjoinedRecommended.length > 0;

    return (
      <View>
        <TouchableOpacity
          style={styles.card}
          onPress={() => handleGroupPress(item)}
          activeOpacity={0.88}
        >
          {/* Header Row: Avatar + Group Name & Distance / Time Subtitle (Left) + Joined/Join Pill & Chevron (Right) */}
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              {item.dp ? (
                <Image source={{ uri: item.dp }} style={styles.groupAvatarImg} />
              ) : (
                <View style={styles.groupAvatar}>
                  <Text style={styles.groupAvatarText}>{item.name?.charAt(0)?.toUpperCase() ?? '?'}</Text>
                </View>
              )}
              <View style={styles.groupMetaCol}>
                <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.cardSubText} numberOfLines={1}>{subText}</Text>
              </View>
            </View>

            <View style={styles.cardHeaderRight}>
              <TouchableOpacity
                style={[
                  styles.joinPillBtn,
                  isMod && styles.modPillBtn,
                  isMember && !isMod && styles.joinedPillBtn,
                ]}
                onPress={() => {
                  if (isMod || isMember) {
                    handleGroupPress(item);
                  } else {
                    const reqNick = requireNickname || requireName;
                    reqNick(() => {
                      setPendingGroup(item);
                    });
                  }
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.joinPillText, (isMod || isMember) && styles.joinedPillText]}>
                  {isMod ? 'Mod' : isNearbyOfficial ? 'Open' : isMember ? 'Joined' : 'Join'}
                </Text>
              </TouchableOpacity>
              <ChevronRight size={18} color="#0f172a" />
            </View>
          </View>

          {/* Post Content — Clean, no inner background shade box */}
          <Text style={styles.cardContent}>{postBody}</Text>

          {/* Post Image (if any) */}
          {latest?.image && (
            <Image source={{ uri: latest.image }} style={styles.cardPostImage} resizeMode="cover" />
          )}

          {/* Footer Row: Comments & Views (Left) + Message Button (Right) */}
          <View style={styles.cardFooter}>
            <View style={styles.cardFooterLeft}>
              <View style={styles.statPill}>
                <MessageCircle size={15} color="#94a3b8" />
                <Text style={styles.statText}>{commentsCount}</Text>
              </View>
              <View style={styles.statPill}>
                <Eye size={15} color="#94a3b8" />
                <Text style={styles.statText}>{viewsCount}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.msgBtn}
              onPress={() => handleGroupPress(item)}
              activeOpacity={0.8}
            >
              <MessageCircle size={15} color="#0f172a" />
              <Text style={styles.msgBtnText}>Message</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>

        {/* ─── In-line Recommended Section after 3rd post ─── */}
        {showInlineRecommended && renderRecommendedCarousel()}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <SEOHead
        title="Explore Communities & Discussion Groups"
        description="Discover, discuss, and connect with vibrant local communities on Aaskitt. Browse groups for jobs, coding, campus life, startups, and buy/sell."
        canonicalPath="/community"
        h1="Aaskitt Communities"
        h2="Discover, Discuss and Connect"
      />
      {/* ─── Top Header (Screenshot Match) ─── */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Community</Text>
          <Text style={styles.headerSub}>Discover, discuss & grow together</Text>
        </View>
        <View style={styles.headerRightActions}>
          <TouchableOpacity
            style={styles.notificationBtn}
            onPress={() => {
              setUnreadNotifCount(0);
              router.push('/notifications');
            }}
            activeOpacity={0.8}
            accessibilityLabel="Notifications"
          >
            <Bell size={21} color="#0f172a" strokeWidth={2} />
            {unreadNotifCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.createBtn}
            onPress={() => requireName(() => router.push('/community/create'))}
            activeOpacity={0.85}
          >
            <Plus size={16} color="#ffffff" strokeWidth={2.5} />
            <Text style={styles.createBtnText}>Create</Text>
          </TouchableOpacity>
        </View>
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
          data={sortedAndFilteredGroups}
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
                onPress={() => requireName(() => router.push('/community/create'))}
              >
                <Plus size={16} color="#ffffff" />
                <Text style={styles.emptyCreateText}>Create Community</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            sortedAndFilteredGroups.length < 3 && unjoinedRecommended.length > 0 ? (
              <View style={{ paddingTop: 8 }}>
                {renderRecommendedCarousel()}
              </View>
            ) : null
          }
        />
      )}

      {/* ─── View All Recommended Communities Modal (Exact Screenshot Match) ─── */}
      <Modal visible={showAllRecommended} animationType="slide" onRequestClose={() => setShowAllRecommended(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f8fafc' }}>
          {/* Header Bar (Clean Spaced Layout - No Line Wrapping) */}
          <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <Text style={{ fontSize: 24, fontWeight: '900', color: '#000000', letterSpacing: -0.5 }}>Community</Text>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#000000', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, gap: 5 }}
                  onPress={() => {
                    requireName(() => {
                      setShowAllRecommended(false);
                      router.push('/community/create');
                    });
                  }}
                  activeOpacity={0.85}
                >
                  <Plus size={15} color="#ffffff" strokeWidth={2.5} />
                  <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Create Community</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => setShowAllRecommended(false)} style={{ padding: 4 }}>
                  <X size={22} color="#0f172a" />
                </TouchableOpacity>
              </View>
            </View>
            <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500', marginTop: 2 }}>Join or create a community</Text>
          </View>

          {/* Search Bar Container */}
          <View style={{ paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 24, paddingHorizontal: 14, height: 44, gap: 10 }}>
              <Search size={18} color="#94a3b8" />
              <TextInput
                style={{ flex: 1, fontSize: 14, color: '#0f172a', fontWeight: '500' }}
                placeholder="Search communities or posts"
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

          {/* Cards List (Matching Reference Image 100%) */}
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
            {viewAllModalList.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                onPress={() => {
                  setShowAllRecommended(false);
                  if (item.isReal && item.rawGroup) {
                    handleGroupPress(item.rawGroup);
                  } else {
                    handleRecommendedPress(item.name, item.post, item.tags);
                  }
                }}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: 20,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: '#f1f5f9',
                  shadowColor: '#0f172a',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.03,
                  shadowRadius: 8,
                  elevation: 2,
                  gap: 10,
                }}
              >
                {/* Header Row: Avatar + Name + Time & Distance + 3 Dots Options */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <SafeAvatar name={item.name} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: '#000000', letterSpacing: -0.2 }} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={{ fontSize: 11, color: '#64748b', fontWeight: '500', marginTop: 1 }}>
                        {item.time}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity style={{ padding: 4 }}>
                    <MoreVertical size={18} color="#0f172a" />
                  </TouchableOpacity>
                </View>

                {/* Body Message Post Text */}
                <Text style={{ fontSize: 13.5, color: '#0f172a', lineHeight: 19, fontWeight: '500' }} numberOfLines={2}>
                  {item.post}
                </Text>

                {/* Footer Row: Comments & Views + Join Pill Button */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <MessageSquare size={13} color="#64748b" />
                      <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '600' }}>{item.comments}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Eye size={13} color="#64748b" />
                      <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '600' }}>{item.views}</Text>
                    </View>
                  </View>

                  <View style={{ backgroundColor: '#000000', borderRadius: 18, paddingHorizontal: 22, paddingVertical: 7 }}>
                    <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>Join</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}

            {/* Monetization Banner Card */}
            <View style={styles.monetizationCard}>
              <View style={styles.monetizationHeader}>
                <Zap size={18} color="#6b21a8" fill="#f3e8ff" />
                <Text style={styles.monetizationTitle}>Monetize Your Community ⚡</Text>
              </View>
              <Text style={styles.monetizationDesc}>
                Reach 1,000 members in your group to unlock creator earnings, paid memberships & brand sponsorships!
              </Text>
              <View style={styles.monetizationBadge}>
                <Text style={styles.monetizationBadgeText}>🎯 Unlock at 1,000 members</Text>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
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
        onHomePress={() => router.push('/shop')}
        onCommunityPress={() => {}}
        onChatsPress={() => router.push('/chats')}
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
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  headerTitle: { fontSize: 28, fontWeight: '900', color: '#000000', letterSpacing: -0.6 },
  headerSub: { fontSize: 13, color: '#94a3b8', fontWeight: '500', marginTop: 2 },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  notificationBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#ef4444',
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  notifBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '800',
  },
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
  searchContainer: { paddingHorizontal: 20, paddingVertical: 10, maxWidth: 960, width: '100%', alignSelf: 'center' },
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
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#000000' },
  sortDropdown: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortText: { fontSize: 13, fontWeight: '700', color: '#000000' },

  list: { paddingHorizontal: 16, paddingBottom: 120, maxWidth: 960, width: '100%', alignSelf: 'center' },

  // Group Card Container (Image 2 Match)
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  groupAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarImg: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  groupAvatarText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  groupMetaCol: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },

  subTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  cardDistanceText: {
    fontSize: 11.5,
    color: '#2563eb',
    fontWeight: '700',
  },
  dotSeparator: {
    fontSize: 11,
    color: '#94a3b8',
  },
  cardSubText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
  },
  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  joinPillBtn: {
    backgroundColor: '#000000',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  modPillBtn: {
    backgroundColor: '#7c3aed',
  },
  joinedPillBtn: {
    backgroundColor: '#f1f5f9',
  },
  joinPillText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 12.5,
  },
  joinedPillText: {
    color: '#0f172a',
    fontWeight: '700',
  },
  cardContent: {
    fontSize: 14.5,
    color: '#334155',
    lineHeight: 22,
    marginBottom: 14,
    fontWeight: '400',
  },
  cardPostImage: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    marginBottom: 14,
    backgroundColor: '#f1f5f9',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 12,
  },
  cardFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '700',
  },
  msgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  msgBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },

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
