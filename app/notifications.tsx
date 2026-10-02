import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, SectionList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, MessageCircle, MessageSquare, Megaphone, Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { API_URL } from '../constants/config';
import { timeAgo } from '../utils/time';
import BottomNavBar from '../components/BottomNavBar';
import * as Notifications from 'expo-notifications';

// ─── Config per notification type ──────────────────────────────────────────
const TYPE_CONFIG = {
  comment: {
    icon: MessageSquare,
    iconColor: '#10b981',
    bgColor: '#f0fdf4',
    pillLabel: 'COMMENT',
    pillBg: '#dcfce7',
    pillText: '#16a34a',
    getMessage: (nick: string) => (
      <>
        <Text style={styles.boldText}>{nick}</Text>
        <Text> commented on your post</Text>
      </>
    ),
  },
  reply: {
    icon: MessageCircle,
    iconColor: '#3b82f6',
    bgColor: '#eff6ff',
    pillLabel: 'REPLY',
    pillBg: '#dbeafe',
    pillText: '#2563eb',
    getMessage: (nick: string) => (
      <>
        <Text style={styles.boldText}>{nick}</Text>
        <Text> replied to your comment</Text>
      </>
    ),
  },
  post_created: {
    icon: Megaphone,
    iconColor: '#6366f1',
    bgColor: '#eef2ff',
    pillLabel: 'NEW POST',
    pillBg: '#e0e7ff',
    pillText: '#4338ca',
    getMessage: (nick: string, text?: string, groupId?: string) => (
      <>
        <Text style={styles.boldText}>{nick}</Text>
        <Text>{groupId ? `: "${text || 'sent a post'}"` : ' created a new post nearby'}</Text>
      </>
    ),
  },
  chat_request: {
    icon: MessageCircle,
    iconColor: '#8b5cf6',
    bgColor: '#f3e8ff',
    pillLabel: 'CHAT REQUEST',
    pillBg: '#e9d5ff',
    pillText: '#7e22ce',
    getMessage: (nick: string) => (
      <>
        <Text style={styles.boldText}>{nick}</Text>
        <Text> wants to chat with you</Text>
      </>
    ),
  },
  chat_accepted: {
    icon: MessageCircle,
    iconColor: '#10b981',
    bgColor: '#f0fdf4',
    pillLabel: 'REQUEST ACCEPTED',
    pillBg: '#dcfce7',
    pillText: '#16a34a',
    getMessage: (nick: string) => (
      <>
        <Text style={styles.boldText}>{nick}</Text>
        <Text> accepted your chat request</Text>
      </>
    ),
  },
  new_message: {
    icon: MessageSquare,
    iconColor: '#3b82f6',
    bgColor: '#eff6ff',
    pillLabel: 'NEW MESSAGE',
    pillBg: '#dbeafe',
    pillText: '#2563eb',
    getMessage: (nick: string, text?: string) => (
      <>
        <Text style={styles.boldText}>{nick}</Text>
        <Text>: {text || 'sent a message'}</Text>
      </>
    ),
  },
  member_joined: {
    icon: Users,
    iconColor: '#16a34a',
    bgColor: '#f0fdf4',
    pillLabel: 'NEW MEMBER',
    pillBg: '#dcfce7',
    pillText: '#16a34a',
    getMessage: (nick: string, text?: string) => (
      <>
        <Text style={styles.boldText}>{nick}</Text>
        <Text> {text || 'joined your group'}</Text>
      </>
    ),
  },
};

// ─── Avatar circle with initials ───────────────────────────────────────────
const InitialAvatar = ({ name, color }: { name: string; color: string }) => {
  const initial = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={[styles.avatar, { backgroundColor: color + '22', borderColor: color + '55' }]}>
      <Text style={[styles.avatarText, { color }]}>{initial}</Text>
    </View>
  );
};

// ─── Single notification card ───────────────────────────────────────────────
const NotifCard = ({ item, onPress }: { item: any; onPress: () => void }) => {
  const cfg = TYPE_CONFIG[item.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.comment;
  if (!cfg) return null; // safety guard for unknown types
  const Icon = cfg.icon;
  const isUnread = !item.isRead;
  const pillLabel = item.type === 'member_joined' ? 'NEW MEMBER' : (item.groupId ? 'COMMUNITY' : cfg.pillLabel);
  const pillBg = item.type === 'member_joined' ? '#dcfce7' : (item.groupId ? '#e0e7ff' : cfg.pillBg);
  const pillText = item.type === 'member_joined' ? '#16a34a' : (item.groupId ? '#4338ca' : cfg.pillText);

  return (
    <TouchableOpacity
      style={[styles.card, isUnread && { borderLeftColor: item.groupId ? '#6366f1' : cfg.iconColor, borderLeftWidth: 3 }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {/* Left: Icon container */}
      <View style={[styles.iconWrap, { backgroundColor: item.groupId ? '#eef2ff' : cfg.bgColor }]}>
        <Icon size={20} color={item.groupId ? '#6366f1' : cfg.iconColor} strokeWidth={2.2} />
      </View>

      {/* Middle: content */}
      <View style={styles.cardBody}>
        {/* Top row: avatar + message + unread dot */}
        <View style={styles.topRow}>
          <InitialAvatar name={item.senderNickname} color={item.groupId ? '#6366f1' : cfg.iconColor} />
          <Text style={styles.messageText} numberOfLines={2}>
            {cfg.getMessage(item.senderNickname, item.text, item.groupId)}
          </Text>
          {isUnread && <View style={[styles.unreadDot, { backgroundColor: item.groupId ? '#6366f1' : cfg.iconColor }]} />}
        </View>

        {/* Bottom row: pill badge + time + chevron */}
        <View style={styles.bottomRow}>
          <View style={[styles.pill, { backgroundColor: pillBg }]}>
            <Text style={[styles.pillText, { color: pillText }]}>{pillLabel}</Text>
          </View>
          <Text style={styles.timeText}>{timeAgo(item.createdAt)}</Text>
          <ChevronRight size={14} color="#cbd5e1" style={{ marginLeft: 'auto' }} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function NotificationsScreen() {
  const router = useRouter();
  const { anonymousId } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!anonymousId) return;
    const fetchNotifications = async () => {
      try {
        const res = await fetch(`${API_URL}/notifications/${anonymousId}`);
        const data = await res.json();
        setNotifications(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifications();
  }, [anonymousId]);

  useEffect(() => {
    if (!anonymousId) return;
    fetch(`${API_URL}/notifications/${anonymousId}/read`, { method: 'PUT' }).catch(() => {});
    Notifications.setBadgeCountAsync(0).catch(() => {});
  }, [anonymousId]);

  const { socket } = useAuth();
  useEffect(() => {
    if (!socket) return;
    const handlePostDeleted = (deletedPostId: string) => {
      setNotifications(prev => prev.filter(n => n.postId !== deletedPostId));
    };
    socket.on('postDeleted', handlePostDeleted);
    return () => {
      socket.off('postDeleted', handlePostDeleted);
    };
  }, [socket]);

  // Group into Today / Earlier
  const grouped = (() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayItems: any[] = [];
    const earlierItems: any[] = [];
    notifications.forEach(n => {
      const d = new Date(n.createdAt);
      if (d >= today) todayItems.push(n);
      else earlierItems.push(n);
    });
    const sections: { title: string; data: any[] }[] = [];
    if (todayItems.length) sections.push({ title: 'Today', data: todayItems });
    if (earlierItems.length) sections.push({ title: 'Earlier', data: earlierItems });
    return sections;
  })();

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft size={24} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{unreadCount} new</Text>
            </View>
          )}
        </View>
        <View style={{ width: 32 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0f172a" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📭</Text>
          <Text style={styles.emptyTitle}>All caught up!</Text>
          <Text style={styles.emptySubtitle}>New posts, comments & replies will appear here.</Text>
        </View>
      ) : (
        <SectionList
          sections={grouped}
          keyExtractor={item => item._id}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderText}>{section.title}</Text>
              <View style={styles.sectionLine} />
            </View>
          )}
          renderItem={({ item }) => (
            <NotifCard
              item={item}
              onPress={() => {
                if (item.type === 'chat_request') {
                  router.push('/chats');
                } else if (item.type === 'chat_accepted' || item.type === 'new_message') {
                  router.push(`/chat/${item.chatId}`);
                } else if (item.groupId) {
                  router.push(`/community/${item.groupId}`);
                } else if (item.postId) {
                  router.push(`/post/${item.postId}`);
                } else {
                  router.push('/community');
                }
              }}
            />
          )}
        />
      )}

      <BottomNavBar
        activeTab="none"
        onHomePress={() => router.push('/home')}
        onCommunityPress={() => router.push('/community')}
        onChatsPress={() => router.push('/chats')}
        onProfilePress={() => router.push('/profile')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: '#94a3b8', fontWeight: '500' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 16,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  headerBadge: { backgroundColor: '#ef4444', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  headerBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  backBtn: { padding: 4 },

  // Section
  listContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 120, maxWidth: 960, width: '100%', alignSelf: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, marginTop: 4 },
  sectionHeaderText: { fontSize: 12, fontWeight: '800', color: '#94a3b8', letterSpacing: 1, textTransform: 'uppercase', marginRight: 10 },
  sectionLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },

  // Card
  card: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: '#fff', borderRadius: 18, padding: 14, marginBottom: 10,
    shadowColor: '#0f172a', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
    borderWidth: 1, borderColor: '#f1f5f9', borderLeftWidth: 0,
  },

  // Icon wrap
  iconWrap: {
    width: 44, height: 44, borderRadius: 14,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
    flexShrink: 0,
  },

  // Avatar
  avatar: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 1.5,
    justifyContent: 'center', alignItems: 'center', marginRight: 6, flexShrink: 0,
  },
  avatarText: { fontSize: 11, fontWeight: '900' },

  // Card body
  cardBody: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  messageText: { flex: 1, fontSize: 14, color: '#334155', lineHeight: 20 },
  boldText: { fontWeight: '700', color: '#0f172a' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4, marginLeft: 6, flexShrink: 0 },

  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  pillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  timeText: { fontSize: 12, color: '#94a3b8', fontWeight: '500' },

  // Empty
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 80 },
  emptyEmoji: { fontSize: 56, marginBottom: 20 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#64748b', textAlign: 'center', paddingHorizontal: 32 },
});
