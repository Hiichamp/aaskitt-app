import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, Alert, Image, ScrollView,
  TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Send, Trash2, ImagePlus, X, Check } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as Linking from 'expo-linking';
import ImageViewer from '../../components/ImageViewer';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { timeAgo } from '../../utils/time';

export default function ChatScreen() {
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const router = useRouter();
  const { anonymousId, socket } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [otherNickname, setOtherNickname] = useState('');
  const [otherAnonymousId, setOtherAnonymousId] = useState('');
  const [isOnline, setIsOnline] = useState(false);
  
  // Image viewer state
  const [viewingImages, setViewingImages] = useState<{uri: string}[]>([]);
  const [isImageViewVisible, setIsImageViewVisible] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);

  const flatListRef = useRef<FlatList>(null);
  const chatInputRef = useRef<TextInput>(null);
  const [chatInputHeight, setChatInputHeight] = useState(40);
  const insets = useSafeAreaInsets();

  // WhatsApp-style auto-resize for Web textarea
  useEffect(() => {
    if (Platform.OS === 'web' && chatInputRef.current) {
      try {
        const el = (chatInputRef.current as any)?._node || (chatInputRef.current as any);
        if (el && el.style) {
          el.style.height = 'auto';
          const scrollH = el.scrollHeight;
          const clamped = Math.max(40, Math.min(120, scrollH));
          el.style.height = `${clamped}px`;
          setChatInputHeight(clamped);
        }
      } catch {}
    }
  }, [text]);

  const fetchMessages = useCallback(async () => {
    if (!chatId || !anonymousId) return;
    try {
      const msgs = await api.getChatMessages(chatId, anonymousId);
      setMessages(Array.isArray(msgs) ? msgs : []);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 100);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [chatId, anonymousId]);

  // Load chat metadata + check online
  useEffect(() => {
    (async () => {
      if (!anonymousId) return;
      try {
        const chats = await api.getMyChats(anonymousId);
        const chat = chats.find((c: any) => c._id === chatId);
        if (chat) {
          const nick = chat.fromAnonymousId === anonymousId ? chat.toNickname : chat.fromNickname;
          const otherId = chat.fromAnonymousId === anonymousId ? chat.toAnonymousId : chat.fromAnonymousId;
          setOtherNickname(nick);
          setOtherAnonymousId(otherId);
          // Ask server if user is online
          if (socket) {
            socket.emit('check_online', { targetId: otherId }, (res: any) => {
              setIsOnline(res?.online ?? false);
            });
          }
        }
      } catch (_) {}
    })();
  }, [chatId, anonymousId, socket]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  // Join / leave chat room for instant live messages
  useEffect(() => {
    if (!socket || !chatId) return;
    socket.emit('join_chat', { chatId });
    return () => {
      socket.emit('leave_chat', { chatId });
    };
  }, [socket, chatId]);

  // Real-time: incoming messages + presence
  useEffect(() => {
    if (!socket) return;

    const handleMsg = (data: any) => {
      const targetId = data?.chatRequestId || data?.chatId;
      if (targetId === chatId && data?.message) {
        setMessages(prev => {
          const msgObj = data.message;
          const existsExact = prev.some(m => m._id === msgObj._id);
          if (existsExact) return prev;
          const tempIndex = prev.findIndex(m => m._id?.startsWith('temp_') && m.fromAnonymousId === msgObj.fromAnonymousId && m.text === msgObj.text);
          if (tempIndex !== -1) {
            const next = [...prev];
            next[tempIndex] = msgObj;
            return next;
          }
          return [...prev, msgObj];
        });
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
        // Mark as read immediately
        if (anonymousId) api.getChatMessages(chatId, anonymousId).catch(() => {});
      }
    };

    const handleOnline = ({ anonymousId: id }: any) => {
      if (id === otherAnonymousId) setIsOnline(true);
    };
    const handleOffline = ({ anonymousId: id }: any) => {
      if (id === otherAnonymousId) setIsOnline(false);
    };
    const handleDeleted = (data: any) => {
      if (data.chatId === chatId) {
        Alert.alert('Chat Deleted', 'The other person has deleted this chat.', [
          { text: 'OK', onPress: () => router.back() }
        ]);
      }
    };

    const handleMessageDeleted = (data: any) => {
      if (data.chatId === chatId) {
        setMessages(prev => prev.filter(m => m._id !== data.messageId));
      }
    };
    
    const handleMessageUpdated = (data: any) => {
      if (data.chatId === chatId && data.message) {
        setMessages(prev => prev.map(m => m._id === data.message._id ? data.message : m));
      }
    };

    socket.on('new_message', handleMsg);
    socket.on('user_online', handleOnline);
    socket.on('user_offline', handleOffline);
    socket.on('chat_deleted', handleDeleted);
    socket.on('message_deleted', handleMessageDeleted);
    socket.on('message_updated', handleMessageUpdated);
    return () => {
      socket.off('new_message', handleMsg);
      socket.off('user_online', handleOnline);
      socket.off('user_offline', handleOffline);
      socket.off('chat_deleted', handleDeleted);
      socket.off('message_deleted', handleMessageDeleted);
      socket.off('message_updated', handleMessageUpdated);
    };
  }, [socket, chatId, otherAnonymousId, anonymousId, router]);

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permission needed', 'We need access to your gallery to send images.');
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 4,
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled) {
      const b64Images = result.assets.map(a => `data:image/jpeg;base64,${a.base64}`);
      setSelectedImages(prev => [...prev, ...b64Images].slice(0, 4));
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if ((!text.trim() && selectedImages.length === 0) || sending || !anonymousId) return;
    const msgText = text.trim();
    const imgsToSend = [...selectedImages];
    setText('');
    setChatInputHeight(40);
    if (Platform.OS === 'web' && chatInputRef.current) {
      try {
        const el = (chatInputRef.current as any)?._node || (chatInputRef.current as any);
        if (el && el.style) el.style.height = '40px';
      } catch {}
    }
    setSelectedImages([]);
    setSending(true);

    // Optimistic update
    const tempId = `temp_${Date.now()}`;
    const tempMsg = { 
      _id: tempId, 
      fromAnonymousId: anonymousId, 
      text: msgText, 
      images: imgsToSend, 
      createdAt: new Date().toISOString() 
    };
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const saved = await api.sendMessage(chatId, { 
        fromAnonymousId: anonymousId, 
        text: msgText, 
        images: imgsToSend
      });
      setMessages(prev => prev.map(m => m._id === tempId ? saved : m));
    } catch {
      setMessages(prev => prev.filter(m => m._id !== tempId));
      setText(msgText);
      setSelectedImages(imgsToSend);
    } finally {
      setSending(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete Chat',
      'Are you sure you want to permanently delete this chat? It will be deleted for both of you.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
          if (!chatId || !anonymousId) return;
          try {
            await api.deleteChat(chatId, anonymousId);
            router.back();
          } catch (err) {
            console.error(err);
            Alert.alert('Error', 'Could not delete chat');
          }
        }}
      ]
    );
  };

  const renderMessage = ({ item, index }: { item: any; index: number }) => {
    const isMe = item.fromAnonymousId === anonymousId;
    const prevItem = messages[index - 1];
    const showTime = !prevItem ||
      (new Date(item.createdAt).getTime() - new Date(prevItem.createdAt).getTime()) > 5 * 60 * 1000;
    const isTemp = item._id?.startsWith('temp_');

    return (
      <>
        {showTime && (
          <Text style={styles.timeLabel}>{timeAgo(item.createdAt)}</Text>
        )}
        <View style={[styles.msgRow, isMe && styles.msgRowMe]}>
          {!isMe && (
            <View style={styles.msgAvatar}>
              <Text style={styles.msgAvatarText}>{(otherNickname || '?').charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <TouchableOpacity
            activeOpacity={0.9}
            onLongPress={() => {
              if (isMe) {
                Alert.alert('Delete Message', 'Do you want to delete this message for everyone?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                      await api.deleteMessage(chatId, item._id, anonymousId!);
                      setMessages(prev => prev.filter(m => m._id !== item._id));
                    } catch (err) {
                      Alert.alert('Error', 'Could not delete message');
                    }
                  }}
                ]);
              }
            }}
            style={[
              styles.bubble, 
              isMe ? styles.bubbleMe : styles.bubbleThem,
              item.images?.length > 0 && !item.text ? { paddingHorizontal: 4, paddingVertical: 4 } : {}
            ]}
          >
            {item.images?.length > 0 && (
              <View style={[styles.bubbleImages, item.images.length === 1 ? { width: 220 } : { width: 224 }]}>
                {item.images.map((img: string, i: number) => {
                  const isSingle = item.images.length === 1;
                  const isDouble = item.images.length === 2;
                  
                  let imgStyle = styles.bubbleImgGrid;
                  if (isSingle) imgStyle = styles.bubbleImgSingle;
                  else if (isDouble) imgStyle = styles.bubbleImgDouble;

                  return (
                    <TouchableOpacity 
                      key={i} 
                      activeOpacity={0.9} 
                      onPress={() => {
                        setViewingImages(item.images.map((uri: string) => ({ uri })));
                        setImageIndex(i);
                        setIsImageViewVisible(true);
                      }}
                      onLongPress={() => {
                        if (isMe) {
                          Alert.alert('Delete Image', 'Do you want to delete this specific image?', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: async () => {
                              try {
                                const res = await api.deleteMessage(chatId, item._id, anonymousId!, img);
                                if (res.isEntireMessageDeleted) {
                                  setMessages(prev => prev.filter(m => m._id !== item._id));
                                } else if (res.message) {
                                  setMessages(prev => prev.map(m => m._id === item._id ? res.message : m));
                                }
                              } catch (err) {
                                Alert.alert('Error', 'Could not delete image');
                              }
                            }}
                          ]);
                        }
                      }}
                    >
                      <Image source={{ uri: img }} style={imgStyle} resizeMode="cover" />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {!!item.text && (
              <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe, item.images?.length > 0 ? { marginTop: 6, paddingHorizontal: 10, paddingBottom: 6 } : {}]}>
                {item.text}
              </Text>
            )}
          </TouchableOpacity>
          {isMe && (
            <View style={{ marginBottom: 4 }}>
              {isTemp ? <ActivityIndicator size={12} color="#94a3b8" /> : <Check size={14} color="#94a3b8" />}
            </View>
          )}
        </View>
      </>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.webWrapper}>
        {/* Header */}
        <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <View style={styles.headerAvatarWrap}>
            <View style={styles.headerAvatar}>
              <Text style={styles.headerAvatarText}>{(otherNickname || '?').charAt(0).toUpperCase()}</Text>
            </View>
            {isOnline && <View style={styles.onlineDot} />}
          </View>
          <View>
            <Text style={styles.headerName}>{otherNickname || '...'}</Text>
            <Text style={[styles.headerStatus, isOnline && styles.headerStatusOnline]}>
              {isOnline ? '● Online' : '○ Offline'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.delBtn} onPress={confirmDelete}>
          <Trash2 size={18} color="#ef4444" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {loading ? (
          <View style={styles.center}><ActivityIndicator color="#0f172a" size="large" /></View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, i) => item._id || String(i)}
            renderItem={renderMessage}
            contentContainerStyle={styles.msgList}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={styles.banner}>
                <Text style={styles.bannerText}>⏱️ Messages in this chat disappear 24 hours after they are sent.</Text>
              </View>
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyEmoji}>👋</Text>
                <Text style={styles.emptyText}>Say something nice!</Text>
              </View>
            }
          />
        )}

        {/* Input bar */}
        <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {selectedImages.length > 0 && (
            <ScrollView horizontal style={styles.imagePreviewScroll} showsHorizontalScrollIndicator={false}>
              {selectedImages.map((img, idx) => (
                <View key={idx} style={styles.imagePreviewWrap}>
                  <Image source={{ uri: img }} style={styles.imagePreview} />
                  <TouchableOpacity style={styles.imagePreviewRemove} onPress={() => removeImage(idx)}>
                    <X size={12} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          <View style={styles.inputBar}>
            <TouchableOpacity style={styles.imgBtn} onPress={pickImages}>
              <ImagePlus size={22} color="#64748b" />
            </TouchableOpacity>
            <TextInput
              ref={chatInputRef}
              style={[
                styles.input,
                Platform.OS === 'web' ? {
                  minHeight: 40,
                  maxHeight: 120,
                  height: chatInputHeight,
                  overflowY: chatInputHeight >= 120 ? 'auto' : 'hidden',
                } : {
                  minHeight: 40,
                  maxHeight: 120,
                  height: Math.max(40, Math.min(120, chatInputHeight)),
                },
                Platform.OS === 'web' && ({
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
                  setChatInputHeight(40);
                }
              }}
              onContentSizeChange={(e) => {
                const h = e.nativeEvent?.contentSize?.height;
                if (h && typeof h === 'number' && h > 0) {
                  setChatInputHeight(Math.max(40, Math.min(120, Math.round(h))));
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
              multiline
              scrollEnabled={true}
              textAlignVertical={chatInputHeight > 46 ? 'top' : 'center'}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!text.trim() && selectedImages.length === 0 || sending) && styles.sendBtnDisabled]}
              onPress={handleSend}
              disabled={(!text.trim() && selectedImages.length === 0) || sending}
              activeOpacity={0.85}
            >
              {sending
                ? <ActivityIndicator size="small" color="#fff" />
                : <Send size={17} color="#fff" />
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
      </View>

      <ImageViewer
        images={viewingImages}
        imageIndex={imageIndex}
        visible={isImageViewVisible}
        onRequestClose={() => setIsImageViewVisible(false)}
        swipeToCloseEnabled={true}
        doubleTapToZoomEnabled={true}
      />
    </SafeAreaView>
  );
}

const CHAT_MAX_WIDTH = 760;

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
    maxWidth: CHAT_MAX_WIDTH,
    backgroundColor: '#f0f4f8',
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

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
    width: '100%',
  },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' },
  headerInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAvatarWrap: { position: 'relative' },
  headerAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' },
  headerAvatarText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  onlineDot: { position: 'absolute', bottom: 0, right: 0, width: 11, height: 11, borderRadius: 6, backgroundColor: '#22c55e', borderWidth: 2, borderColor: '#fff' },
  headerName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  headerStatus: { fontSize: 11, color: '#94a3b8', fontWeight: '600' },
  headerStatusOnline: { color: '#22c55e' },
  delBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fef2f2', justifyContent: 'center', alignItems: 'center' },

  msgList: { padding: 14, paddingBottom: 8 },
  timeLabel: { textAlign: 'center', fontSize: 11, color: '#94a3b8', fontWeight: '600', marginVertical: 10 },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 6, gap: 8 },
  msgRowMe: { justifyContent: 'flex-end' },

  msgAvatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center', marginBottom: 2 },
  msgAvatarText: { color: '#fff', fontSize: 11, fontWeight: '800' },

  bubble: { maxWidth: '75%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  bubbleMe: { backgroundColor: '#0f172a', borderBottomRightRadius: 5 },
  bubbleThem: { backgroundColor: '#fff', borderBottomLeftRadius: 5, borderWidth: 1, borderColor: '#e2e8f0' },
  bubbleText: { fontSize: 15, color: '#0f172a', lineHeight: 22 },
  bubbleTextMe: { color: '#fff' },
  
  bubbleImages: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  bubbleImgSingle: { width: 220, height: 260, borderRadius: 16, backgroundColor: '#cbd5e1' },
  bubbleImgDouble: { width: 110, height: 160, borderRadius: 12, backgroundColor: '#cbd5e1' },
  bubbleImgGrid: { width: 110, height: 110, borderRadius: 12, backgroundColor: '#cbd5e1' },

  bubbleDocs: { gap: 6, marginVertical: 4 },
  docBubble: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, borderWidth: 1 },
  docBubbleMe: { backgroundColor: '#1e293b', borderColor: '#334155' },
  docBubbleThem: { backgroundColor: '#f8fafc', borderColor: '#e2e8f0' },
  docBubbleText: { fontSize: 13, color: '#0f172a', fontWeight: '600', flex: 1 },
  docBubbleTextMe: { color: '#fff' },

  inputContainer: { backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  imagePreviewScroll: { paddingHorizontal: 14, paddingTop: 10, maxHeight: 90 },
  imagePreviewWrap: { position: 'relative', marginRight: 10 },
  imagePreview: { width: 70, height: 70, borderRadius: 8 },
  imagePreviewRemove: { position: 'absolute', top: -5, right: -5, backgroundColor: '#ef4444', width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  
  docPreviewWrap: { position: 'relative', marginRight: 10, padding: 10, backgroundColor: '#f1f5f9', borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 150 },
  docPreviewText: { fontSize: 12, color: '#0f172a', flex: 1 },

  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 6,
    paddingHorizontal: 10, paddingVertical: 10,
  },
  imgBtn: { padding: 8, paddingBottom: 10 },
  input: {
    flex: 1, backgroundColor: '#ffffff',
    borderRadius: 24, borderWidth: 1, borderColor: '#e2e8f0',
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 15.5, color: '#0f172a', fontWeight: '400',
    ...(Platform.OS === 'web' ? {
      outlineWidth: 0,
      outlineColor: 'transparent',
      outlineStyle: 'none' as any,
      resize: 'none' as any,
    } : {}),
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center',
    shadowColor: '#0f172a', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 3 },
  sendBtnDisabled: { backgroundColor: '#e2e8f0', shadowOpacity: 0, elevation: 0 },

  emptyBox: { alignItems: 'center', paddingTop: 100 },
  emptyEmoji: { fontSize: 44, marginBottom: 12 },
  emptyText: { fontSize: 16, color: '#94a3b8', fontWeight: '600' },
  
  banner: { backgroundColor: '#fef3c7', padding: 10, borderRadius: 12, marginBottom: 16, alignItems: 'center' },
  bannerText: { color: '#d97706', fontSize: 12, fontWeight: '700', textAlign: 'center' },
});
