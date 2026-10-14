import React, { useState, memo } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, Platform, UIManager, Modal, Image, Linking } from 'react-native';
import { MessageCircle, Eye, Trash2, Flag, MapPin, Pencil, Check, X, Users, ArrowUpRight, Share2 } from 'lucide-react-native';
import { useRouter } from 'expo-router';

// Safe avatar component that won't crash if SVG fails to load
const SafeAvatar = ({ name, size = 36 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};
import { calculateDistance } from '../utils/distance';
import { timeAgo } from '../utils/time';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import CommentThread from './CommentThread';
import ChatRequestModal from './ChatRequestModal';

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

const LinkedText = ({ text, style, onNonLinkPress }: { text: string; style?: any; onNonLinkPress?: () => void }) => {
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
        return (
          <Text key={i} onPress={onNonLinkPress}>
            {part}
          </Text>
        );
      })}
    </Text>
  );
};

type PostCardProps = {
  post: any;
  onDelete: (id: string) => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
  chatPartnerIds?: Set<string>;
};

export default function PostCard({ post, onDelete, expanded: propExpanded, onToggleExpand, chatPartnerIds }: PostCardProps) {
  const router = useRouter();
  const { anonymousId, nickname, location, socket, requireGoogle, interests } = useAuth();
  const [localExpanded, setLocalExpanded] = useState(false);
  const isExpanded = propExpanded !== undefined ? propExpanded : localExpanded;

  const [comments, setComments] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [isReported, setIsReported] = useState(false);
  const [localCommentsCount, setLocalCommentsCount] = useState(post.commentsCount);
  const [chatTarget, setChatTarget] = useState<{ anonymousId: string, nickname: string, postId: string } | null>(null);
  const [viewingProfile, setViewingProfile] = useState<{ anonymousId: string, nickname: string } | null>(null);
  const isOwnPost = anonymousId === post.anonymousId;

  // Edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(post.content || post.text || '');
  const [localContent, setLocalContent] = useState(post.content || post.text || '');
  const [localEditedAt, setLocalEditedAt] = useState(post.editedAt || post.edited || null);
  const [saving, setSaving] = useState(false);

  // Sync local count with post prop updates (like pull-to-refresh)
  React.useEffect(() => {
    setLocalCommentsCount(post.commentsCount);
    setLocalContent(post.content || post.text || '');
  }, [post.commentsCount, post.content, post.text]);

  // Real-time live comments via Socket.io
  React.useEffect(() => {
    if (!socket) return;

    const handleNewComment = (data: { postId?: string, msgId?: string, comment: any }) => {
      const targetId = data.postId || data.msgId;
      if (targetId === post._id) {
        // If it's our own comment, the HTTP request handles it, so skip to avoid duplicates/race conditions
        if (data.comment.anonymousId === anonymousId) return;

        // Increment count live!
        setLocalCommentsCount((prev: number) => prev + 1);

        // If the comment thread is expanded, append the new comment
        if (isExpanded) {
          setComments(prev => {
            if (prev.some(c => c._id === data.comment._id)) return prev;
            return [...prev, data.comment];
          });
        }
      }
    };

    const handlePostEdited = (data: { postId?: string, msgId?: string, content?: string, text?: string, editedAt?: string }) => {
      const targetId = data.postId || data.msgId;
      if (targetId === post._id) {
        setLocalContent(data.content || data.text || '');
        setLocalEditedAt(data.editedAt || true);
      }
    };

    socket.on('commentAdded', handleNewComment);
    socket.on('messageCommentAdded', handleNewComment);
    socket.on('postEdited', handlePostEdited);

    return () => {
      socket.off('commentAdded', handleNewComment);
      socket.off('messageCommentAdded', handleNewComment);
      socket.off('postEdited', handlePostEdited);
    };
  }, [socket, isExpanded, post._id, anonymousId]);

  // Fetch comments Reactively when isExpanded becomes true
  React.useEffect(() => {
    if (isExpanded && comments.length === 0 && !loadingComments) {
      setLoadingComments(true);
      api.getComments(post._id).then(data => {
        if (Array.isArray(data)) {
          setComments(data);
          setLocalCommentsCount(data.length);
        }
        setLoadingComments(false);
      }).catch(err => {
        console.error(err);
        setLoadingComments(false);
      });
    }
  }, [isExpanded, post._id]);

  const handleExpand = () => {
    if (onToggleExpand) {
      onToggleExpand();
    } else {
      setLocalExpanded(!localExpanded);
    }
  };

  const handleDelete = () => {
    if (Platform.OS === 'web') {
      const confirmDelete = window.confirm('Are you sure you want to delete this post?');
      if (confirmDelete) {
        api.deletePost(post._id, anonymousId!).then(() => onDelete(post._id));
      }
    } else {
      Alert.alert('Delete Post', 'Are you sure?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
            api.deletePost(post._id, anonymousId!).then(() => onDelete(post._id));
          }
        }
      ]);
    }
  };

  const handleEdit = () => {
    setEditText(localContent);
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!editText.trim()) return;
    if (editText.trim() === localContent) { setIsEditing(false); return; }
    setSaving(true);
    try {
      const updated = await api.editPost(post._id, anonymousId!, editText.trim());
      if (!updated.error) {
        setLocalContent(updated.content || updated.text || editText.trim());
        setLocalEditedAt(updated.editedAt || new Date());
      }
      setIsEditing(false);
    } catch (e) {
      Alert.alert('Error', 'Could not save edit. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditText(localContent);
  };

  const handleReport = () => {
    if (isReported) return;
    if (Platform.OS === 'web') {
      const confirmReport = window.confirm('Report this post as inappropriate?');
      if (confirmReport) {
        setIsReported(true);
        api.reportPost(post._id).catch(() => {});
        alert('Thank you for reporting. Our moderation team will review this post.');
      }
    } else {
      Alert.alert('Report Post', 'Is this post inappropriate, spam, or violates guidelines?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: () => {
            setIsReported(true);
            api.reportPost(post._id).catch(() => {});
            Alert.alert('Report Submitted', 'Thank you for keeping our community safe. Our moderation team will review this post.');
          }
        }
      ]);
    }
  };

  return (
    <>
    <View style={styles.card}>
      {/* Community Header Link if post is from a community */}
      {post.groupName ? (
        <View style={styles.communityBar}>
          <TouchableOpacity
            style={styles.communityPill}
            activeOpacity={0.8}
            onPress={() => router.push(`/community/${post.groupSlug || post.groupId}` as any)}
          >
            <Users size={12} color="#2563eb" />
            <Text style={styles.communityPillText} numberOfLines={1}>{post.groupName}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.header}>
        {/* Left: Avatar + Info */}
        <View style={styles.userInfo}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setViewingProfile({ anonymousId: post.anonymousId, nickname: post.nickname || 'Anonymous' })}
          >
            <SafeAvatar name={post.nickname || 'A'} size={32} />
          </TouchableOpacity>
          <View style={styles.userText}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setViewingProfile({ anonymousId: post.anonymousId, nickname: post.nickname || 'Anonymous' })}
            >
              <Text style={styles.nickname} numberOfLines={1}>{post.nickname || 'Anonymous'}</Text>
            </TouchableOpacity>
            <View style={styles.metaRow}>
              <Text style={styles.meta}>{timeAgo(post.createdAt)}</Text>
              <Text style={styles.metaDot}>•</Text>
              <View style={styles.distanceBadge}>
                <MapPin size={10} color="#2563eb" />
                <Text style={styles.distanceBadgeText}>
                  {calculateDistance(post.location?.coordinates, location, post.anonymousId === anonymousId, post._id)}
                </Text>
              </View>
              {post.locationName ? (
                <>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.locationNameText} numberOfLines={1}>{post.locationName}</Text>
                </>
              ) : null}
            </View>
          </View>
        </View>

        {/* Right: action buttons */}
        {isOwnPost ? (
          <View style={styles.ownActions}>
            <TouchableOpacity onPress={handleEdit} style={styles.actionBtn}>
              <Pencil size={14} color="#64748b" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDelete} style={styles.actionBtn}>
              <Trash2 size={15} color="#ef4444" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={handleReport}
            style={[styles.actionBtn, isReported && styles.reportedBtn]}
            disabled={isReported}
          >
            <Flag size={13} color={isReported ? '#ef4444' : '#cbd5e1'} fill={isReported ? '#ef4444' : 'none'} />
          </TouchableOpacity>
        )}
      </View>

      {isEditing ? (
        <View style={styles.editContainer}>
          <TextInput
            style={styles.editInput}
            value={editText}
            onChangeText={setEditText}
            multiline
            autoFocus
            textAlignVertical="top"
          />
          <View style={styles.editActions}>
            <TouchableOpacity style={styles.editCancelBtn} onPress={handleCancelEdit} disabled={saving}>
              <X size={14} color="#64748b" />
              <Text style={styles.editCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.editSaveBtn} onPress={handleSaveEdit} disabled={saving || !editText.trim()}>
              <Check size={14} color="#fff" />
              <Text style={styles.editSaveText}>{saving ? 'Saving...' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View>
          {localContent ? (
            <View style={{ marginBottom: 6 }}>
              <LinkedText
                text={localContent}
                style={styles.content}
                onNonLinkPress={handleExpand}
              />
              {(() => {
                const detectedUrl = extractFirstUrl(localContent);
                if (!detectedUrl) return null;
                return (
                  <TouchableOpacity
                    style={styles.sourceUrlPill}
                    onPress={() => openExternalLink(detectedUrl)}
                    activeOpacity={0.7}
                  >
                    <ArrowUpRight size={13} color="#2563eb" />
                    <Text style={styles.sourceUrlText} numberOfLines={1}>
                      Open Source ({extractDomain(detectedUrl)})
                    </Text>
                  </TouchableOpacity>
                );
              })()}
              {localEditedAt && (
                <Text style={styles.editedTag}>(edited)</Text>
              )}
            </View>
          ) : null}

          {post.image ? (
            <TouchableOpacity activeOpacity={0.9} style={styles.postImageWrap} onPress={handleExpand}>
              <Image source={{ uri: post.image }} style={styles.postImage} resizeMode="cover" />
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <TouchableOpacity style={styles.stat} onPress={handleExpand} activeOpacity={0.7}>
            <MessageCircle size={14} color="#64748b" />
            <Text style={styles.statText}>{localCommentsCount}</Text>
          </TouchableOpacity>
          <View style={styles.stat}>
            <Eye size={14} color="#64748b" />
            <Text style={styles.statText}>{post.views || 0}</Text>
          </View>
          <TouchableOpacity
            style={styles.stat}
            onPress={async () => {
              const gSlug = post.groupSlug || post.groupId || 'community';
              const pSlug = post.slug || post._id;
              const postUrl = `https://aaskitt.com/community/${gSlug}/${pSlug}`;
              if (Platform.OS === 'web') {
                if (typeof navigator !== 'undefined' && navigator.share) {
                  try {
                    await navigator.share({ title: post.text || post.content || 'Discussion on Aaskitt', url: postUrl });
                    return;
                  } catch {}
                }
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  await navigator.clipboard.writeText(postUrl);
                  Alert.alert('Link Copied', 'Post URL copied to clipboard!');
                  return;
                }
              }
              try {
                const { Share: NativeShare } = require('react-native');
                await NativeShare.share({
                  title: `${post.nickname || 'Community'} Post on Aaskitt`,
                  message: `${post.text || post.content || 'Check out this post on Aaskitt'}\n\n${postUrl}`,
                });
              } catch {}
            }}
            activeOpacity={0.7}
          >
            <Share2 size={13} color="#64748b" />
          </TouchableOpacity>
        </View>

        {/* Message button — on all posts from other users */}
        {!isOwnPost && (
          <TouchableOpacity
            style={styles.msgBtn}
            onPress={() => {
              requireGoogle(() => {
                setChatTarget({
                  anonymousId: post.anonymousId,
                  nickname: post.nickname || 'Anonymous',
                  postId: post._id
                });
              });
            }}
            activeOpacity={0.8}
          >
            <MessageCircle size={14} color="#0f172a" />
            <Text style={styles.msgBtnText}>Message</Text>
          </TouchableOpacity>
        )}
      </View>

      {isExpanded && (
        <View style={styles.commentsSection}>
          <CommentThread 
            postId={post._id} 
            comments={comments} 
            loading={loadingComments} 
            onNewComment={(c) => {
              setComments(prev => {
                if (prev.some(x => x._id === c._id)) return prev;
                // Increment comment count locally for our own added comment
                setLocalCommentsCount((cnt: number) => cnt + 1);
                return [...prev, c];
              });
            }}
            onMessageUser={(user) => {
              setViewingProfile(user);
            }}
          />
        </View>
      )}
    </View>

    {/* Chat Request Modal */}
    {chatTarget && (
      <ChatRequestModal
        visible={!!chatTarget}
        onClose={() => setChatTarget(null)}
        toPost={{ _id: chatTarget.postId, nickname: chatTarget.nickname, anonymousId: chatTarget.anonymousId }}
      />
    )}

    {/* Profile Modal — tap on avatar/nickname */}
    {viewingProfile && (
      <Modal transparent animationType="slide" visible={!!viewingProfile} onRequestClose={() => setViewingProfile(null)}>
        <TouchableOpacity style={styles.profileModalBackdrop} activeOpacity={1} onPress={() => setViewingProfile(null)}>
          <View style={styles.profileModalSheet}>
            <View style={styles.profileModalHandle} />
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
                      postId: post._id,
                    })
                  );
                }}
              >
                <MessageCircle size={16} color="#fff" />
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
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 12, elevation: 2, borderWidth: 1, borderColor: '#f1f5f9' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  userInfo: { flexDirection: 'row', alignItems: 'flex-start', flex: 1, gap: 10 },
  userText: { flex: 1 },
  nickname: { fontSize: 14, fontWeight: '800', color: '#0f172a', letterSpacing: 0.1 },
  meta: { fontSize: 10, color: '#94a3b8', fontWeight: '600', letterSpacing: 0.2 },
  metaDot: { fontSize: 10, color: '#cbd5e1', fontWeight: '600' },
  actionBtn: { padding: 6, backgroundColor: '#f8fafc', borderRadius: 14, marginLeft: 6 },
  reportedBtn: { backgroundColor: '#fee2e2' },
  ownActions: { flexDirection: 'row', gap: 4 },
  content: { fontSize: 15, color: '#334155', lineHeight: 23, marginBottom: 14, fontWeight: '400' },
  editedTag: { fontSize: 10, color: '#b0bec5', fontStyle: 'italic', marginBottom: 10, marginTop: -10, letterSpacing: 0.2 },
  editContainer: { marginBottom: 14 },
  editInput: {
    borderWidth: 1.5, borderColor: '#6366f1', borderRadius: 12,
    padding: 12, fontSize: 15, color: '#1e293b', lineHeight: 22,
    backgroundColor: '#f8f8ff', minHeight: 80,
  },
  editActions: { flexDirection: 'row', gap: 8, marginTop: 8, justifyContent: 'flex-end' },
  editCancelBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: '#f1f5f9' },
  editCancelText: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  editSaveBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, backgroundColor: '#6366f1' },
  editSaveText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 12,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statText: { fontSize: 12, color: '#64748b', fontWeight: '700' },
  commentsSection: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  reportText: { fontSize: 11, fontWeight: '700', color: '#9ca3af' },
  reportedText: { color: '#ef4444' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3, flexWrap: 'wrap' },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  distanceBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563eb',
  },
  locationNameText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748b',
  },
  msgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0f7ff',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  msgBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  communityBar: {
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  communityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
    alignSelf: 'flex-start',
  },
  communityPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2563eb',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    maxWidth: 240,
  },
  postImageWrap: {
    width: '100%',
    maxHeight: 320,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0f172a',
    marginBottom: 12,
  },
  postImage: {
    width: '100%',
    height: 220,
  },
  visitCommunityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  visitCommunityBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  profileModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  profileModalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 36, alignItems: 'center', gap: 10 },
  profileModalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', marginBottom: 16 },
  profileModalName: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginTop: 10 },
  profileModalSub: { fontSize: 13, color: '#94a3b8', fontWeight: '500', marginBottom: 6 },
  profileModalMsgBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0f172a', paddingHorizontal: 22, paddingVertical: 13, borderRadius: 24, marginTop: 10, width: '100%', justifyContent: 'center' },
  profileModalMsgBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  profileModalCloseBtn: { marginTop: 10, paddingVertical: 10 },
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
});
