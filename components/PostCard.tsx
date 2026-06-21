import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, LayoutAnimation, Platform, UIManager } from 'react-native';

// Enable LayoutAnimation on Android (required to prevent crash)
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { MessageCircle, Eye, Trash2, Flag } from 'lucide-react-native';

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

type PostCardProps = {
  post: any;
  onDelete: (id: string) => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
};

export default function PostCard({ post, onDelete, expanded: propExpanded, onToggleExpand }: PostCardProps) {
  const { anonymousId, location, socket } = useAuth();
  const [localExpanded, setLocalExpanded] = useState(false);
  const isExpanded = propExpanded !== undefined ? propExpanded : localExpanded;

  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [isReported, setIsReported] = useState(false);
  const [localCommentsCount, setLocalCommentsCount] = useState(post.commentsCount);
  const isOwnPost = anonymousId === post.anonymousId;

  // Sync local count with post prop updates (like pull-to-refresh)
  React.useEffect(() => {
    setLocalCommentsCount(post.commentsCount);
  }, [post.commentsCount]);

  // Real-time live comments via Socket.io
  React.useEffect(() => {
    if (!socket) return;

    const handleNewComment = (data: { postId: string, comment: any }) => {
      if (data.postId === post._id) {
        // If it's our own comment, the HTTP request handles it, so skip to avoid duplicates/race conditions
        if (data.comment.anonymousId === anonymousId) return;

        // Increment count live!
        setLocalCommentsCount(prev => prev + 1);

        // If the comment thread is expanded, append the new comment
        if (isExpanded) {
          setComments(prev => {
            if (prev.some(c => c._id === data.comment._id)) return prev;
            return [...prev, data.comment];
          });
        }
      }
    };

    socket.on('commentAdded', handleNewComment);

    return () => {
      socket.off('commentAdded', handleNewComment);
    };
  }, [socket, isExpanded, post._id, anonymousId]);

  // Fetch comments Reactively when isExpanded becomes true
  React.useEffect(() => {
    if (isExpanded && comments.length === 0 && !loadingComments) {
      setLoadingComments(true);
      api.getComments(post._id).then(data => {
        setComments(data);
        setLocalCommentsCount(data.length);
        setLoadingComments(false);
      }).catch(err => {
        console.error(err);
        setLoadingComments(false);
      });
    }
  }, [isExpanded, post._id]);

  const handleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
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

  const handleReport = () => {
    if (isReported) return;
    if (Platform.OS === 'web') {
      const confirmReport = window.confirm('Do you want to report this post for inappropriate content?');
      if (confirmReport) {
        api.reportPost(post._id).then(() => {
          setIsReported(true);
          Alert.alert('Reported', 'Thank you for keeping the community safe.');
        }).catch(() => {});
      }
    } else {
      Alert.alert('Report Post', 'Do you want to report this post for inappropriate content?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: () => {
            api.reportPost(post._id).then(() => {
              setIsReported(true);
              Alert.alert('Reported', 'Thank you for keeping the community safe.');
            }).catch(() => {});
          }
        }
      ]);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <View style={styles.avatarContainer}>
            <SafeAvatar name={post.nickname || 'A'} size={36} />
          </View>
          <View>
            <Text style={styles.nickname}>{post.nickname || 'Anonymous'}</Text>
            <Text style={styles.meta}>
              {timeAgo(post.createdAt).toUpperCase()} · {calculateDistance(post.location.coordinates, location)}
            </Text>
          </View>
        </View>
        {isOwnPost ? (
          <TouchableOpacity onPress={handleDelete} style={styles.actionBtn}>
            <Trash2 size={18} color="#ef4444" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity 
            onPress={handleReport} 
            style={[styles.actionBtn, styles.reportBtn, isReported && styles.reportedBtn]}
            disabled={isReported}
          >
            <Flag size={14} color={isReported ? "#ef4444" : "#9ca3af"} fill={isReported ? "#ef4444" : "none"} />
            <Text style={[styles.reportText, isReported && styles.reportedText]}>
              {isReported ? 'Reported' : 'Report'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity activeOpacity={0.8} onPress={handleExpand}>
        <Text style={styles.content}>{post.content}</Text>
      </TouchableOpacity>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.stat} onPress={handleExpand}>
          <MessageCircle size={18} color="#6b7280" />
          <Text style={styles.statText}>{localCommentsCount}</Text>
        </TouchableOpacity>
        <View style={styles.stat}>
          <Eye size={18} color="#6b7280" />
          <Text style={styles.statText}>{post.views || 0}</Text>
        </View>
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
                setLocalCommentsCount(cnt => cnt + 1);
                return [...prev, c];
              });
            }} 
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 20, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.04, shadowRadius: 16, elevation: 3, borderWidth: 1, borderColor: '#f8fafc' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  userInfo: { flexDirection: 'row', alignItems: 'center' },
  avatarContainer: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', marginRight: 12, backgroundColor: '#transparent' },
  nickname: { fontSize: 16, fontWeight: '800', color: '#0f172a', letterSpacing: 0.2 },
  meta: { fontSize: 11, color: '#64748b', fontWeight: '600', letterSpacing: 0.5, marginTop: 2 },
  actionBtn: { padding: 8, backgroundColor: '#f8fafc', borderRadius: 20 },
  content: { fontSize: 17, color: '#334155', lineHeight: 26, marginBottom: 20, fontWeight: '400' },
  footer: { flexDirection: 'row', gap: 24, borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 16 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f8fafc', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  statText: { fontSize: 13, color: '#475569', fontWeight: '700' },
  commentsSection: { marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  reportBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  reportedBtn: { backgroundColor: '#fee2e2' },
  reportText: { fontSize: 12, fontWeight: '700', color: '#9ca3af' },
  reportedText: { color: '#ef4444' }
});
