import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { timeAgo } from '../utils/time';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

export default function CommentThread({ postId, comments, loading, onNewComment }) {
  const { requireName, anonymousId, nickname } = useAuth();
  const [text, setText] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const map = {};
  const roots = [];
  
  comments.forEach(c => { map[c._id] = { ...c, replies: [] }; });
  comments.forEach(c => {
    if (c.parentComment && map[c.parentComment]) {
      map[c.parentComment].replies.push(map[c._id]);
    } else {
      roots.push(map[c._id]);
    }
  });

  const handlePostComment = () => {
    if (!text.trim()) return;
    requireName(async () => {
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

  const renderComment = (comment, isReply = false) => {
    return (
      <View key={comment._id} style={[styles.commentNode, isReply && styles.replyNode]}>
        <View style={styles.commentHeader}>
          <View style={styles.commentUser}>
            <View style={styles.commentAvatar}>
              <Text style={styles.avatarText}>{comment.nickname?.substring(0,1).toUpperCase()}</Text>
            </View>
            <Text style={styles.commentName}>{comment.nickname?.toUpperCase()}</Text>
            <Text style={styles.commentTime}>· {timeAgo(comment.createdAt).toUpperCase()}</Text>
          </View>
        </View>
        <Text style={styles.commentText}>{comment.text}</Text>
        
        <TouchableOpacity style={styles.replyBtn} onPress={() => setReplyingTo(comment)}>
          <Text style={styles.replyBtnText}>Reply</Text>
        </TouchableOpacity>

        {comment.replies.length > 0 && (
          <View style={styles.repliesContainer}>
            {comment.replies.map(r => renderComment(r, true))}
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
            style={styles.input}
            placeholder="Add a comment..."
            placeholderTextColor="#9ca3af"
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
  sectionTitle: { fontSize: 11, fontWeight: '700', color: '#6b7280', letterSpacing: 1, marginBottom: 16 },
  threadContainer: { marginBottom: 16 },
  commentNode: { marginBottom: 16, borderLeftWidth: 2, borderLeftColor: '#000', paddingLeft: 12 },
  replyNode: { borderLeftColor: '#e5e7eb', marginLeft: 8, marginTop: 12, marginBottom: 0 },
  commentHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  commentUser: { flexDirection: 'row', alignItems: 'center' },
  commentAvatar: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  avatarText: { color: '#fff', fontSize: 8, fontWeight: 'bold' },
  commentName: { fontSize: 11, fontWeight: '800', color: '#111827', letterSpacing: 0.5 },
  commentTime: { fontSize: 10, color: '#9ca3af', fontWeight: '600', marginLeft: 4 },
  commentText: { fontSize: 14, color: '#374151', lineHeight: 20 },
  replyBtn: { marginTop: 4 },
  replyBtnText: { fontSize: 11, color: '#6b7280', fontWeight: '600' },
  repliesContainer: { marginTop: 8 },
  inputContainer: { backgroundColor: '#f9fafb', borderRadius: 12, padding: 8, borderWidth: 1, borderColor: '#f3f4f6' },
  replyingBanner: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 8, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  replyingText: { fontSize: 12, color: '#4b5563', fontWeight: '600' },
  cancelReply: { fontSize: 12, color: '#ef4444', fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, height: 40, paddingHorizontal: 12, fontSize: 14, color: '#111827' },
  sendBtn: { backgroundColor: '#000', paddingHorizontal: 16, height: 36, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { backgroundColor: '#e5e7eb' },
  sendText: { color: '#fff', fontSize: 12, fontWeight: '700' }
});
