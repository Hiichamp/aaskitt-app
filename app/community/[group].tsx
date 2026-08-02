import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, Alert, ScrollView,
  TouchableOpacity, KeyboardAvoidingView, Platform, Keyboard,
  Animated, Image, ActivityIndicator, Share, ActionSheetIOS, Modal
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Send, X, ChevronLeft, CornerDownLeft, ImageIcon, Share2, Shield, Trash2, Ban } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../contexts/AuthContext';
import { API_URL } from '../../constants/config';
import { timeAgo } from '../../utils/time';
import ChatRequestModal from '../../components/ChatRequestModal';

// ─── Safe Avatar ─────────────────────────────────────────────────────────────
const SafeAvatar = ({ name, size = 32 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{initials}</Text>
    </View>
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

// ─── Main Group Chat Screen ────────────────────────────────────────────────────
export default function GroupChatScreen() {
  const router = useRouter();
  const { group: groupId } = useLocalSearchParams<{ group: string }>();
  const { anonymousId, nickname, socket, requireName, expoPushToken } = useAuth();
  const insets = useSafeAreaInsets();

  const [groupInfo, setGroupInfo] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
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

  const flatListRef = useRef<FlatList>(null);
  const isMod = groupInfo?.creatorId === anonymousId;

  // Keyboard listeners
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  // Fetch group info + messages
  const fetchAll = useCallback(async () => {
    if (!groupId) return;
    try {
      const [gRes, mRes] = await Promise.all([
        fetch(`${API_URL}/groups/${groupId}`),
        fetch(`${API_URL}/community/${groupId}`),
      ]);
      const gData = await gRes.json();
      const mData = await mRes.json();

      if (gRes.ok) {
        setGroupInfo(gData);
        setIsBanned(gData.bannedUsers?.includes(anonymousId) ?? false);
        const memberCheck = gData.members?.some((m: any) => m.anonymousId === anonymousId) ?? false;
        setIsMember(memberCheck);
      }
      if (mRes.ok) {
        setMessages(Array.isArray(mData) ? mData : []);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 100);
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [groupId, anonymousId]);

  useFocusEffect(useCallback(() => { fetchAll(); }, [fetchAll]));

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
    if (!nickname) { requireName(() => handleJoin()); return; }
    setJoining(true);
    try {
      const res = await fetch(`${API_URL}/groups/${groupId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonymousId, nickname, expoPushToken: expoPushToken || undefined }),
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
        const mRes = await fetch(`${API_URL}/community/${groupId}`);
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
  };

  // Socket listeners
  useEffect(() => {
    if (!socket) return;

    const onMsg = (msg: any) => {
      if (msg.groupId?.toString() === groupId?.toString()) {
        setMessages(prev => [...prev, msg]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
      }
    };
    const onDelete = ({ groupId: gId, msgId }: any) => {
      if (gId?.toString() === groupId?.toString()) {
        setMessages(prev => prev.filter(m => m._id !== msgId));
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
    socket.on('bannedFromGroup', onBanned);
    socket.on('groupDeleted', onGroupDeleted);
    socket.on('groupUpdated', onGroupUpdated);

    return () => {
      socket.off('newCommunityMessage', onMsg);
      socket.off('communityMessageDeleted', onDelete);
      socket.off('bannedFromGroup', onBanned);
      socket.off('groupDeleted', onGroupDeleted);
      socket.off('groupUpdated', onGroupUpdated);
    };
  }, [socket, groupId]);

  const handleShare = async () => {
    if (!groupInfo) return;
    const inviteLink = `https://play.google.com/store/apps/details?id=com.aaskitt.original`;
    const message = `Join my group "${groupInfo.name}" on Aaskitt!\n\nInvite Code: ${groupInfo.inviteCode}\n\nDownload the app: ${inviteLink}`;
    try {
      await Share.share({ message, title: `Join ${groupInfo.name} on Aaskitt` });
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
    if (!nickname) { requireName(() => handleSend()); return; }

    if (groupInfo?.tags?.length > 0 && !selectedTag) {
      Alert.alert('Tag Required', 'Please select a tag before posting.');
      return;
    }

    setSending(true);
    try {
      await fetch(`${API_URL}/community/${groupId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonymousId, nickname,
          text: text.trim(),
          image: selectedImage || undefined,
          tag: selectedTag || undefined,
          replyTo: replyingTo?._id || undefined,
        }),
      });
      setText('');
      setSelectedImage(null);
      setReplyingTo(null);
      // Keep selectedTag for next message (convenience)
    } catch {
      Alert.alert('Error', 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleModDeleteMsg = (msgId: string) => {
    Alert.alert('Delete Message', 'Delete this message?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await fetch(`${API_URL}/groups/${groupId}/messages/${msgId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requesterId: anonymousId }),
          });
        }
      }
    ]);
  };

  const handleModBan = (targetId: string, targetNickname: string) => {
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

  const renderItem = ({ item }: { item: any }) => {
    const isOwn = item.anonymousId === anonymousId;
    const isAdminBroadcast = item.isAdminBroadcast || item.anonymousId === 'team_aaskitt';

    // Team Aaskitt broadcast — full-width announcement card
    if (isAdminBroadcast) {
      return (
        <View style={styles.broadcastCard}>
          <View style={styles.broadcastHeader}>
            <Text style={styles.broadcastBadge}>📢 Team Aaskitt</Text>
            <Text style={styles.broadcastTime}>{timeAgo(item.createdAt)}</Text>
          </View>
          <Text style={styles.broadcastText}>{item.text}</Text>
        </View>
      );
    }

    return (
      <View style={[styles.msgRow, isOwn && styles.msgRowOwn]}>
        {!isOwn && <View style={styles.avatarWrap}><SafeAvatar name={item.nickname} size={30} /></View>}

        <View style={styles.msgContentCol}>
          <Text style={[styles.msgNickname, isOwn && { alignSelf: 'flex-end' }]}>{item.nickname}</Text>

          {item.replyTo && (
            <View style={[styles.replyQuote, isOwn && styles.replyQuoteOwn]}>
              <Text style={styles.replyQuoteText} numberOfLines={1}>↩ {item.replyTo.nickname}: {item.replyTo.text}</Text>
            </View>
          )}

          <View style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleThem]}>
            {item.tag ? (
              <View style={[styles.msgTagRow, isOwn && { justifyContent: 'flex-end' }]}>
                <View style={[styles.msgTagBubble, isOwn ? styles.msgTagBubbleOwn : styles.msgTagBubbleThem]}>
                  <Text style={[styles.msgTagBubbleText, isOwn && styles.msgTagBubbleTextOwn]}># {item.tag}</Text>
                </View>
              </View>
            ) : null}
            {item.image ? <Image source={{ uri: item.image }} style={styles.msgImage} resizeMode="cover" /> : null}
            {item.text ? <Text style={[styles.bubbleText, isOwn && styles.bubbleTextOwn]}>{item.text}</Text> : null}
          </View>

          <View style={[styles.msgMeta, isOwn && { justifyContent: 'flex-end' }]}>
            <Text style={styles.msgTime}>{timeAgo(item.createdAt)}</Text>
            {!isOwn && (
              <>
                <TouchableOpacity onPress={() => setReplyingTo(item)}>
                  <Text style={styles.metaAction}>Reply</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => {
                  requireName(() => setChatTarget({ anonymousId: item.anonymousId, nickname: item.nickname, postId: 'community' }));
                }}>
                  <Text style={styles.metaAction}>Message</Text>
                </TouchableOpacity>
                {isMod && (
                  <>
                    <TouchableOpacity onPress={() => handleModDeleteMsg(item._id)}>
                      <Trash2 size={12} color="#ef4444" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleModBan(item.anonymousId, item.nickname)}>
                      <Ban size={12} color="#f97316" />
                    </TouchableOpacity>
                  </>
                )}
              </>
            )}
            {isOwn && isMod && (
              <TouchableOpacity onPress={() => handleModDeleteMsg(item._id)}>
                <Trash2 size={12} color="#ef4444" />
              </TouchableOpacity>
            )}
          </View>
        </View>
        {isOwn && <View style={{ width: 30 }} />}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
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
              {groupInfo?.members?.length ?? 0} {groupInfo?.members?.length === 1 ? 'member' : 'members'}
              {isMod ? ' • ✏️ Edit' : ''}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => setShowRules(true)} style={styles.headerActionBtn}>
            <Text style={styles.headerActionText}>Rules</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.headerActionBtn}>
            <Share2 size={16} color="#64748b" />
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
          requesterId={anonymousId}
        />
      )}

      {/* Join Gate — shown if user is not a member yet */}
      {!loading && !isMember ? (
        <View style={styles.joinScreen}>
          <View style={styles.joinAvatar}>
            <Text style={styles.joinAvatarText}>{groupInfo?.name?.charAt(0)?.toUpperCase() ?? '?'}</Text>
          </View>
          <Text style={styles.joinGroupName}>{groupInfo?.name}</Text>
          {groupInfo?.rules ? (
            <View style={styles.joinRulesBox}>
              <Text style={styles.joinRulesLabel}>📋 Group Rules</Text>
              <Text style={styles.joinRulesText}>{groupInfo.rules}</Text>
            </View>
          ) : (
            <Text style={styles.joinNoRules}>No specific rules — just be nice!</Text>
          )}
          <Text style={styles.joinSubtext}>Created by {groupInfo?.creatorNickname}</Text>
          {isBanned ? (
            <View style={styles.bannedBar}>
              <Ban size={16} color="#ef4444" />
              <Text style={styles.bannedText}>You're banned from this group.</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.joinBtn} onPress={handleJoin} disabled={joining} activeOpacity={0.85}>
              {joining ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.joinBtnText}>Join Group</Text>}
            </TouchableOpacity>
          )}
        </View>
      ) : (
      /* Chat */
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {loading ? (
          <View style={styles.center}><ActivityIndicator size="large" color="#0f172a" /></View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item._id}
            renderItem={renderItem}
            contentContainerStyle={[styles.listContent, messages.length === 0 && styles.listContentEmpty]}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyEmoji}>💬</Text>
                <Text style={styles.emptyText}>No messages yet. Start the conversation!</Text>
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
        ) : (
          <View style={[styles.inputContainer, { paddingBottom: isKeyboardVisible ? 10 : Math.max(insets.bottom + 90, 100) }]}>
            {replyingTo && (
              <View style={styles.replyBanner}>
                <CornerDownLeft size={13} color="#64748b" />
                <Text style={styles.replyBannerText} numberOfLines={1}>
                  Replying to <Text style={{ fontWeight: '800' }}>{replyingTo.nickname}</Text>: {replyingTo.text}
                </Text>
                <TouchableOpacity onPress={() => setReplyingTo(null)}><X size={14} color="#ef4444" /></TouchableOpacity>
              </View>
            )}

            {selectedImage && (
              <View style={styles.imagePreviewRow}>
                <Image source={{ uri: selectedImage }} style={styles.imagePreview} />
                <TouchableOpacity onPress={() => setSelectedImage(null)} style={styles.imageRemove}>
                  <X size={14} color="#fff" />
                </TouchableOpacity>
              </View>
            )}

            {/* Tag Selector */}
            {groupInfo?.tags && groupInfo.tags.length > 0 && (
              <View style={{ marginBottom: 8 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagSelectorScroll}>
                  {groupInfo.tags.map((t: string) => {
                    const isActive = selectedTag === t;
                    return (
                      <TouchableOpacity
                        key={t}
                        style={[styles.tagChipInput, isActive && styles.tagChipInputActive]}
                        onPress={() => setSelectedTag(isActive ? null : t)}
                      >
                        <Text style={[styles.tagChipText, isActive && styles.tagChipTextActive]}># {t}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            <View style={styles.inputBar}>
              <TouchableOpacity onPress={pickImage} style={styles.imgBtn}>
                <ImageIcon size={20} color="#64748b" />
              </TouchableOpacity>
              <TextInput
                style={styles.input}
                placeholder="Type a message..."
                placeholderTextColor="#94a3b8"
                value={text}
                onChangeText={setText}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                style={[styles.sendBtn, ((!text.trim() && !selectedImage) || sending) && styles.sendBtnDisabled]}
                onPress={handleSend}
                disabled={(!text.trim() && !selectedImage) || sending}
              >
                {sending ? <ActivityIndicator size="small" color="#fff" /> : <Send size={16} color="#fff" />}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
      )}

      {chatTarget && (
        <ChatRequestModal
          visible={!!chatTarget}
          targetAnonymousId={chatTarget.anonymousId}
          targetNickname={chatTarget.nickname}
          postId={chatTarget.postId}
          onClose={() => setChatTarget(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
    gap: 8,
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
  headerTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', maxWidth: 150 },
  headerSub: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginTop: 1 },
  modLabel: { fontSize: 10, color: '#7c3aed', fontWeight: '700' },

  headerActions: { flexDirection: 'row', gap: 6 },
  headerActionBtn: {
    height: 32, paddingHorizontal: 10, borderRadius: 10,
    backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center',
  },
  headerActionText: { fontSize: 12, fontWeight: '700', color: '#64748b' },

  // Rules popup
  rulesOverlay: {
    position: 'absolute', bottom: 100, left: 14, right: 14, zIndex: 99,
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
  listContent: { padding: 14, gap: 10, paddingBottom: 8 },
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
});
