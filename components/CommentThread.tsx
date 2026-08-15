import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { timeAgo } from '../utils/time';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

// Safe avatar component that won't crash if SVG fails to load
const SafeAvatar = ({ name, size = 18 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.45, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

export default function CommentThread({ postId, comments, loading, onNewComment, onMessageUser }: { postId: string, comments: any[], loading: boolean, onNewComment: (c: any) => void, onMessageUser: (u: any) => void }) {
  const { requireName, anonymousId, nickname } = useAuth();
  const [text, setText] = useState('');
  const [replyingTo, setReplyingTo] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  const map: Record<string, any> = {};
  const roots: any[] = [];
  
  (comments || []).forEach((c: any) => { map[c._id] = { ...c, replies: [] }; });
  (comments || []).forEach((c: any) => {
    if (c.parentComment && map[c.parentComment]) {
      map[c.parentComment].replies.push(map[c._id]);
    } else {
      roots.push(map[c._id]);
    }
  });

  const handlePostComment = () => {
    if (!text.trim()) return;
    requireName(async () => {
      if (!anonymousId || !nickname) return;
      setSubmitting(true);
      try {
        const res = await api.addComment(postId, {
          anonymousId,
          nickname,
          text: text.trim(),
          parentCommentId: replyingTo ? replyingTo._id : null
        });
        onNewComment(res);
        setText('');
        setReplyingTo(null);
      } catch (err) {
        console.error(err);
      } finally {
        setSubmitting(false);
      }
    });
  };

  const renderComment = (comment: any, isReply = false) => {
    return (
      <View key={comment._id} style={[styles.commentNode, isReply && styles.replyNode]}>
        <View style={styles.commentHeader}>
          <View style={styles.commentUser}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => onMessageUser && onMessageUser({ anonymousId: comment.anonymousId, nickname: comment.nickname || 'Anonymous' })}
            >
              <View style={styles.commentAvatar}>
                <SafeAvatar name={comment.nickname || 'A'} size={18} />
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => onMessageUser && onMessageUser({ anonymousId: comment.anonymousId, nickname: comment.nickname || 'Anonymous' })}
            >
              <Text style={styles.commentName}>{comment.nickname?.toUpperCase()}</Text>
            </TouchableOpacity>
            <Text style={styles.commentTime}>· {timeAgo(comment.createdAt).toUpperCase()}</Text>
          </View>
        </View>
        <Text style={styles.commentText}>{comment.text}</Text>
        
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.replyBtn} onPress={() => setReplyingTo(comment)}>
            <Text style={styles.replyBtnText}>Reply</Text>
          </TouchableOpacity>
          {comment.anonymousId !== anonymousId && onMessageUser && (
            <TouchableOpacity 
              style={[styles.replyBtn, { marginLeft: 16, flexDirection: 'row', alignItems: 'center', gap: 4 }]} 
              onPress={() => onMessageUser({ anonymousId: comment.anonymousId, nickname: comment.nickname || 'Anonymous' })}
            >
              <MessageCircle size={12} color="#64748b" />
              <Text style={styles.replyBtnText}>Message</Text>
            </TouchableOpacity>
          )}
        </View>

        {comment.replies.length > 0 && (
          <View style={styles.repliesContainer}>
            {comment.replies.map((r: any) => renderComment(r, true))}
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return <ActivityIndicator color="#000" style={{ marginVertical: 20 }} />;
  }

  return (
    <View>
      <Text style={styles.sectionTitle}>CONVERSATION · {comments.length} Responses</Text>
      
      <View style={styles.threadContainer}>
        {roots.map(c => renderComment(c))}
      </View>

      <View style={styles.inputContainer}>
        {replyingTo && (
          <View style={styles.replyingBanner}>
            <Text style={styles.replyingText}>Replying to @{replyingTo.nickname}</Text>
            <TouchableOpacity onPress={() => setReplyingTo(null)}>
              <Text style={styles.cancelReply}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.inputRow}>
          <TextInput
            // @ts-ignore
            style={[styles.input, { outlineStyle: 'none' }]}
            placeholder="Add a comment..."
            placeholderTextColor="#94a3b8"
            value={text}
            onChangeText={setText}
            onFocus={() => { if(!nickname) requireName(() => {}) }}
          />
          <TouchableOpacity 
            style={[styles.sendBtn, (!text.trim() || submitting) && styles.sendBtnDisabled]} 
            onPress={handlePostComment}
            disabled={!text.trim() || submitting}
          >
            <Text style={styles.sendText}>Send ➤</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#64748b', letterSpacing: 1.2, marginBottom: 16 },
  threadContainer: { marginBottom: 16 },
  commentNode: { marginBottom: 18, borderLeftWidth: 2, borderLeftColor: '#e2e8f0', paddingLeft: 12 },
  replyNode: { borderLeftColor: '#cbd5e1', marginLeft: 8, marginTop: 12, marginBottom: 0 },
  commentHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  commentUser: { flexDirection: 'row', alignItems: 'center' },
  commentAvatar: { width: 18, height: 18, borderRadius: 9, marginRight: 8, overflow: 'hidden' },
  commentName: { fontSize: 12, fontWeight: '800', color: '#1e293b', letterSpacing: 0.5 },
  commentTime: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginLeft: 6 },
  commentText: { fontSize: 15, color: '#334155', lineHeight: 22 },
  replyBtn: { marginTop: 6 },
  replyBtnText: { fontSize: 12, color: '#64748b', fontWeight: '700' },
  actionRow: { flexDirection: 'row', alignItems: 'center' },
  repliesContainer: { marginTop: 12 },
  inputContainer: { backgroundColor: '#fff', borderRadius: 24, padding: 6, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  replyingBanner: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  replyingText: { fontSize: 12, color: '#64748b', fontWeight: '700' },
  cancelReply: { fontSize: 12, color: '#ef4444', fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, height: 44, paddingHorizontal: 16, fontSize: 15, color: '#0f172a', fontWeight: '500' },
  sendBtn: { backgroundColor: '#0f172a', paddingHorizontal: 20, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { backgroundColor: '#cbd5e1' },
  sendText: { color: '#fff', fontSize: 13, fontWeight: '800' }
});
