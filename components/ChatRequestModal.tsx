import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Modal, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { MessageCircle, X, Send } from 'lucide-react-native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

type Props = {
  visible: boolean;
  onClose: () => void;
  toPost?: { _id: string; nickname: string; anonymousId: string };
  targetAnonymousId?: string;
  targetNickname?: string;
  postId?: string;
};

export default function ChatRequestModal({
  visible,
  onClose,
  toPost,
  targetAnonymousId,
  targetNickname,
  postId,
}: Props) {
  const { anonymousId, nickname, requireName } = useAuth();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const targetNick = toPost?.nickname || targetNickname || 'User';
  const targetAnonId = toPost?.anonymousId || targetAnonymousId || '';
  const targetPostId = toPost?._id || postId || 'community';

  const handleClose = () => {
    setMessage('');
    setSent(false);
    setError('');
    onClose();
  };

  const handleSend = async () => {
    if (!message.trim() || sending) return;
    requireName(async () => {
      setSending(true);
      setError('');
      try {
        const res = await api.sendChatRequest({
          fromAnonymousId: anonymousId!,
          fromNickname: nickname!,
          toAnonymousId: targetAnonId,
          toNickname: targetNick,
          postId: targetPostId,
          firstMessage: message.trim(),
        });

        if (res.error) {
          if (res.status === 'accepted') {
            setError('You are already chatting with this person!');
        } else {
          setError(res.error);
        }
      } else {
        setSent(true);
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={handleClose} />

        <View style={styles.sheet}>
          {/* Handle bar */}
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Send Message Request</Text>
              <Text style={styles.subtitle}>
                To <Text style={styles.toName}>{targetNick}</Text>
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <X size={18} color="#64748b" />
            </TouchableOpacity>
          </View>

          {sent ? (
            /* ── Success state ── */
            <View style={styles.successBox}>
              <Text style={styles.successEmoji}>🎉</Text>
              <Text style={styles.successTitle}>Request Sent!</Text>
              <Text style={styles.successSub}>
                {targetNick} will see your message and decide to accept or decline.
              </Text>
              <TouchableOpacity style={styles.doneBtn} onPress={handleClose}>
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* ── Compose state ── */
            <>
              <View style={styles.infoBox}>
                <MessageCircle size={14} color="#475569" />
                <Text style={styles.infoText}>
                  Your first message becomes the chat request. They'll accept or decline it.
                </Text>
              </View>

              <TextInput
                style={styles.input}
                placeholder={`Hi ${targetNick}! I saw your message...`}
                placeholderTextColor="#94a3b8"
                multiline
                value={message}
                onChangeText={(t) => { setMessage(t); setError(''); }}
                maxLength={500}
                autoFocus
              />
              <Text style={styles.charCount}>{message.length}/500</Text>

              {error ? <Text style={styles.errorText}>⚠ {error}</Text> : null}

              <TouchableOpacity
                style={[styles.sendBtn, (!message.trim() || sending) && styles.sendBtnDisabled]}
                onPress={handleSend}
                disabled={!message.trim() || sending}
              >
                {sending
                  ? <ActivityIndicator color="#fff" size="small" />
                  : (
                    <View style={styles.sendBtnInner}>
                      <Text style={styles.sendBtnText}>Send Request</Text>
                      <Send size={16} color="#fff" />
                    </View>
                  )
                }
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.5)' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 36,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 20,
  },
  handleBar: { width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 2 },
  toName: { fontWeight: '800', color: '#0f172a' },
  closeBtn: { padding: 6, backgroundColor: '#f1f5f9', borderRadius: 16 },
  infoBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: '#f8fafc', padding: 12, borderRadius: 12,
    borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 14,
  },
  infoText: { fontSize: 12, color: '#475569', flex: 1, lineHeight: 18 },
  input: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    padding: 14,
    fontSize: 15,
    color: '#0f172a',
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 6,
  },
  charCount: { fontSize: 11, color: '#cbd5e1', textAlign: 'right', marginBottom: 14 },
  errorText: { fontSize: 13, color: '#ef4444', fontWeight: '600', marginBottom: 10 },
  sendBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: '#e2e8f0' },
  sendBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sendBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  successBox: { alignItems: 'center', paddingVertical: 20 },
  successEmoji: { fontSize: 48, marginBottom: 12 },
  successTitle: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginBottom: 8 },
  successSub: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  doneBtn: { backgroundColor: '#0f172a', paddingVertical: 12, paddingHorizontal: 32, borderRadius: 16 },
  doneBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
