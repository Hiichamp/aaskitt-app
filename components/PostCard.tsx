import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, LayoutAnimation } from 'react-native';
import { MessageCircle, Eye, Trash2, MoreVertical } from 'lucide-react-native';
import { SvgUri } from 'react-native-svg';
import { calculateDistance } from '../utils/distance';
import { timeAgo } from '../utils/time';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import CommentThread from './CommentThread';

type PostCardProps = {
  post: any;
  onDelete: (id: string) => void;
};

export default function PostCard({ post, onDelete }: PostCardProps) {
  const { anonymousId, location } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [localViews, setLocalViews] = useState(post.views);

  const isOwnPost = anonymousId === post.anonymousId;

  const handleExpand = async () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const willExpand = !expanded;
    setExpanded(willExpand);

    if (willExpand) {
      // Increment view
      setLocalViews(v => v + 1);
      api.incrementView(post._id).catch(() => {});
      
      // Fetch comments
      setLoadingComments(true);
      try {
        const data = await api.getComments(post._id);
        setComments(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Post', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
          api.deletePost(post._id, anonymousId!).then(() => onDelete(post._id));
        }
      }
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <View style={styles.avatarContainer}>
            <SvgUri width="32" height="32" uri={`https://api.dicebear.com/7.x/initials/svg?seed=${post.nickname}&backgroundColor=000000&textColor=ffffff`} />
          </View>
          <View>
            <Text style={styles.nickname}>{post.nickname || 'Anonymous'}</Text>
            <Text style={styles.meta}>
              {timeAgo(post.createdAt).toUpperCase()} · {calculateDistance(post.location.coordinates, location).toUpperCase()}
            </Text>
          </View>
        </View>
        {isOwnPost ? (
          <TouchableOpacity onPress={handleDelete} style={styles.actionBtn}>
            <Trash2 size={18} color="#ef4444" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.actionBtn}>
            <MoreVertical size={18} color="#9ca3af" />
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity activeOpacity={0.8} onPress={handleExpand}>
        <Text style={styles.content}>{post.content}</Text>
      </TouchableOpacity>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.stat} onPress={handleExpand}>
          <MessageCircle size={18} color="#6b7280" />
          <Text style={styles.statText}>{post.commentsCount}</Text>
        </TouchableOpacity>
        <View style={styles.stat}>
          <Eye size={18} color="#6b7280" />
          <Text style={styles.statText}>{localViews}</Text>
        </View>
      </View>

      {expanded && (
        <View style={styles.commentsSection}>
          <CommentThread postId={post._id} comments={comments} loading={loadingComments} onNewComment={(c) => setComments(prev => [...prev, c])} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  userInfo: { flexDirection: 'row', alignItems: 'center' },
  avatarContainer: { width: 32, height: 32, borderRadius: 16, overflow: 'hidden', marginRight: 10, backgroundColor: '#000' },
  nickname: { fontSize: 15, fontWeight: '700', color: '#111827' },
  meta: { fontSize: 10, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5, marginTop: 2 },
  actionBtn: { padding: 4 },
  content: { fontSize: 16, color: '#1f2937', lineHeight: 24, marginBottom: 16 },
  footer: { flexDirection: 'row', gap: 20, borderTopWidth: 1, borderTopColor: '#f3f4f6', paddingTop: 12 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statText: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  commentsSection: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f3f4f6' }
});
