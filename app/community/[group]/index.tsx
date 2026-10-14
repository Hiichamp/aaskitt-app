import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, Alert, ScrollView,
  TouchableOpacity, KeyboardAvoidingView, Platform, Keyboard,
  Animated, Image, ActivityIndicator, Share, ActionSheetIOS, Modal, Linking
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Send, X, ChevronLeft, CornerDownLeft, ImageIcon, Share2, Shield, Trash2, Ban, MoreHorizontal, MessageSquare, Eye, Users, Sparkles, MapPin, RotateCw, Bell, ArrowUpRight, ExternalLink } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../../contexts/AuthContext';
import { API_URL } from '../../../constants/config';
import { timeAgo } from '../../../utils/time';
import { getNumericDistanceKm } from '../../../utils/distance';
import ChatRequestModal from '../../../components/ChatRequestModal';
import { UpvoteIcon, DownvoteIcon } from '../../../components/VoteIcons';
import SEOHead from '../../../components/SEOHead';

// ─── Safe Avatar ─────────────────────────────────────────────────────────────
const SafeAvatar = ({ name, size = 42 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#ffffff', fontSize: size * 0.42, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

// ─── Clickable Links Helpers ──────────────────────────────────────────────────
const openExternalLink = (url: string) => {
  if (!url) return;
  const clean = url.trim().replace(/[.,;)]+$/, '');
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.open(clean, '_blank', 'noopener,noreferrer');
      return;
    }
  }
  Linking.openURL(clean).catch(err => {
    console.warn('Failed to open URL:', clean, err);
  });
};

const extractFirstUrl = (text: string): string | null => {
  if (!text) return null;
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0].replace(/[.,;)]+$/, '') : null;
};

const extractDomain = (url: string) => {
  try {
    const match = url.match(/^https?:\/\/([^/?#]+)(?:[/?#]|$)/i);
    return match ? match[1].replace(/^www\./i, '') : 'source';
  } catch {
    return 'source';
  }
};

const LinkedText = ({ text, style }: { text: string; style?: any }) => {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return (
    <Text style={style}>
      {parts.map((part, i) => {
        if (/^https?:\/\//i.test(part)) {
          return (
            <Text
              key={i}
              style={{ color: '#2563eb', textDecorationLine: 'underline', fontWeight: '600' }}
              onPress={() => openExternalLink(part)}
            >
              {part}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
};

// ─── Rules Popup ──────────────────────────────────────────────────────────────
function RulesPopup({ rules, onDismiss }: { rules: string; onDismiss: () => void }) {
  const slideAnim = useRef(new Animated.Value(320)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 55, friction: 8 }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
    ]).start();

    const t = setTimeout(() => dismiss(), 8000);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 320, duration: 350, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(() => onDismiss());
  };

  const ruleLines = rules.trim().split('\n').filter(Boolean);

  return (
    <Animated.View style={[styles.rulesOverlay, { opacity: opacityAnim }]}>
      <Animated.View style={[styles.rulesCard, { transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.rulesHeader}>
          <Text style={styles.rulesTitle}>📋 Group Rules</Text>
          <TouchableOpacity onPress={dismiss}>
            <X size={18} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        </View>
        {ruleLines.length > 0 ? ruleLines.map((line, i) => (
          <View key={i} style={styles.ruleRow}>
            <View style={styles.ruleDot} />
            <Text style={styles.ruleText}>{line}</Text>
          </View>
        )) : (
          <Text style={styles.ruleText}>No specific rules set by moderator.</Text>
        )}
        <TouchableOpacity style={styles.rulesBtn} onPress={dismiss}>
          <Text style={styles.rulesBtnText}>Got it!</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

// ─── Edit Group Modal ────────────────────────────────────────────────────────
function EditGroupModal({
  groupInfo,
  onDismiss,
  onSave,
  apiUrl,
  requesterId,
}: {
  groupInfo: any;
  onDismiss: () => void;
  onSave: (updated: any) => void;
  apiUrl: string;
  requesterId: string;
}) {
  const [name, setName] = useState(groupInfo?.name || '');
  const [rules, setRules] = useState(groupInfo?.rules || '');
  const [tags, setTags] = useState<string[]>(groupInfo?.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [dp, setDp] = useState<string | null>(groupInfo?.dp || null);
  const [dpBase64, setDpBase64] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pickDP = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo access to set a group picture.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      setDp(res.assets[0].uri);
      setDpBase64(res.assets[0].base64 || null);
    }
  };

  const addTag = () => {
    const t = tagInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!t) return;
    if (tags.length >= 5) {
      Alert.alert('Max 5 tags', 'You can add up to 5 tags.');
      return;
    }
    if (!tags.includes(t)) setTags([...tags, t]);
    setTagInput('');
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Group Name Required', 'Please enter a name for your group.');
      return;
    }
    setSaving(true);
    try {
      let uploadedDpUrl = groupInfo?.dp || null;
      if (dpBase64) {
        const res = await fetch(`${apiUrl}/groups/upload-dp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ base64: `data:image/jpeg;base64,${dpBase64}` }),
        });
        const data = await res.json();
        if (data.url) uploadedDpUrl = data.url;
      }

      const res = await fetch(`${apiUrl}/groups/${groupInfo._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterId,
          name: name.trim(),
          rules: rules.trim(),
          tags,
          dp: uploadedDpUrl,
        }),
      });
      const data = await res.json();
      if (data.success && data.group) {
        onSave(data.group);
        Alert.alert('Success', 'Group details updated successfully!');
        onDismiss();
      } else {
        Alert.alert('Error', data.error || 'Failed to update group');
      }
    } catch {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalCard}
        >
          <View style={styles.rulesHeader}>
            <Text style={[styles.rulesTitle, { color: '#0f172a' }]}>⚙️ Edit Group</Text>
            <TouchableOpacity onPress={onDismiss}>
              <X size={20} color="#64748b" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 10 }}>
            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              <TouchableOpacity style={styles.dpPickBtn} onPress={pickDP}>
                {dp ? (
                  <Image source={{ uri: dp }} style={styles.dpImg} />
                ) : (
                  <View style={styles.dpFallback}>
                    <Text style={styles.dpFallbackText}>{name.charAt(0).toUpperCase() || '?'}</Text>
                  </View>
                )}
                <View style={styles.dpEditBadge}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>EDIT</Text>
                </View>
              </TouchableOpacity>
            </View>

            <Text style={styles.editLabel}>GROUP NAME</Text>
            <TextInput
              style={styles.editInput}
              value={name}
              onChangeText={setName}
              placeholder="e.g. UPSC Aspirants"
              placeholderTextColor="#94a3b8"
              maxLength={60}
            />

            <Text style={styles.editLabel}>RULES / DESCRIPTION</Text>
            <TextInput
              style={[styles.editInput, { height: 80, textAlignVertical: 'top' }]}
              value={rules}
              onChangeText={setRules}
              placeholder="Write group rules..."
              placeholderTextColor="#94a3b8"
              multiline
              maxLength={500}
            />

            <Text style={styles.editLabel}>TOPIC TAGS</Text>
            <View style={styles.tagInputRow}>
              <TextInput
                style={[styles.editInput, { flex: 1, marginBottom: 0 }]}
                placeholder="e.g. PRELIMS"
                placeholderTextColor="#94a3b8"
                value={tagInput}
                onChangeText={setTagInput}
                onSubmitEditing={addTag}
              />
              <TouchableOpacity style={styles.tagAddBtn} onPress={addTag}>
                <Text style={styles.tagAddText}>Add</Text>
              </TouchableOpacity>
            </View>
            {tags.length > 0 && (
              <View style={styles.tagChipsWrap}>
                {tags.map(t => (
                  <TouchableOpacity key={t} style={styles.tagChipEdit} onPress={() => removeTag(t)}>
                    <Text style={styles.tagChipTextEdit}>#{t} ✕</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>

          <View style={styles.editActions}>
            <TouchableOpacity style={styles.editCancelBtn} onPress={onDismiss}>
              <Text style={styles.editCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.editSaveBtn} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.editSaveText}>Save</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

// ─── Join Community Prompt Modal ──────────────────────────────────────────────
function JoinGroupPromptModal({
  groupInfo,
  visible,
  joining,
  onJoin,
  onDismiss,
}: {
  groupInfo: any;
  visible: boolean;
  joining: boolean;
  onJoin: () => void;
  onDismiss: () => void;
}) {
  if (!visible || !groupInfo) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onDismiss}>
        <View style={styles.joinPromptCard} onStartShouldSetResponder={() => true}>
          {/* Avatar / DP with glowing ring */}
          <View style={styles.joinPromptAvatarWrapper}>
            {groupInfo.dp ? (
              <Image source={{ uri: groupInfo.dp }} style={styles.joinPromptAvatarImg} />
            ) : (
              <SafeAvatar name={groupInfo.name || '?'} size={68} />
            )}
          </View>

          <View style={styles.joinBadgeRow}>
            <Sparkles size={14} color="#4338ca" />
            <Text style={styles.joinBadgeText}>Community Membership</Text>
          </View>

          <Text style={styles.joinPromptTitle}>Join {groupInfo.name || 'Community'}</Text>
          <Text style={styles.joinPromptSubtitle}>
            Join this community to start chatting, share images, reply to topics, and connect with members.
          </Text>

          {/* Group details pill */}
          <View style={styles.joinPromptMetaRow}>
            <View style={styles.joinPromptMetaPill}>
              <Users size={14} color="#64748b" />
              <Text style={styles.joinPromptMetaText}>
                {groupInfo.members?.length ?? 1} {groupInfo.members?.length === 1 ? 'member' : 'members'}
              </Text>
            </View>
            <View style={styles.joinPromptMetaPill}>
              <Shield size={14} color="#64748b" />
              <Text style={styles.joinPromptMetaText}>by {groupInfo.creatorNickname || 'Admin'}</Text>
            </View>
          </View>

          {/* Rules Preview if any */}
          {!!groupInfo.rules && (
            <View style={styles.joinPromptRulesBox}>
              <Text style={styles.joinPromptRulesLabel}>📋 Rules</Text>
              <Text style={styles.joinPromptRulesText} numberOfLines={3}>{groupInfo.rules}</Text>
            </View>
          )}

          {/* Actions */}
          <View style={styles.joinPromptBtnRow}>
            <TouchableOpacity style={styles.joinPromptCancelBtn} onPress={onDismiss} disabled={joining}>
              <Text style={styles.joinPromptCancelText}>Not Now</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.joinPromptConfirmBtn} onPress={onJoin} disabled={joining} activeOpacity={0.85}>
              {joining ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.joinPromptConfirmText}>Join Community</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── Main Group Chat Screen ────────────────────────────────────────────────────
export default function GroupChatScreen() {
  const router = useRouter();
  const { group: groupId } = useLocalSearchParams<{ group: string }>();
  const { anonymousId, nickname, socket, requireName, requireNickname, requireGoogle, expoPushToken, location, locationName, refreshLocation, isFallbackLocation } = useAuth();
  const insets = useSafeAreaInsets();

  const [groupInfo, setGroupInfo] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [inputHeight, setInputHeight] = useState(40);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [showJoinPromptModal, setShowJoinPromptModal] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<any>(null);
  const [chatTarget, setChatTarget] = useState<{ anonymousId: string; nickname: string; postId: string } | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showEditGroup, setShowEditGroup] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isBanned, setIsBanned] = useState(false);
  const [isMember, setIsMember] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editingMessage, setEditingMessage] = useState<any>(null);
  const [expandedMessageId, setExpandedMessageId] = useState<string | null>(null);
  const [messageComments, setMessageComments] = useState<Record<string, any[]>>({});
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});
  const [commentTexts, setCommentTexts] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<Record<string, boolean>>({});
  const [replyingToComment, setReplyingToComment] = useState<Record<string, any | null>>({});
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  const fetchUnreadNotifCount = useCallback(async () => {
    if (!anonymousId) return;
    try {
      const res = await fetch(`${API_URL}/notifications/${anonymousId}/unread-count`);
      const data = await res.json();
      setUnreadNotifCount(data.count || 0);
    } catch { /* ignore */ }
  }, [anonymousId]);
  const [viewingProfile, setViewingProfile] = useState<{ anonymousId: string; nickname: string } | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [webActionItem, setWebActionItem] = useState<any>(null);

  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const viewedMessages = useRef(new Set<string>());
  const hasInitialScrolled = useRef(false);

  // Auto-resize effect for Web & dynamic height synchronization (WhatsApp-style)
  useEffect(() => {
    if (Platform.OS === 'web' && inputRef.current) {
      try {
        const el = (inputRef.current as any)?._node || (inputRef.current as any);
        if (el && el.style) {
          el.style.height = 'auto';
          const scrollH = el.scrollHeight;
          const clamped = Math.max(40, Math.min(130, scrollH));
          el.style.height = `${clamped}px`;
          setInputHeight(clamped);
        }
      } catch {}
    }
  }, [text]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 30,
    minimumViewTime: 100,
  }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    viewableItems.forEach((viewable: any) => {
      if (viewable.isViewable && viewable.item && viewable.item._id) {
        const id = viewable.item._id;
        if (!viewedMessages.current.has(id)) {
          viewedMessages.current.add(id);
          // Increment view count locally in feed instantly (same as Home feed)
          setMessages((prev: any) =>
            prev.map((m: any) => m._id === id ? { ...m, views: (m.views || 0) + 1 } : m)
          );
          const targetG = groupId || 'main';
          fetch(`${API_URL}/groups/${targetG}/messages/${id}/view`, { method: 'POST' }).catch(() => {});
          fetch(`${API_URL}/groups/${targetG}/messages/${id}/view`, { method: 'PUT' }).catch(() => {});
        }
      }
    });
  }).current;
  const isMod = groupInfo?.creatorId === anonymousId;

  // Compute available tags for this group (creator-defined tags or message-used tags)
  // Nearby community group does NOT need category filters.
  const availableTags = useMemo(() => {
    if (groupInfo?.name?.trim().toLowerCase() === 'nearby') {
      return [];
    }
    if (groupInfo?.tags && groupInfo.tags.length > 0) {
      return groupInfo.tags;
    }
    const usedTags = Array.from(
      new Set(
        messages
          .map((m: any) => m.tag)
          .filter((t: any) => Boolean(t) && String(t).trim().length > 0)
      )
    );
    return usedTags;
  }, [groupInfo?.name, groupInfo?.tags, messages]);

  // Keyboard listeners
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  // Socket listeners for real-time live view updates & community messages
  useEffect(() => {
    if (!socket) return;
    const handleViewed = ({ msgId, views }: { msgId: string; views: number }) => {
      setMessages((prev: any) =>
        prev.map((m: any) => m._id === msgId ? { ...m, views } : m)
      );
    };
    const handleDeleted = ({ msgId }: { msgId: string }) => {
      setMessages((prev: any) => prev.filter((m: any) => m._id !== msgId));
    };
    socket.on('communityMessageViewed', handleViewed);
    socket.on('communityMessageDeleted', handleDeleted);
    return () => {
      socket.off('communityMessageViewed', handleViewed);
      socket.off('communityMessageDeleted', handleDeleted);
    };
  }, [socket]);

  // Fetch group info + messages
  const fetchAll = useCallback(async () => {
    if (!groupId) return;
    try {
      const messagesUrl = location?.latitude != null && location?.longitude != null
        ? `${API_URL}/community/${groupId}?latitude=${location.latitude}&longitude=${location.longitude}&anonymousId=${anonymousId || ''}`
        : `${API_URL}/community/${groupId}?anonymousId=${anonymousId || ''}`;

      const [gRes, mRes] = await Promise.all([
        fetch(`${API_URL}/groups/${groupId}`),
        fetch(messagesUrl),
      ]);
      const gData = await gRes.json();
      const mData = await mRes.json();

      if (gRes.ok) {
        setGroupInfo(gData);
        setIsBanned(gData.bannedUsers?.includes(anonymousId) ?? false);
        const isNearbyGroup = gData.name?.trim().toLowerCase() === 'nearby';
        const memberCheck = isNearbyGroup || (gData.members?.some((m: any) => m.anonymousId === anonymousId) ?? false);
        setIsMember(memberCheck);
      }
      if (mRes.ok) {
        const list = Array.isArray(mData) ? mData : [];
        setMessages(list);
        if (list.length > 0) {
          requestAnimationFrame(() => {
            setTimeout(() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
            setTimeout(() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }, 350);
          });
        }
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [groupId, anonymousId, location]);

  useFocusEffect(useCallback(() => {
    hasInitialScrolled.current = false;
    viewedMessages.current.clear();
    fetchAll();
    fetchUnreadNotifCount();
  }, [fetchAll, fetchUnreadNotifCount]));

  useEffect(() => {
    fetchUnreadNotifCount();
  }, [fetchUnreadNotifCount]);

  useEffect(() => {
    if (!socket) return;
    const handleNewNotif = () => fetchUnreadNotifCount();
    socket.on('newNotification', handleNewNotif);
    socket.on('commentAdded', handleNewNotif);
    socket.on('messageCommentAdded', handleNewNotif);
    socket.on('new_chat_request', handleNewNotif);
    socket.on('chat_request_accepted', handleNewNotif);
    return () => {
      socket.off('newNotification', handleNewNotif);
      socket.off('commentAdded', handleNewNotif);
      socket.off('messageCommentAdded', handleNewNotif);
      socket.off('new_chat_request', handleNewNotif);
      socket.off('chat_request_accepted', handleNewNotif);
    };
  }, [socket, fetchUnreadNotifCount]);

  // Show rules first time
  useEffect(() => {
    if (!groupId) return;
    const checkRules = async () => {
      const key = `community_rules_seen_${groupId}`;
      const seen = await AsyncStorage.getItem(key);
      if (!seen) {
        setTimeout(() => setShowRules(true), 700);
        await AsyncStorage.setItem(key, 'true');
      }
    };
    checkRules();
  }, [groupId]);

  const handleJoin = async () => {
    requireNickname(async () => {
      setJoining(true);
      try {
        const storedName = (await AsyncStorage.getItem('nickname')) || nickname || 'Anonymous';
        const targetId = groupInfo?._id ? groupInfo._id.toString() : groupId;
        const res = await fetch(`${API_URL}/groups/${targetId}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ anonymousId, nickname: storedName, expoPushToken: expoPushToken || undefined }),
        });
        const data = await res.json();
        if (res.ok) {
          setIsMember(true);
          setGroupInfo(data.group);
          // Show rules after joining
          const key = `community_rules_seen_${groupId}`;
          const seen = await AsyncStorage.getItem(key);
          if (!seen) {
            setTimeout(() => setShowRules(true), 500);
            await AsyncStorage.setItem(key, 'true');
          }
          // Fetch messages now
          const messagesUrl = location?.latitude != null && location?.longitude != null
            ? `${API_URL}/community/${groupId}?latitude=${location.latitude}&longitude=${location.longitude}&anonymousId=${anonymousId || ''}`
            : `${API_URL}/community/${groupId}?anonymousId=${anonymousId || ''}`;
          const mRes = await fetch(messagesUrl);
          const mData = await mRes.json();
          if (mRes.ok) {
            setMessages(Array.isArray(mData) ? mData : []);
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 100);
          }
        } else {
          Alert.alert('Error', data.error || 'Could not join group.');
        }
      } catch {
        Alert.alert('Error', 'Network error.');
      } finally {
        setJoining(false);
      }
    });
  };

  // Socket listeners
  useEffect(() => {
    if (!socket) return;

    const onMsg = (msg: any) => {
      if (msg.groupId?.toString() === groupId?.toString()) {
        const isNearby = groupInfo?.name?.trim().toLowerCase() === 'nearby';
        if (isNearby && location && msg.anonymousId !== anonymousId) {
          const dist = getNumericDistanceKm(msg.location?.coordinates, location);
          if (dist !== null && dist > 6.0) {
            return; // Message is outside 6km radius for this user
          }
        }
        setMessages(prev => [...prev, msg]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
      }
    };
    const onDelete = ({ groupId: gId, msgId }: any) => {
      const currentGId = groupId || 'main';
      if ((gId || 'main')?.toString() === currentGId?.toString()) {
        setMessages(prev => prev.filter(m => m._id !== msgId));
      }
    };
    const onMsgUpdated = ({ groupId: gId, message }: any) => {
      const currentGId = groupId || 'main';
      if ((gId || 'main')?.toString() === currentGId?.toString() && message) {
        setMessages(prev => prev.map(m => m._id === message._id ? { ...m, ...message } : m));
      }
    };
    const onBanned = ({ groupId: gId }: any) => {
      if (gId?.toString() === groupId?.toString()) {
        setIsBanned(true);
        Alert.alert('Banned', 'You have been banned from this group by the moderator.');
      }
    };
    const onGroupDeleted = ({ groupId: gId }: any) => {
      if (gId?.toString() === groupId?.toString()) {
        Alert.alert('Group Deleted', 'This group has been deleted by the moderator.', [
          { text: 'OK', onPress: () => router.replace('/community') }
        ]);
      }
    };

    const onGroupUpdated = (data: { group: any }) => {
      if (data.group && data.group._id === groupId) {
        setGroupInfo(data.group);
      }
    };

    socket.on('newCommunityMessage', onMsg);
    socket.on('communityMessageDeleted', onDelete);
    socket.on('communityMessageUpdated', onMsgUpdated);
    socket.on('bannedFromGroup', onBanned);
    socket.on('groupDeleted', onGroupDeleted);
    socket.on('groupUpdated', onGroupUpdated);

    return () => {
      socket.off('newCommunityMessage', onMsg);
      socket.off('communityMessageDeleted', onDelete);
      socket.off('communityMessageUpdated', onMsgUpdated);
      socket.off('bannedFromGroup', onBanned);
      socket.off('groupDeleted', onGroupDeleted);
      socket.off('groupUpdated', onGroupUpdated);
    };
  }, [socket, groupId]);

  const handleShare = async () => {
    if (!groupInfo) return;
    const gSlug = groupInfo.slug || groupInfo._id;
    const webUrl = `https://aaskitt.com/community/${gSlug}`;
    const groupName = groupInfo.name || 'Community';
    const message = `Join "${groupName}" on Aaskitt!\n\nDiscuss doubts, share notes, and connect with people nearby:\n${webUrl}`;

    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: `${groupName} on Aaskitt`,
            text: `Join "${groupName}" on Aaskitt!`,
            url: webUrl,
          });
          return;
        } catch { /* user cancelled or fallback */ }
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(webUrl);
          Alert.alert('Link Copied', 'Community link copied to clipboard!');
          return;
        } catch {}
      }
    }

    try {
      await Share.share({
        title: `Join ${groupName} on Aaskitt`,
        message,
        url: webUrl,
      });
    } catch { /* ignore */ }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      setSelectedImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const handleSend = async () => {
    if ((!text.trim() && !selectedImage) || sending) return;

    requireNickname(async () => {
      // If user is not a member or mod yet, prompt them with the join modal (except Nearby group)
      const isNearby = groupInfo?.name?.trim().toLowerCase() === 'nearby';
      if (!isMember && !isMod && !isNearby) {
        setShowJoinPromptModal(true);
        return;
      }

      setSending(true);
      try {
        const res = await fetch(`${API_URL}/community/${groupId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            anonymousId, nickname,
            text: text.trim(),
            image: selectedImage || undefined,
            tag: selectedTag || undefined,
            replyTo: replyingTo?._id || undefined,
            latitude: location?.latitude,
            longitude: location?.longitude,
            location: location ? { type: 'Point', coordinates: [location.longitude, location.latitude] } : undefined,
          }),
        });

        if (res.ok) {
          const savedMsg = await res.json();
          setMessages(prev => {
            if (prev.some(m => m._id === savedMsg._id)) return prev;
            return [...prev, savedMsg];
          });
          setText('');
          setInputHeight(40);
          // Reset Web textarea DOM height
          if (Platform.OS === 'web' && inputRef.current) {
            try {
              const el = (inputRef.current as any)?._node || (inputRef.current as any);
              if (el && el.style) el.style.height = '40px';
            } catch {}
          }
          setSelectedImage(null);
          setReplyingTo(null);
          // If user posted without tag (or with different tag) while a top filter is active, reset to All
          if (filterTag && (!selectedTag || selectedTag.toLowerCase() !== filterTag.toLowerCase())) {
            setFilterTag(null);
          }
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        } else {
          const errData = await res.json().catch(() => ({}));
          Alert.alert('Error', errData.error || 'Failed to send message.');
        }
      } catch {
        Alert.alert('Error', 'Failed to send message.');
      } finally {
        setSending(false);
      }
    });
  };

  const handleModDeleteMsg = (msgId: string) => {
    if (Platform.OS === 'web') {
      const confirmDelete = window.confirm('Delete this message?');
      if (confirmDelete) {
        fetch(`${API_URL}/groups/${groupId}/messages/${msgId}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requesterId: anonymousId, anonymousId }),
        }).catch(() => {});
      }
      return;
    }

    Alert.alert('Delete Message', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await fetch(`${API_URL}/groups/${groupId}/messages/${msgId}`, {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ requesterId: anonymousId, anonymousId }),
            });
            if (!res.ok) {
              const errData = await res.json();
              Alert.alert('Error', errData.error || 'Failed to delete message');
            }
          } catch {
            Alert.alert('Error', 'Failed to delete message.');
          }
        },
      },
    ]);
  };

  const handleEditMsg = (item: any) => {
    setEditingMessage({ ...item });
  };

  const handleModBan = (targetId: string, targetNickname: string) => {
    if (Platform.OS === 'web') {
      const confirmBan = window.confirm(`Ban ${targetNickname}? They will be removed from this group.`);
      if (confirmBan) {
        fetch(`${API_URL}/groups/${groupId}/ban`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requesterId: anonymousId, targetId }),
        }).then(() => alert(`${targetNickname} has been banned.`)).catch(() => {});
      }
      return;
    }

    Alert.alert(`Ban ${targetNickname}?`, 'They will be removed from this group and cannot send messages.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Ban', style: 'destructive', onPress: async () => {
          await fetch(`${API_URL}/groups/${groupId}/ban`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requesterId: anonymousId, targetId }),
          });
          Alert.alert('Banned', `${targetNickname} has been banned.`);
        }
      }
    ]);
  };

  const handleDeleteGroup = () => {
    if (Platform.OS === 'web') {
      const confirmDelete = window.confirm('This will permanently delete the group and all messages. Are you sure?');
      if (confirmDelete) {
        fetch(`${API_URL}/groups/${groupId}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requesterId: anonymousId }),
        }).then(() => router.replace('/community')).catch(() => {});
      }
      return;
    }

    Alert.alert('Delete Group', 'This will permanently delete the group and all messages. Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await fetch(`${API_URL}/groups/${groupId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requesterId: anonymousId }),
          });
          router.replace('/community');
        }
      }
    ]);
  };

  const openMessageActions = (item: any) => {
    if (Platform.OS === 'web') {
      setWebActionItem(item);
      return;
    }

    const isOwn = item.anonymousId === anonymousId;
    if (isOwn) {
      Alert.alert(
        'Message Actions',
        'Manage your message',
        [
          { text: '✏️ Edit Message', onPress: () => handleEditMsg(item) },
          { text: '🗑️ Delete Message', style: 'destructive', onPress: () => handleModDeleteMsg(item._id) },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } else if (isMod) {
      Alert.alert(
        'Moderator Actions',
        `Manage message by ${item.nickname}`,
        [
          { text: '🗑️ Delete Message', style: 'destructive', onPress: () => handleModDeleteMsg(item._id) },
          { text: '🚫 Ban User', style: 'destructive', onPress: () => handleModBan(item.anonymousId, item.nickname) },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } else {
      Alert.alert(
        'Message Actions',
        `Message by ${item.nickname}`,
        [
          { text: '🛡️ Report Message', style: 'destructive', onPress: () => Alert.alert('Reported', 'Thank you for keeping the community safe.') },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    }
  };

  const toggleComments = async (msgId: string) => {
    if (expandedMessageId === msgId) {
      setExpandedMessageId(null);
      return;
    }
    setExpandedMessageId(msgId);
    if (!messageComments[msgId]) {
      setLoadingComments(prev => ({ ...prev, [msgId]: true }));
      try {
        const res = await fetch(`${API_URL}/groups/${groupId || 'main'}/messages/${msgId}/comments`);
        const data = await res.json();
        setMessageComments(prev => ({ ...prev, [msgId]: data }));
      } catch (e) { console.error(e); }
      finally { setLoadingComments(prev => ({ ...prev, [msgId]: false })); }
    }
  };

  const submitComment = async (msgId: string) => {
    const txt = commentTexts[msgId]?.trim();
    if (!txt) return;

    requireNickname(async () => {
      if (!isMember && !isMod) {
        setShowJoinPromptModal(true);
        return;
      }

      const parentComment = replyingToComment[msgId] || null;
      setSubmittingComment(prev => ({ ...prev, [msgId]: true }));
      try {
        const res = await fetch(`${API_URL}/groups/${groupId || 'main'}/messages/${msgId}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            anonymousId,
            nickname,
            text: txt,
            parentCommentId: parentComment?._id || null,
          }),
        });
        const newComment = await res.json();
        setMessageComments(prev => {
          const current = prev[msgId] || [];
          return { ...prev, [msgId]: [...current, newComment] };
        });
        setMessages(prev => prev.map(m => m._id === msgId ? { ...m, commentsCount: (m.commentsCount || 0) + 1 } : m));
        setCommentTexts(prev => ({ ...prev, [msgId]: '' }));
        setReplyingToComment(prev => ({ ...prev, [msgId]: null }));
      } catch (e) { console.error(e); }
      finally { setSubmittingComment(prev => ({ ...prev, [msgId]: false })); }
    });
  };

  // ─── Vote handler (upvote / downvote) ───
  const handleVote = async (msgId: string, voteType: 'up' | 'down') => {
    if (!anonymousId) return;
    // Optimistic update
    setMessages(prev => prev.map(m => {
      if (m._id !== msgId) return m;
      const ups = m.upvotes || [];
      const downs = m.downvotes || [];
      let newUps = [...ups];
      let newDowns = [...downs];
      if (voteType === 'up') {
        if (newUps.includes(anonymousId)) {
          newUps = newUps.filter((id: string) => id !== anonymousId);
        } else {
          newUps.push(anonymousId);
          newDowns = newDowns.filter((id: string) => id !== anonymousId);
        }
      } else {
        if (newDowns.includes(anonymousId)) {
          newDowns = newDowns.filter((id: string) => id !== anonymousId);
        } else {
          newDowns.push(anonymousId);
          newUps = newUps.filter((id: string) => id !== anonymousId);
        }
      }
      return { ...m, upvotes: newUps, downvotes: newDowns };
    }));
    // Fire API
    try {
      await fetch(`${API_URL}/community/messages/${msgId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonymousId, voteType }),
      });
    } catch (e) { console.error('Vote error:', e); }
  };

  // Listen for real-time vote updates from other users
  useEffect(() => {
    if (!socket) return;
    const onVoteUpdate = (data: any) => {
      setMessages(prev => prev.map(m => {
        if (m._id !== data.msgId) return m;
        return { ...m, upvoteCount: data.upvoteCount, downvoteCount: data.downvoteCount };
      }));
    };
    socket.on('communityVoteUpdate', onVoteUpdate);
    return () => { socket.off('communityVoteUpdate', onVoteUpdate); };
  }, [socket]);

  const renderItem = ({ item }: { item: any }) => {
    const isOwn = item.anonymousId === anonymousId;
    const isMain = groupId === 'main' || !groupId;
    const rawTag = item.tag || (isMain ? 'Community' : (groupInfo?.name || 'Group'));
    const categoryName = String(rawTag).replace(/^#/, '');
    const isExpanded = expandedMessageId === item._id;
    const itemComments = messageComments[item._id] || [];
    const upvoteCount = (item.upvotes || []).length;
    const downvoteCount = (item.downvotes || []).length;
    const myVote = (item.upvotes || []).includes(anonymousId) ? 'up' : (item.downvotes || []).includes(anonymousId) ? 'down' : null;

    return (
      <View style={styles.messageCard}>
        {/* Top Header Row */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardAuthorRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setViewingProfile({ anonymousId: item.anonymousId, nickname: item.nickname })}
            >
              <SafeAvatar name={item.nickname} size={42} />
            </TouchableOpacity>
            <View style={styles.cardAuthorTextCol}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setViewingProfile({ anonymousId: item.anonymousId, nickname: item.nickname })}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.cardAuthorName}>{item.nickname}</Text>
                  {isOwn && (
                    <View style={styles.ownBadge}>
                      <Text style={styles.ownBadgeText}>You</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.cardTimeText} numberOfLines={1}>
                  {timeAgo(item.createdAt)}{item.edited ? ' · Edited' : ''}
                </Text>
              </View>
            </View>
          </View>

          {/* Top Right: Tag Badge (if tag selected) + 3-Dot Menu */}
          <View style={styles.cardHeaderRight}>
            {item.tag ? (
              <View style={styles.tagPillBadge}>
                <Text style={styles.tagPillText}>{String(item.tag).replace(/^#/, '')}</Text>
              </View>
            ) : null}
            <TouchableOpacity onPress={() => openMessageActions(item)} hitSlop={10} style={{ marginLeft: 6, padding: 4 }}>
              <MoreHorizontal size={18} color="#64748b" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Reply Quote Block */}
        {item.replyTo && (
          <View style={styles.replyQuoteBoxCard}>
            <Text style={styles.replyQuoteAuthorCard}>↩ Reply to {item.replyTo.nickname}:</Text>
            <Text style={styles.replyQuoteContentCard} numberOfLines={2}>{item.replyTo.text}</Text>
          </View>
        )}

        {/* Message Image */}
        {item.image ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setViewingImage(item.image)}
            style={styles.cardImageWrap}
          >
            <Image
              source={{ uri: item.image }}
              style={styles.cardImage}
              resizeMode="contain"
            />
            <View style={styles.imageZoomHintBadge}>
              <Text style={styles.imageZoomHintText}>🔍 Tap to expand</Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Message Text */}
        {item.text ? (
          <View style={{ marginBottom: 12 }}>
            <LinkedText text={item.text} style={styles.cardBodyText} />
            {(() => {
              const detectedUrl = extractFirstUrl(item.text);
              if (!detectedUrl) return null;
              return (
                <TouchableOpacity
                  style={styles.sourceUrlPill}
                  onPress={() => openExternalLink(detectedUrl)}
                  activeOpacity={0.7}
                >
                  <ExternalLink size={13} color="#2563eb" />
                  <Text style={styles.sourceUrlText} numberOfLines={1}>
                    Open Source ({extractDomain(detectedUrl)})
                  </Text>
                  <ArrowUpRight size={13} color="#2563eb" />
                </TouchableOpacity>
              );
            })()}
          </View>
        ) : null}

        {/* Footer Actions Row */}
        <View style={styles.cardFooterRow}>
          <View style={styles.cardFooterLeft}>
            {/* Comment Toggle Button */}
            <TouchableOpacity style={[styles.statPillBtn, isExpanded && { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]} onPress={() => toggleComments(item._id)}>
              <MessageSquare size={13} color={isExpanded ? '#2563eb' : '#64748b'} />
              <Text style={[styles.statPillText, isExpanded && { color: '#2563eb' }]}>{item.commentsCount || 0}</Text>
            </TouchableOpacity>
            {/* Views */}
            <View style={styles.statPillBtn}>
              <Eye size={13} color="#64748b" />
              <Text style={styles.statPillText}>{item.views || 0}</Text>
            </View>
            {/* Unified Reddit-style Vote Pill (▲ Upvote & ▼ Downvote) */}
            <View style={[styles.statPillBtn, { paddingHorizontal: 3, paddingVertical: 2, flexDirection: 'row', alignItems: 'center' }]}>
              <TouchableOpacity
                onPress={() => handleVote(item._id, 'up')}
                activeOpacity={0.7}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 3 }}
              >
                <UpvoteIcon size={16} active={myVote === 'up'} />
                <Text style={[styles.statPillText, myVote === 'up' && { color: '#0f172a', fontWeight: '800' }]}>{upvoteCount}</Text>
              </TouchableOpacity>

              <View style={{ width: 1, height: 12, backgroundColor: '#e2e8f0', marginHorizontal: 2 }} />

              <TouchableOpacity
                onPress={() => handleVote(item._id, 'down')}
                activeOpacity={0.7}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 3 }}
              >
                <DownvoteIcon size={16} active={myVote === 'down'} />
                {downvoteCount > 0 ? (
                  <Text style={[styles.statPillText, myVote === 'down' && { color: '#0f172a', fontWeight: '800' }]}>{downvoteCount}</Text>
                ) : null}
              </TouchableOpacity>
            </View>
          </View>

          {!isOwn ? (
            <TouchableOpacity
              style={styles.messagePillBtn}
              onPress={() => {
                requireGoogle(() =>
                  setChatTarget({
                    anonymousId: item.anonymousId,
                    nickname: item.nickname,
                    postId: isMain ? 'community' : groupId,
                  })
                );
              }}
            >
              <MessageSquare size={14} color="#0f172a" />
              <Text style={styles.messagePillText}>Message</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* ── Inline Comment Thread (like PostCard) ── */}
        {isExpanded && (() => {
          // Build tree: roots + replies
          const commentMap: Record<string, any> = {};
          itemComments.forEach((c: any) => { commentMap[c._id] = { ...c, replies: [] }; });
          const roots: any[] = [];
          itemComments.forEach((c: any) => {
            if (c.parentComment && commentMap[c.parentComment]) {
              commentMap[c.parentComment].replies.push(commentMap[c._id]);
            } else {
              roots.push(commentMap[c._id]);
            }
          });

          const renderComment = (c: any, isReply = false) => (
            <View key={c._id} style={[styles.commentNode, isReply && styles.commentReplyNode]}>
              {/* Avatar (tappable → profile) */}
              <TouchableOpacity
                onPress={() => setViewingProfile({ anonymousId: c.anonymousId, nickname: c.nickname })}
                activeOpacity={0.8}
              >
                <SafeAvatar name={c.nickname || 'A'} size={isReply ? 22 : 28} />
              </TouchableOpacity>

              <View style={{ marginLeft: 8, flex: 1 }}>
                {/* Name (tappable → profile) + time */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <TouchableOpacity onPress={() => setViewingProfile({ anonymousId: c.anonymousId, nickname: c.nickname })}>
                    <Text style={styles.commentName}>{c.nickname}</Text>
                  </TouchableOpacity>
                  <Text style={styles.commentTime}>{timeAgo(c.createdAt)}</Text>
                </View>
                {/* Comment text */}
                <LinkedText text={c.text} style={styles.commentText} />
                {/* Reply button (below the comment, indented) */}
                {!isReply && (
                  <TouchableOpacity
                    style={styles.commentReplyBtn}
                    onPress={() => {
                      setReplyingToComment(prev => ({ ...prev, [item._id]: c }));
                      setCommentTexts(prev => ({ ...prev, [item._id]: `@${c.nickname} ` }));
                    }}
                  >
                    <Text style={styles.commentReplyBtnText}>Reply</Text>
                  </TouchableOpacity>
                )}
                {/* Nested replies */}
                {c.replies && c.replies.length > 0 && (
                  <View style={styles.nestedRepliesContainer}>
                    {c.replies.map((r: any) => renderComment(r, true))}
                  </View>
                )}
              </View>
            </View>
          );

          return (
            <View style={styles.commentSection}>
              {loadingComments[item._id] ? (
                <ActivityIndicator size="small" color="#0f172a" style={{ marginVertical: 10 }} />
              ) : (
                <>
                  {roots.length > 0
                    ? roots.map(c => renderComment(c))
                    : <Text style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', marginVertical: 10 }}>No comments yet. Be the first!</Text>
                  }

                  {/* Reply-to banner */}
                  {replyingToComment[item._id] && (
                    <View style={styles.replyingToBanner}>
                      <CornerDownLeft size={12} color="#2563eb" />
                      <Text style={styles.replyingToBannerText} numberOfLines={1}>
                        Replying to <Text style={{ fontWeight: '800' }}>@{replyingToComment[item._id].nickname}</Text>
                      </Text>
                      <TouchableOpacity onPress={() => {
                        setReplyingToComment(prev => ({ ...prev, [item._id]: null }));
                        setCommentTexts(prev => ({ ...prev, [item._id]: '' }));
                      }}>
                        <X size={13} color="#64748b" />
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Comment Input */}
                  <View style={styles.commentInputRow}>
                    <SafeAvatar name={nickname || '?'} size={28} />
                    <View style={styles.commentInputCapsule}>
                      <TextInput
                        style={styles.commentInput}
                        placeholder={replyingToComment[item._id] ? `Reply to @${replyingToComment[item._id].nickname}...` : 'Add a comment...'}
                        placeholderTextColor="#94a3b8"
                        value={commentTexts[item._id] || ''}
                        onChangeText={v => setCommentTexts(prev => ({ ...prev, [item._id]: v }))}
                        onFocus={() => {}}
                        returnKeyType="send"
                        onSubmitEditing={() => submitComment(item._id)}
                        blurOnSubmit={false}
                      />
                    </View>
                    <TouchableOpacity
                      style={[styles.commentSendBtn, (!commentTexts[item._id]?.trim() || submittingComment[item._id]) && { opacity: 0.4 }]}
                      onPress={() => submitComment(item._id)}
                      disabled={!commentTexts[item._id]?.trim() || submittingComment[item._id]}
                    >
                      {submittingComment[item._id]
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Send size={14} color="#fff" />
                      }
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          );
        })()}
      </View>
    );
  };

  // Filter messages by 6km radius (if Nearby group) and selected top tag filter
  const filteredMessages = messages.filter((m) => {
    const isNearby = groupInfo?.name?.trim().toLowerCase() === 'nearby';
    if (isNearby && location && m.anonymousId !== anonymousId) {
      const dist = getNumericDistanceKm(m.location?.coordinates, location);
      if (dist !== null && dist > 6.0) {
        return false;
      }
    }

    if (!filterTag) return true;
    if (!m.tag) return false;
    const cleanMTag = String(m.tag).replace(/^#/, '').trim().toLowerCase();
    const cleanFTag = String(filterTag).replace(/^#/, '').trim().toLowerCase();
    return cleanMTag === cleanFTag;
  });

  const groupSlug = groupInfo?.slug || (typeof groupId === 'string' ? groupId : '');
  const pageTitle = groupInfo?.name ? `${groupInfo.name} Community Discussions` : 'Community Discussions';
  const pageDescription = groupInfo?.rules || `Join the ${groupInfo?.name || 'Community'} group on Aaskitt. Discuss, share knowledge, and connect with people nearby.`;
  const canonicalPath = `/community/${groupSlug}`;
  const replaceUrl = groupInfo?.slug ? `/community/${groupInfo.slug}` : undefined;

  return (
    <SafeAreaView style={styles.container}>
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        canonicalPath={canonicalPath}
        image={groupInfo?.dp || undefined}
        replaceBrowserUrl={replaceUrl}
        h1={groupInfo?.name ? `${groupInfo.name} Community` : 'Community'}
        h2="Discussions & Messages"
        jsonLd={groupInfo ? {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: groupInfo.name,
          description: pageDescription,
          url: `https://aaskitt.com${canonicalPath}`,
        } : undefined}
      />
      <View style={styles.webWrapper}>
        {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/community');
          }}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ChevronLeft size={22} color="#0f172a" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.headerCenter}
          activeOpacity={isMod ? 0.7 : 1}
          onPress={() => {
            if (isMod) {
              setShowEditGroup(true);
            }
          }}
        >
          {groupInfo?.dp
            ? <Image source={{ uri: groupInfo.dp }} style={styles.headerAvatarImg} />
            : (
              <View style={styles.headerAvatar}>
                <Text style={styles.headerAvatarText}>{groupInfo?.name?.charAt(0)?.toUpperCase() ?? '?'}</Text>
              </View>
            )
          }
          <View>
            <Text style={styles.headerTitle} numberOfLines={1}>{groupInfo?.name ?? '...'}</Text>
            <Text style={styles.headerSub}>
              Active Community
              {isMod ? ' • ✏️ Edit' : ''}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          {!isMember && !isMod && (
            <TouchableOpacity onPress={handleJoin} style={[styles.headerActionBtn, { backgroundColor: '#000000' }]} disabled={joining}>
              {joining ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Join</Text>}
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => setShowRules(true)} style={styles.headerActionBtn}>
            <Text style={styles.headerActionText}>Rules</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.headerActionBtn}>
            <Share2 size={16} color="#64748b" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setUnreadNotifCount(0);
              router.push('/notifications');
            }}
            style={[styles.headerActionBtn, { position: 'relative' }]}
            activeOpacity={0.8}
            accessibilityLabel="Notifications"
          >
            <Bell size={16} color="#64748b" />
            {unreadNotifCount > 0 && (
              <View style={styles.groupNotifBadge}>
                <Text style={styles.groupNotifBadgeText}>
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
          {isMod && (
            <TouchableOpacity onPress={handleDeleteGroup} style={[styles.headerActionBtn, { backgroundColor: '#fef2f2' }]}>
              <Trash2 size={16} color="#ef4444" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Rules Popup */}
      {showRules && <RulesPopup rules={groupInfo?.rules ?? ''} onDismiss={() => setShowRules(false)} />}

      {/* Edit Group Modal — only for group admin */}
      {showEditGroup && groupInfo && (
        <EditGroupModal
          groupInfo={groupInfo}
          onDismiss={() => setShowEditGroup(false)}
          onSave={(updated) => setGroupInfo(updated)}
          apiUrl={API_URL}
          requesterId={anonymousId ?? ''}
        />
      )}

      {/* Messages & Chat View (Accessible to Everyone to Read) */}
      <View style={{ flex: 1 }}>
        {/* Top Tag Filter Bar — only shown if there are tags */}
        {availableTags.length > 0 && (
          <View style={styles.topFilterBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topFilterScroll}>
              <TouchableOpacity
                style={[styles.topFilterPill, filterTag === null && styles.topFilterPillActive]}
                onPress={() => setFilterTag(null)}
              >
                <Text style={[styles.topFilterPillText, filterTag === null && styles.topFilterPillTextActive]}>
                  All
                </Text>
              </TouchableOpacity>

              {availableTags.map((t: string) => {
                const cleanTag = String(t).replace(/^#/, '');
                const isActive = filterTag?.toLowerCase() === cleanTag.toLowerCase();
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.topFilterPill, isActive && styles.topFilterPillActive]}
                    onPress={() => setFilterTag(isActive ? null : cleanTag)}
                  >
                    <Text style={[styles.topFilterPillText, isActive && styles.topFilterPillTextActive]}>
                      {cleanTag}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Nearby Group: Location & GPS Indicator Banner */}
        {groupInfo?.name?.trim().toLowerCase() === 'nearby' && (
          <View style={styles.nearbyLocationBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <MapPin size={13} color="#2563eb" />
              <Text style={styles.nearbyLocationBannerText} numberOfLines={1}>
                Within 6 km of <Text style={{ fontWeight: '800', color: '#0f172a' }}>{locationName || 'your area'}</Text>
              </Text>
            </View>
            <TouchableOpacity onPress={() => refreshLocation()} style={styles.nearbyRefreshBtn} hitSlop={8}>
              <RotateCw size={11} color="#2563eb" />
              <Text style={styles.nearbyRefreshBtnText}>Update GPS</Text>
            </TouchableOpacity>
          </View>
        )}

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'android' ? 85 : 90}
        >
          {loading ? (
            <View style={styles.center}><ActivityIndicator size="large" color="#0f172a" /></View>
          ) : (
            <FlatList
              ref={flatListRef}
              data={filteredMessages}
              keyExtractor={item => item._id}
              renderItem={renderItem}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.listContent, filteredMessages.length === 0 && styles.listContentEmpty]}
              onContentSizeChange={() => {
                if (filteredMessages.length > 0 && !hasInitialScrolled.current) {
                  hasInitialScrolled.current = true;
                  requestAnimationFrame(() => {
                    setTimeout(() => {
                      flatListRef.current?.scrollToEnd({ animated: true });
                    }, 100);
                  });
                }
              }}
              onLayout={() => {
                if (filteredMessages.length > 0 && !hasInitialScrolled.current) {
                  hasInitialScrolled.current = true;
                  requestAnimationFrame(() => {
                    setTimeout(() => {
                      flatListRef.current?.scrollToEnd({ animated: true });
                    }, 150);
                  });
                }
              }}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyEmoji}>{filterTag ? '🔍' : '📍'}</Text>
                  <Text style={styles.emptyText}>
                    {filterTag
                      ? `No posts with #${filterTag} tag.`
                      : groupInfo?.name?.trim().toLowerCase() === 'nearby'
                        ? 'No posts within 6 km of your location yet.\nBe the first to share a post with people nearby!'
                        : 'No messages yet. Start the conversation!'}
                  </Text>
                </View>
              }
            />
          )}

        {/* Input */}
        {isBanned ? (
          <View style={styles.bannedBar}>
            <Ban size={16} color="#ef4444" />
            <Text style={styles.bannedText}>You've been banned from this group.</Text>
          </View>
        ) : !expandedMessageId ? (
          <View style={[styles.composeOuterBox, { paddingBottom: isKeyboardVisible ? 6 : Math.max(insets.bottom, 10) }]}>
            {/* Main Row: Left White Card + Right Send Button */}
            <View style={styles.composeRowLayout}>
              {/* White Card Box */}
              <View style={[styles.composerWhiteCard, { minHeight: Math.max(44, inputHeight + 8) }]}>
                {/* Top Input & Close/Photo Button Row */}
                <View style={styles.composerInputRowTop}>
                  <TextInput
                    ref={inputRef}
                    style={[
                      styles.composerCardInput,
                      Platform.OS === 'web' ? {
                        minHeight: 40,
                        maxHeight: 130,
                        height: inputHeight,
                        overflowY: inputHeight >= 130 ? 'auto' : 'hidden',
                      } : {
                        minHeight: 40,
                        maxHeight: 130,
                        height: Math.max(40, Math.min(130, inputHeight)),
                      },
                      Platform.OS === 'web' && ({
                        outlineStyle: 'none',
                        outline: 'none',
                        resize: 'none',
                        fieldSizing: 'content',
                      } as any),
                    ]}
                    placeholder="Type a message..."
                    placeholderTextColor="#94a3b8"
                    value={text}
                    onChangeText={(val) => {
                      setText(val);
                      if (!val || val.trim() === '') {
                        setInputHeight(40);
                      } else {
                        const lines = (val.match(/\n/g) || []).length + 1;
                        const estimated = Math.max(40, Math.min(130, 20 + lines * 21));
                        if (estimated > inputHeight) {
                          setInputHeight(estimated);
                        }
                      }
                    }}
                    onContentSizeChange={(e) => {
                      const h = e.nativeEvent?.contentSize?.height;
                      if (h && typeof h === 'number' && h > 0) {
                        setInputHeight(Math.max(40, Math.min(130, Math.round(h))));
                      }
                    }}
                    onKeyPress={(e: any) => {
                      if (Platform.OS === 'web' && e.nativeEvent) {
                        if (e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) {
                          e.preventDefault?.();
                          handleSend();
                        }
                      }
                    }}
                    onFocus={() => {
                      requireNickname(() => {});
                    }}
                    multiline
                    scrollEnabled={true}
                    textAlignVertical={inputHeight > 46 ? 'top' : 'center'}
                  />
                  
                  {/* Photo & Clear Action Buttons in Right side */}
                  <View style={styles.composerActionsRow}>
                    <TouchableOpacity onPress={pickImage} style={styles.composerIconCircleBtn} hitSlop={6} activeOpacity={0.7}>
                      <ImageIcon size={18} color={selectedImage ? "#2563eb" : "#64748b"} />
                    </TouchableOpacity>
                    {text.length > 0 && (
                      <TouchableOpacity
                        onPress={() => {
                          setText('');
                          setInputHeight(40);
                          if (Platform.OS === 'web' && inputRef.current) {
                            try {
                              const el = (inputRef.current as any)?._node || (inputRef.current as any);
                              if (el && el.style) el.style.height = '40px';
                            } catch {}
                          }
                        }}
                        style={styles.composerIconCircleBtn}
                        hitSlop={6}
                        activeOpacity={0.7}
                      >
                        <X size={16} color="#64748b" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Reply Banner */}
                {replyingTo && (
                  <View style={styles.replyBannerSleek}>
                    <CornerDownLeft size={14} color="#3b82f6" />
                    <Text style={styles.replyBannerTextSleek} numberOfLines={1}>
                      Replying to <Text style={{ fontWeight: '800' }}>{replyingTo.nickname}</Text>: {replyingTo.text}
                    </Text>
                    <TouchableOpacity onPress={() => setReplyingTo(null)} style={styles.bannerCloseBtn}>
                      <X size={14} color="#64748b" />
                    </TouchableOpacity>
                  </View>
                )}

                {/* Image Preview Banner */}
                {selectedImage && (
                  <View style={styles.imagePreviewSleekBox}>
                    <Image source={{ uri: selectedImage }} style={styles.imagePreviewSleek} />
                    <TouchableOpacity onPress={() => setSelectedImage(null)} style={styles.imageRemoveSleek}>
                      <X size={14} color="#fff" />
                    </TouchableOpacity>
                  </View>
                )}

                {/* Bottom Row inside card: Tag ScrollView — only if group has tags */}
                {availableTags.length > 0 && (
                  <View style={styles.composerCardTagRow}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
                      {availableTags.map((t: string) => {
                        const isActive = selectedTag === t;
                        return (
                          <TouchableOpacity
                            key={t}
                            style={[styles.tagPillCard, isActive && styles.tagPillCardActive]}
                            onPress={() => setSelectedTag(isActive ? null : t)}
                          >
                            <Text style={[styles.tagPillCardText, isActive && styles.tagPillCardTextActive]}>
                              {String(t).replace(/^#/, '')}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {/* If user is not a member, render a clickable overlay that triggers the Join Modal */}
                {!isMember && !isMod && (
                  <TouchableOpacity
                    style={styles.notMemberOverlay}
                    activeOpacity={0.92}
                    onPress={() => {
                      Keyboard.dismiss();
                      const hasNickname = nickname && !nickname.startsWith('Guest_');
                      if (!hasNickname) {
                        requireNickname(() => {
                          setShowJoinPromptModal(true);
                        });
                      } else {
                        setShowJoinPromptModal(true);
                      }
                    }}
                  >
                    <View style={styles.notMemberOverlayContent}>
                      <View style={styles.notMemberIconWrap}>
                        <Users size={16} color="#4338ca" />
                      </View>
                      <Text style={styles.notMemberOverlayText} numberOfLines={1}>
                        Join to send message & photos
                      </Text>
                      <View style={styles.notMemberJoinBadge}>
                        <Text style={styles.notMemberJoinBadgeText}>Join</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Right Standalone Circular Send Button */}
              <TouchableOpacity
                style={[
                  styles.sendCircleBtn,
                  ((!text.trim() && !selectedImage) || sending) && styles.sendCircleBtnDisabled,
                ]}
                onPress={handleSend}
                disabled={(!text.trim() && !selectedImage) || sending}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Send size={18} color={(!text.trim() && !selectedImage) ? "#94a3b8" : "#fff"} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
      </View>
      </View>

      {/* Join Community Prompt Modal */}
      <JoinGroupPromptModal
        groupInfo={groupInfo}
        visible={showJoinPromptModal}
        joining={joining}
        onJoin={async () => {
          setShowJoinPromptModal(false);
          setTimeout(() => {
            handleJoin();
          }, 150);
        }}
        onDismiss={() => setShowJoinPromptModal(false)}
      />

      {chatTarget && (
        <ChatRequestModal
          visible={!!chatTarget}
          targetAnonymousId={chatTarget.anonymousId}
          targetNickname={chatTarget.nickname}
          postId={chatTarget.postId}
          onClose={() => setChatTarget(null)}
        />
      )}
      {/* Profile Modal — tap on avatar/nickname in comments */}
      {viewingProfile && (
        <Modal transparent animationType="slide" visible={!!viewingProfile} onRequestClose={() => setViewingProfile(null)}>
          <TouchableOpacity style={styles.profileModalBackdrop} activeOpacity={1} onPress={() => setViewingProfile(null)}>
            <View style={styles.profileModalSheet}>
              {/* Handle */}
              <View style={styles.profileModalHandle} />
              {/* Avatar */}
              <SafeAvatar name={viewingProfile.nickname} size={72} />
              <Text style={styles.profileModalName}>{viewingProfile.nickname}</Text>
              <Text style={styles.profileModalSub}>Community Member</Text>

              {viewingProfile.anonymousId !== anonymousId && (
                <TouchableOpacity
                  style={styles.profileModalMsgBtn}
                  onPress={() => {
                    setViewingProfile(null);
                    requireGoogle(() =>
                      setChatTarget({
                        anonymousId: viewingProfile.anonymousId,
                        nickname: viewingProfile.nickname,
                        postId: groupId || 'community',
                      })
                    );
                  }}
                >
                  <MessageSquare size={16} color="#fff" />
                  <Text style={styles.profileModalMsgBtnText}>Send Message Request</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity style={styles.profileModalCloseBtn} onPress={() => setViewingProfile(null)}>
                <Text style={{ fontSize: 14, color: '#64748b', fontWeight: '600' }}>Close</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Edit Message Modal */}
      {editingMessage && (
        <Modal transparent animationType="fade" visible={!!editingMessage} onRequestClose={() => setEditingMessage(null)}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>✏️ Edit Message</Text>
                <TouchableOpacity onPress={() => setEditingMessage(null)}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.editInput, { minHeight: 80, textAlignVertical: 'top' }]}
                value={editingMessage.text}
                onChangeText={(val) => setEditingMessage({ ...editingMessage, text: val })}
                multiline
                placeholder="Edit your message text..."
                placeholderTextColor="#94a3b8"
              />
              {availableTags.length > 0 && (
                <>
                  <Text style={styles.editLabel}>SELECT CATEGORY / TAG</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
                    {availableTags.map((t: string) => {
                      const isActive = editingMessage.tag === t;
                      return (
                        <TouchableOpacity
                          key={t}
                          style={[styles.tagChipInput, isActive && styles.tagChipInputActive]}
                          onPress={() => setEditingMessage({ ...editingMessage, tag: isActive ? null : t })}
                        >
                          <Text style={[styles.tagChipText, isActive && styles.tagChipTextActive]}>{String(t).replace(/^#/, '')}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}
              <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
                <TouchableOpacity
                  style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: '#f1f5f9' }}
                  onPress={() => setEditingMessage(null)}
                >
                  <Text style={{ fontWeight: '700', color: '#64748b' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: '#0f172a' }}
                  onPress={async () => {
                    const newText = editingMessage.text || '';
                    const newTag = editingMessage.tag || null;
                    const targetId = editingMessage._id;
                    setMessages(prev => prev.map(m => m._id === targetId ? { ...m, text: newText, tag: newTag, edited: true } : m));
                    setEditingMessage(null);
                    try {
                      await fetch(`${API_URL}/groups/${groupId || 'main'}/messages/${targetId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ requesterId: anonymousId, text: newText, tag: newTag }),
                      });
                    } catch (err) {
                      console.error('Edit save error:', err);
                    }
                  }}
                >
                  <Text style={{ fontWeight: '700', color: '#fff' }}>Save Changes</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}

      {/* Full-Screen Image Viewer Modal */}
      {viewingImage && (
        <Modal
          visible={!!viewingImage}
          transparent
          animationType="fade"
          onRequestClose={() => setViewingImage(null)}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' }}>
            <TouchableOpacity
              style={{ position: 'absolute', top: 45, right: 20, zIndex: 99, padding: 10, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 24 }}
              onPress={() => setViewingImage(null)}
            >
              <X size={24} color="#ffffff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center', padding: 10 }}
              activeOpacity={1}
              onPress={() => setViewingImage(null)}
            >
              <Image
                source={{ uri: viewingImage }}
                style={{ width: '100%', height: '90%' }}
                resizeMode="contain"
              />
            </TouchableOpacity>
          </SafeAreaView>
        </Modal>
      )}

      {/* Web Action Sheet Modal for 3-Dots Menu */}
      {Platform.OS === 'web' && webActionItem && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setWebActionItem(null)}>
          <TouchableOpacity style={styles.profileModalBackdrop} activeOpacity={1} onPress={() => setWebActionItem(null)}>
            <View style={styles.profileModalSheet} onStartShouldSetResponder={() => true}>
              <View style={styles.profileModalHandle} />
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>
                Options for message by {webActionItem.nickname}
              </Text>

              {webActionItem.anonymousId === anonymousId ? (
                <>
                  <TouchableOpacity
                    style={{ paddingVertical: 12, paddingHorizontal: 16, width: '100%', backgroundColor: '#f1f5f9', borderRadius: 12, marginBottom: 8, alignItems: 'center' }}
                    onPress={() => {
                      const item = webActionItem;
                      setWebActionItem(null);
                      handleEditMsg(item);
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>✏️ Edit Message</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ paddingVertical: 12, paddingHorizontal: 16, width: '100%', backgroundColor: '#fef2f2', borderRadius: 12, marginBottom: 8, alignItems: 'center' }}
                    onPress={() => {
                      const id = webActionItem._id;
                      setWebActionItem(null);
                      handleModDeleteMsg(id);
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#ef4444' }}>🗑️ Delete Message</Text>
                  </TouchableOpacity>
                </>
              ) : isMod ? (
                <>
                  <TouchableOpacity
                    style={{ paddingVertical: 12, paddingHorizontal: 16, width: '100%', backgroundColor: '#fef2f2', borderRadius: 12, marginBottom: 8, alignItems: 'center' }}
                    onPress={() => {
                      const id = webActionItem._id;
                      setWebActionItem(null);
                      handleModDeleteMsg(id);
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#ef4444' }}>🗑️ Delete Message</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ paddingVertical: 12, paddingHorizontal: 16, width: '100%', backgroundColor: '#fef2f2', borderRadius: 12, marginBottom: 8, alignItems: 'center' }}
                    onPress={() => {
                      const targetId = webActionItem.anonymousId;
                      const nick = webActionItem.nickname;
                      setWebActionItem(null);
                      handleModBan(targetId, nick);
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#ef4444' }}>🚫 Ban User</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={{ paddingVertical: 12, paddingHorizontal: 16, width: '100%', backgroundColor: '#fef2f2', borderRadius: 12, marginBottom: 8, alignItems: 'center' }}
                  onPress={() => {
                    setWebActionItem(null);
                    alert('Thank you for keeping the community safe. Message reported.');
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#ef4444' }}>🛡️ Report Message</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity style={{ paddingVertical: 10, marginTop: 4 }} onPress={() => setWebActionItem(null)}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#64748b' }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const WEB_COMMUNITY_MAX_WIDTH = 780;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    ...(Platform.OS === 'web' ? {
      alignItems: 'center' as const,
      backgroundColor: '#f1f5f9',
    } : {}),
  },
  webWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: WEB_COMMUNITY_MAX_WIDTH,
    backgroundColor: '#ffffff',
    ...(Platform.OS === 'web' ? {
      alignSelf: 'center' as const,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: '#e2e8f0',
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.05,
      shadowRadius: 16,
    } : {}),
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  nearbyLocationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#dbeafe',
    width: '100%',
  },
  nearbyLocationBannerText: {
    fontSize: 11.5,
    color: '#475569',
    flex: 1,
  },
  nearbyRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffffff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  nearbyRefreshBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#2563eb',
  },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
    gap: 8,
    width: '100%',
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center',
  },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
  },
  headerAvatarImg: { width: 36, height: 36, borderRadius: 18 },
  headerAvatarText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    maxWidth: Platform.OS === 'web' ? 320 : 150,
  },
  headerSub: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginTop: 1 },
  modLabel: { fontSize: 10, color: '#7c3aed', fontWeight: '700' },

  headerActions: { flexDirection: 'row', gap: 6 },
  headerActionBtn: {
    height: 32, paddingHorizontal: 10, borderRadius: 10,
    backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center',
  },
  headerActionText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  groupNotifBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#ef4444',
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  groupNotifBadgeText: {
    color: '#ffffff',
    fontSize: 8.5,
    fontWeight: '800',
  },

  // Rules popup
  rulesOverlay: {
    position: 'absolute', bottom: 100, left: 14, right: 14, zIndex: 99,
    ...(Platform.OS === 'web' ? {
      maxWidth: 580,
      width: '90%',
      alignSelf: 'center' as const,
      left: undefined,
      right: undefined,
    } : {}),
  },
  rulesCard: {
    backgroundColor: '#0f172a', borderRadius: 20, padding: 20,
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, elevation: 12,
  },
  rulesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  rulesTitle: { fontSize: 17, fontWeight: '900', color: '#fff' },
  ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  ruleDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)', marginTop: 7 },
  ruleText: { flex: 1, color: 'rgba(255,255,255,0.85)', fontSize: 13, lineHeight: 19 },
  rulesBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12,
    paddingVertical: 10, alignItems: 'center', marginTop: 12,
  },
  rulesBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  // Messages
  listContent: { padding: 14, gap: 10, paddingBottom: 8, width: '100%' },
  listContentEmpty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyBox: { alignItems: 'center', gap: 10 },

  // Team Aaskitt broadcast card
  broadcastCard: {
    backgroundColor: '#eff6ff', borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: '#bfdbfe', marginHorizontal: 4,
  },
  broadcastHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  broadcastBadge: { fontSize: 12, fontWeight: '800', color: '#2563eb' },
  broadcastTime: { fontSize: 10, color: '#93c5fd' },
  broadcastText: { fontSize: 14, color: '#1e40af', lineHeight: 20, fontWeight: '500' },
  emptyEmoji: { fontSize: 48 },
  emptyText: { color: '#94a3b8', fontSize: 15, fontWeight: '500' },

  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  msgRowOwn: { justifyContent: 'flex-end' },
  avatarWrap: { marginBottom: 20 },
  msgContentCol: { maxWidth: '75%', gap: 3 },

  msgNickname: { fontSize: 11, fontWeight: '700', color: '#64748b', marginLeft: 4 },

  replyQuote: {
    backgroundColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5,
    borderLeftWidth: 3, borderLeftColor: '#94a3b8',
  },
  replyQuoteOwn: { borderLeftColor: '#0f172a', backgroundColor: '#f1f5f9' },
  replyQuoteText: { fontSize: 11, color: '#64748b', fontStyle: 'italic' },

  bubble: {
    borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10,
    shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 3, elevation: 1,
  },
  bubbleOwn: { backgroundColor: '#0f172a', borderBottomRightRadius: 4 },
  bubbleThem: { backgroundColor: '#fff', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#e2e8f0' },
  bubbleText: { fontSize: 14, color: '#1e293b', lineHeight: 20 },
  bubbleTextOwn: { color: '#fff' },

  msgImage: { width: 200, height: 160, borderRadius: 12, marginBottom: 4 },

  msgMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2, marginLeft: 4 },
  msgTime: { fontSize: 10, color: '#94a3b8', fontWeight: '600' },
  metaAction: { fontSize: 11, fontWeight: '700', color: '#64748b' },

  // Top Tag Filter Bar
  topFilterBar: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingVertical: 10,
  },
  topFilterScroll: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  topFilterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  topFilterPillActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  topFilterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  topFilterPillTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  // Card layout for messages (Community & Group Feed)
  messageCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  cardAuthorTextCol: {
    marginLeft: 12,
    flex: 1,
  },
  cardAuthorName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  cardTimeText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  ownBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  ownBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563eb',
  },
  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagPillBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  tagPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#166534',
  },
  modActionBtn: {
    padding: 4,
  },
  cardImageWrap: {
    width: '100%',
    maxHeight: 380,
    minHeight: 180,
    backgroundColor: '#0f172a',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    maxHeight: 380,
    minHeight: 180,
  },
  imageZoomHintBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  imageZoomHintText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  cardBodyText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: '#1e293b',
    marginBottom: 6,
  },
  sourceUrlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 6,
  },
  sourceUrlText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1d4ed8',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  cardFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  statPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  replyPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  replyPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  messagePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  messagePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  yourPostPill: {
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  yourPostPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  replyQuoteBoxCard: {
    backgroundColor: '#f8fafc',
    borderLeftWidth: 3,
    borderLeftColor: '#3b82f6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 10,
  },
  replyQuoteAuthorCard: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 2,
  },
  replyQuoteContentCard: {
    fontSize: 12,
    color: '#64748b',
  },

  // Comment Thread (inline like PostCard)
  commentSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  commentNode: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  commentName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  commentTime: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  commentText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    marginTop: 2,
  },
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  commentInputCapsule: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    minHeight: 38,
    justifyContent: 'center',
  },
  commentInput: {
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: 6,
    ...(Platform.OS === 'web' ? {
      outlineWidth: 0,
      outlineColor: 'transparent',
      outlineStyle: 'none' as any,
    } : {}),
  },
  commentSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentReplyNode: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 8,
    marginLeft: 36,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: '#e2e8f0',
  },
  commentReplyBtn: {
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  commentReplyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  nestedRepliesContainer: {
    marginTop: 8,
  },
  replyingToBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  replyingToBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#1e40af',
    fontWeight: '600',
  },

  // Profile Modal
  profileModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end',
    ...(Platform.OS === 'web' ? { alignItems: 'center' as const, padding: 20 } : {}),
  },
  profileModalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 36,
    alignItems: 'center',
    gap: 10,
    ...(Platform.OS === 'web' ? {
      maxWidth: 480,
      width: '100%',
      alignSelf: 'center' as const,
      borderRadius: 28,
      marginBottom: 30,
    } : {}),
  },
  profileModalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e2e8f0',
    marginBottom: 16,
  },
  profileModalName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 10,
  },
  profileModalSub: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '500',
    marginBottom: 6,
  },
  profileModalMsgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 24,
    marginTop: 10,
    width: '100%',
    justifyContent: 'center',
  },
  profileModalMsgBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fff',
  },
  profileModalCloseBtn: {
    marginTop: 10,
    paddingVertical: 10,
  },


  // Input
  inputContainer: {
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#f1f5f9',
    paddingHorizontal: 12, paddingTop: 8,
  },
  bannedBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fef2f2', padding: 14,
    borderTopWidth: 1, borderTopColor: '#fecaca',
  },
  bannedText: { color: '#ef4444', fontWeight: '700', fontSize: 13 },

  replyBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#f1f5f9', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8,
  },
  replyBannerText: { flex: 1, fontSize: 12, color: '#64748b' },

  imagePreviewRow: { position: 'relative', marginBottom: 8, alignSelf: 'flex-start' },
  imagePreview: { width: 80, height: 80, borderRadius: 12 },
  imageRemove: {
    position: 'absolute', top: -6, right: -6,
    backgroundColor: '#ef4444', borderRadius: 10, padding: 3,
  },

  tagSelectorScroll: { gap: 8, paddingHorizontal: 2 },
  tagChipInput: {
    backgroundColor: '#f1f5f9', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  tagChipInputActive: {
    backgroundColor: '#f0fdf4', borderColor: '#22c55e',
  },
  tagChipText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  tagChipTextActive: { color: '#16a34a' },

  msgTagRow: { flexDirection: 'row', marginBottom: 4 },
  msgTagBubble: {
    backgroundColor: '#f1f5f9', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2,
  },
  msgTagBubbleOwn: { backgroundColor: 'rgba(255,255,255,0.2)' },
  msgTagBubbleThem: { backgroundColor: '#f0fdf4' },
  msgTagBubbleText: { fontSize: 9, fontWeight: '800', color: '#16a34a' },
  msgTagBubbleTextOwn: { color: '#fff' },

  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  imgBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center',
  },
  input: {
    flex: 1, backgroundColor: '#f8fafc', borderRadius: 20,
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 14, color: '#0f172a', maxHeight: 100,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },

  // ONE-MODE SLEEK COMPOSER BAR (Spacious & Convenient Layout)
  composeOuterBox: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    paddingHorizontal: 14,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 4,
  },
  composeRowLayout: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  composerWhiteCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
    justifyContent: 'center',
  },
  composerInputRowTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  composerCardInput: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 22,
    color: '#0f172a',
    paddingTop: Platform.OS === 'ios' ? 9 : 8,
    paddingBottom: Platform.OS === 'ios' ? 9 : 8,
    paddingLeft: 4,
    paddingRight: 6,
    fontWeight: '400',
    ...(Platform.OS === 'web' ? {
      outlineWidth: 0,
      outlineColor: 'transparent',
      outlineStyle: 'none' as any,
      resize: 'none' as any,
    } : {}),
  },
  composerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 4,
  },
  composerIconCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  composerCardTagRow: {
    marginTop: 6,
  },
  tagPillCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tagPillCardActive: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  tagPillCardText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  tagPillCardTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  sendCircleBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 3,
  },
  sendCircleBtnDisabled: {
    backgroundColor: '#e2e8f0',
    shadowOpacity: 0,
    elevation: 0,
  },
  replyBannerSleek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#3b82f6',
  },
  replyBannerTextSleek: {
    flex: 1,
    fontSize: 12,
    color: '#1e293b',
  },
  bannerCloseBtn: {
    padding: 2,
  },
  imagePreviewSleekBox: {
    position: 'relative',
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  imagePreviewSleek: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  imageRemoveSleek: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#ef4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unifiedComposerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 6,
    paddingVertical: 4,
    minHeight: 48,
    maxHeight: 110,
  },
  photoActionBtnInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  sleekInputText: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
    paddingVertical: 8,
    paddingHorizontal: 6,
    textAlignVertical: 'center',
  },
  inputClearBtn: {
    padding: 4,
    marginLeft: 4,
  },
  sleekSendBtnInner: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  sleekSendBtnDisabled: {
    backgroundColor: '#cbd5e1',
    shadowOpacity: 0,
    elevation: 0,
  },
  joinScreen: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    padding: 28, gap: 12,
  },
  joinAvatar: {
    width: 72, height: 72, borderRadius: 22,
    backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
    marginBottom: 8,
  },
  joinAvatarText: { color: '#fff', fontSize: 30, fontWeight: '900' },
  joinGroupName: { fontSize: 22, fontWeight: '900', color: '#0f172a', textAlign: 'center', letterSpacing: -0.5 },
  joinRulesBox: {
    backgroundColor: '#f8fafc', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#e2e8f0', width: '100%', gap: 6, marginTop: 4,
  },
  joinRulesLabel: { fontSize: 13, fontWeight: '800', color: '#334155' },
  joinRulesText: { fontSize: 13, color: '#64748b', lineHeight: 20 },
  joinNoRules: { fontSize: 13, color: '#94a3b8', fontStyle: 'italic', textAlign: 'center' },
  joinSubtext: { fontSize: 12, color: '#94a3b8', fontWeight: '600' },
  joinBtn: {
    backgroundColor: '#0f172a', borderRadius: 20,
    paddingHorizontal: 40, paddingVertical: 14, marginTop: 12,
    shadowColor: '#0f172a', shadowOpacity: 0.2, shadowRadius: 10, elevation: 4,
  },
  joinBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    maxHeight: '85%',
    ...(Platform.OS === 'web' ? {
      maxWidth: 540,
      width: '100%',
      alignSelf: 'center' as const,
    } : {}),
  },
  editLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  editInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    marginBottom: 14,
  },
  dpPickBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#e2e8f0',
  },
  dpImg: {
    width: '100%',
    height: '100%',
  },
  dpFallback: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpFallbackText: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
  },
  dpEditBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingVertical: 2,
    alignItems: 'center',
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  tagAddBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  tagAddText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
  tagChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  tagChipEdit: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagChipTextEdit: {
    color: '#2563eb',
    fontSize: 12,
    fontWeight: '600',
  },
  editActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  editCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  editCancelText: {
    color: '#64748b',
    fontWeight: '600',
  },
  editSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0f172a',
    alignItems: 'center',
  },
  editSaveText: {
    color: '#fff',
    fontWeight: '600',
  },

  // Modal Overlay
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  // Not Member Overlay on Composer Bar
  notMemberOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    borderWidth: 1.5,
    borderColor: '#c7d2fe',
  },
  notMemberOverlayContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 12,
  },
  notMemberIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eef2ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  notMemberOverlayText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  notMemberJoinBadge: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  notMemberJoinBadgeText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },

  // Join Prompt Card Modal
  joinPromptCard: {
    backgroundColor: '#ffffff',
    borderRadius: 28,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  joinPromptAvatarWrapper: {
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  joinPromptAvatarImg: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  joinBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 10,
  },
  joinBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4338ca',
  },
  joinPromptTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 6,
  },
  joinPromptSubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  joinPromptMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  joinPromptMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  joinPromptMetaText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748b',
  },
  joinPromptRulesBox: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  joinPromptRulesLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  joinPromptRulesText: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16,
  },
  joinPromptBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  joinPromptCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
    alignItems: 'center',
  },
  joinPromptCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  joinPromptConfirmBtn: {
    flex: 1.4,
    paddingVertical: 13,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  joinPromptConfirmText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
});
