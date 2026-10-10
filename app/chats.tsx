import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { MessageSquare, Clock, ChevronRight, ArrowLeft } from 'lucide-react-native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { timeAgo } from '../utils/time';
import BottomNavBar from '../components/BottomNavBar';

export default function ChatsScreen() {
  const router = useRouter();
  const { anonymousId, socket } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [chats, setChats] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'requests' | 'chats'>('requests');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [onlineSet, setOnlineSet] = useState<Set<string>>(new Set());

  const fetchData = useCallback(async () => {
    if (!anonymousId) return;
    try {
      const [reqs, myChats] = await Promise.all([
        api.getChatRequests(anonymousId),
        api.getMyChats(anonymousId),
      ]);
      setRequests(Array.isArray(reqs) ? reqs : []);
      setChats(Array.isArray(myChats) ? myChats : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [anonymousId]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  useEffect(() => { fetchData(); }, [fetchData]);

  // Online presence
  useEffect(() => {
    if (!socket) return;
    const handleOnline = ({ anonymousId: id }: any) => setOnlineSet(s => new Set([...s, id]));
    const handleOffline = ({ anonymousId: id }: any) => setOnlineSet(s => { const n = new Set(s); n.delete(id); return n; });
    socket.on('user_online', handleOnline);
    socket.on('user_offline', handleOffline);
    const onRefresh = () => fetchData();
    socket.on('new_chat_request', onRefresh);
    socket.on('chat_request_accepted', onRefresh);
    socket.on('new_message', onRefresh);
    socket.on('chat_deleted', onRefresh);
    return () => {
      socket.off('user_online', handleOnline);
      socket.off('user_offline', handleOffline);
      socket.off('new_chat_request', onRefresh);
      socket.off('chat_request_accepted', onRefresh);
      socket.off('new_message', onRefresh);
      socket.off('chat_deleted', onRefresh);
    };
  }, [socket, fetchData]);

  const handleAccept = async (requestId: string) => {
    setActionLoading(requestId);
    try {
      await api.acceptChatRequest(requestId);
      await fetchData();
      setActiveTab('chats');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDecline = async (requestId: string) => {
    setActionLoading(requestId);
    try {
      await api.declineChatRequest(requestId);
      setRequests(prev => prev.filter(r => r._id !== requestId));
    } finally {
      setActionLoading(null);
    }
  };

  const getAvatar = (name: string, size = 44, isOnline = false) => (
    <View style={{ position: 'relative' }}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>{(name || 'A').charAt(0).toUpperCase()}</Text>
      </View>
      {isOnline && <View style={styles.onlineDot} />}
    </View>
  );

  const renderRequest = ({ item }: { item: any }) => {
    const isOnline = onlineSet.has(item.fromAnonymousId);
    return (
      <View style={styles.requestCard}>
        {getAvatar(item.fromNickname, 46, isOnline)}
        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>{item.fromNickname}</Text>
            <Text style={styles.cardTime}>{timeAgo(item.createdAt)}</Text>
          </View>
          <Text style={styles.firstMsg} numberOfLines={2}>"{item.firstMessage}"</Text>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.acceptBtn}
              onPress={() => handleAccept(item._id)}
              disabled={actionLoading === item._id}
            >
              {actionLoading === item._id
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.acceptText}>✓ Accept</Text>
              }
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.declineBtn}
              onPress={() => handleDecline(item._id)}
              disabled={actionLoading === item._id}
            >
              <Text style={styles.declineText}>Decline</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderChat = ({ item }: { item: any }) => {
    const isFromMe = item.fromAnonymousId === anonymousId;
    const otherNickname = isFromMe ? item.toNickname : item.fromNickname;
    const otherId = isFromMe ? item.toAnonymousId : item.fromAnonymousId;
    const isOnline = onlineSet.has(otherId);
    const lastMsg = item.lastMessage;
    const unread = (item.unreadCount || 0) > 0;

    return (
      <TouchableOpacity
        style={styles.chatCard}
        onPress={() => {
          setChats(prev => prev.map(c => c._id === item._id ? { ...c, unreadCount: 0 } : c));
          router.push(`/chat/${item._id}` as any);
        }}
        activeOpacity={0.85}
      >
        {getAvatar(otherNickname, 46, isOnline)}
        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardName}>{otherNickname}</Text>
            <Text style={styles.cardTime}>{lastMsg ? timeAgo(lastMsg.createdAt) : timeAgo(item.createdAt)}</Text>
          </View>
          <View style={styles.lastMsgRow}>
            <Text
              style={[styles.lastMsgText, unread && styles.lastMsgUnread]}
              numberOfLines={1}
            >
              {lastMsg
                ? (lastMsg.fromAnonymousId === anonymousId ? `You: ${lastMsg.text}` : lastMsg.text)
                : item.firstMessage}
            </Text>
            {unread && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>{item.unreadCount > 9 ? '9+' : item.unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
        <ChevronRight size={16} color="#cbd5e1" />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Messages</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'requests' && styles.tabActive]}
          onPress={() => setActiveTab('requests')}
        >
          <Clock size={13} color={activeTab === 'requests' ? '#fff' : '#64748b'} />
          <Text style={[styles.tabText, activeTab === 'requests' && styles.tabTextActive]}>
            Requests{requests.length > 0 ? ` (${requests.length})` : ''}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'chats' && styles.tabActive]}
          onPress={() => setActiveTab('chats')}
        >
          <MessageSquare size={13} color={activeTab === 'chats' ? '#fff' : '#64748b'} />
          <Text style={[styles.tabText, activeTab === 'chats' && styles.tabTextActive]}>
            Chats{chats.length > 0 ? ` (${chats.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#0f172a" size="large" /></View>
      ) : activeTab === 'requests' ? (
        <FlatList
          data={requests}
          keyExtractor={i => i._id}
          renderItem={renderRequest}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor="#0f172a" />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>📭</Text>
              <Text style={styles.emptyTitle}>No Requests</Text>
              <Text style={styles.emptySub}>When someone messages you from a post,{'\n'}it'll show up here.</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={chats}
          keyExtractor={i => i._id}
          renderItem={renderChat}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor="#0f172a" />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>💬</Text>
              <Text style={styles.emptyTitle}>No Chats Yet</Text>
              <Text style={styles.emptySub}>Accept a request to start{'\n'}chatting anonymously.</Text>
            </View>
          }
        />
      )}

      <BottomNavBar
        activeTab="chats"
        onHomePress={() => router.push('/shop')}
        onCommunityPress={() => router.push('/community')}
        onChatsPress={() => {}}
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
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '900', color: '#0f172a', letterSpacing: -0.3 },

  tabRow: { flexDirection: 'row', gap: 10, padding: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', maxWidth: 960, width: '100%', alignSelf: 'center' },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 12, backgroundColor: '#f1f5f9' },
  tabActive: { backgroundColor: '#0f172a' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  tabTextActive: { color: '#fff' },

  list: { padding: 14, paddingBottom: 120, maxWidth: 960, width: '100%', alignSelf: 'center' },

  avatar: { backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
  onlineDot: { position: 'absolute', bottom: 1, right: 1, width: 11, height: 11, borderRadius: 6, backgroundColor: '#22c55e', borderWidth: 2, borderColor: '#fff' },

  requestCard: {
    flexDirection: 'row', gap: 12, alignItems: 'flex-start',
    backgroundColor: '#fff', borderRadius: 18, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#f1f5f9',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  chatCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff', borderRadius: 18, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#f1f5f9',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  cardName: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  cardTime: { fontSize: 11, color: '#94a3b8', fontWeight: '600' },

  firstMsg: { fontSize: 13, color: '#475569', lineHeight: 19, fontStyle: 'italic', marginBottom: 10 },

  actionRow: { flexDirection: 'row', gap: 8 },
  acceptBtn: { flex: 1, backgroundColor: '#0f172a', paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  acceptText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  declineBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1.5, borderColor: '#e2e8f0' },
  declineText: { fontSize: 13, fontWeight: '600', color: '#94a3b8' },

  lastMsgRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lastMsgText: { flex: 1, fontSize: 13, color: '#64748b' },
  lastMsgUnread: { color: '#0f172a', fontWeight: '700' },
  unreadBadge: { backgroundColor: '#0ea5e9', minWidth: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  unreadBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },

  empty: { alignItems: 'center', marginTop: 70 },
  emptyEmoji: { fontSize: 52, marginBottom: 14 },
  emptyTitle: { fontSize: 19, fontWeight: '800', color: '#0f172a', marginBottom: 6 },
  emptySub: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 22 },
});
