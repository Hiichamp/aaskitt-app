import React, { useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, StyleSheet, TouchableWithoutFeedback,
  Keyboard, ActivityIndicator, Alert
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { ShieldCheck, Zap, RefreshCw, Pencil, Check, LogOut } from 'lucide-react-native';

// Safe avatar component
const SafeAvatar = ({ name, size = 72 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

// Safe native Google Sign-In helper
let GoogleSignin: any = null;
let statusCodes: any = null;
try {
  const gModule = require('@react-native-google-signin/google-signin');
  GoogleSignin = gModule.GoogleSignin;
  statusCodes = gModule.statusCodes;
  if (GoogleSignin) {
    GoogleSignin.configure({
      scopes: ['email', 'profile'],
      offlineAccess: false,
    });
  }
} catch (e) {
  // Graceful fallback when native binary is absent (Expo Go / Web)
}

export default function NameModal() {
  const {
    showNameModal, setShowNameModal,
    nickname, email, joinedAt,
    googleLogin, updateUserNickname, logout
  } = useAuth();

  const [loading, setLoading] = useState(false);
  const [isEditingNick, setIsEditingNick] = useState(false);
  const [customNick, setCustomNick] = useState(nickname || '');
  const [showWebInput, setShowWebInput] = useState(false);
  const [webEmail, setWebEmail] = useState('');

  React.useEffect(() => {
    if (showNameModal) {
      setCustomNick(nickname || '');
      setIsEditingNick(false);
      setShowWebInput(false);
      setWebEmail('');
    }
  }, [showNameModal, nickname]);

  // Main Google Sign-In Action
  const handleGoogleSignIn = async () => {
    // 1. Web Platform handler (prevents RNGoogleSignIn native crash on Web/Vercel)
    if (Platform.OS === 'web') {
      setShowWebInput(true);
      return;
    }

    // 2. Native Mobile Platform handler (Android / iOS)
    setLoading(true);
    try {
      if (GoogleSignin) {
        try {
          await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
          const response = await GoogleSignin.signIn();
          const userObj = response?.data?.user || response?.user || response;
          const userEmail = userObj?.email;

          if (userEmail) {
            const res = await googleLogin({
              email: userEmail,
              googleId: userObj.id || response?.data?.idToken || response?.idToken || userEmail,
              name: userObj.name || userObj.givenName,
              photoUrl: userObj.photo,
            });

            if (res.success) {
              setLoading(false);
              return;
            } else {
              Alert.alert('Sign-In Failed', res.error || 'Could not complete Google Sign-In.');
            }
          }
        } catch (nativeErr: any) {
          console.warn('Native Google Sign-In error:', nativeErr);
          // If user cancelled, dismiss silently
          if (statusCodes && nativeErr.code === statusCodes.SIGN_IN_CANCELLED) {
            setLoading(false);
            return;
          }
          if (statusCodes && nativeErr.code === statusCodes.IN_PROGRESS) {
            return;
          }
          Alert.alert('Google Sign-In', nativeErr?.message || 'Google Sign-In error on this device.');
        }
      } else {
        Alert.alert('Google Sign-In', 'Google Sign-In requires native Play Services on mobile.');
      }
    } catch (err: any) {
      console.error('Sign-in error:', err);
      Alert.alert('Error', err?.message || 'Authentication error.');
    } finally {
      setLoading(false);
    }
  };

  // Submit email on Web
  const handleWebEmailSubmit = async () => {
    if (!webEmail.trim()) return;
    const cleanMail = webEmail.trim().toLowerCase();
    if (!cleanMail.includes('@') || !cleanMail.includes('.')) {
      Alert.alert('Invalid Email', 'Please enter a valid Google email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await googleLogin({
        email: cleanMail,
        name: cleanMail.split('@')[0],
      });

      if (!res.success) {
        Alert.alert('Error', res.error || 'Authentication failed.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  // Save updated nickname
  const handleSaveNickname = async () => {
    if (!customNick.trim() || customNick.trim() === nickname) {
      setIsEditingNick(false);
      return;
    }
    setLoading(true);
    const res = await updateUserNickname(customNick.trim());
    setLoading(false);
    if (res.success) {
      setIsEditingNick(false);
    } else {
      Alert.alert('Error', res.error || 'Failed to update nickname');
    }
  };

  return (
    <Modal visible={showNameModal} transparent animationType="fade">
      <TouchableWithoutFeedback onPress={() => { setShowNameModal(false); Keyboard.dismiss(); }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.overlay}
        >
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={styles.modalContainer}>
              {nickname ? (
                /* ─── Logged In Profile View ─── */
                <View style={{ width: '100%', alignItems: 'center' }}>
                  <View style={styles.profileAvatar}>
                    <SafeAvatar name={nickname} size={72} />
                  </View>

                  {isEditingNick ? (
                    <View style={styles.editNickWrap}>
                      <TextInput
                        style={styles.editNickInput}
                        value={customNick}
                        onChangeText={setCustomNick}
                        maxLength={20}
                        placeholder="Enter nickname"
                        placeholderTextColor="#94a3b8"
                        autoFocus
                      />
                      <TouchableOpacity style={styles.saveNickBtn} onPress={handleSaveNickname} disabled={loading}>
                        {loading ? <ActivityIndicator size="small" color="#fff" /> : <Check size={18} color="#fff" />}
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.nickRow}>
                      <Text style={styles.profileName}>{nickname}</Text>
                      <TouchableOpacity onPress={() => setIsEditingNick(true)} style={styles.pencilBtn} hitSlop={8}>
                        <Pencil size={15} color="#64748b" />
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Linked Google Email Badge */}
                  {email ? (
                    <View style={styles.emailBadge}>
                      <ShieldCheck size={14} color="#16a34a" />
                      <Text style={styles.emailBadgeText}>{email}</Text>
                    </View>
                  ) : (
                    <Text style={styles.anonBadgeText}>🎭 Anonymous Member</Text>
                  )}

                  <Text style={styles.profileJoin}>Member since {joinedAt || 'Recently'}</Text>

                  {/* Close & Logout Buttons */}
                  <TouchableOpacity style={styles.primaryBtn} onPress={() => setShowNameModal(false)}>
                    <Text style={styles.primaryBtnText}>Done</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.logoutBtn}
                    onPress={() => {
                      logout();
                      setShowNameModal(false);
                    }}
                  >
                    <LogOut size={15} color="#ef4444" />
                    <Text style={styles.logoutText}>Log Out</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                /* ─── Guest / Continue with Google View ─── */
                <View style={{ width: '100%', alignItems: 'center' }}>
                  {/* Top Badge Icon */}
                  <View style={styles.topIconCircle}>
                    <Text style={{ fontSize: 32 }}>✨</Text>
                  </View>

                  <Text style={styles.title}>Join the Conversation</Text>
                  <Text style={styles.subtitle}>
                    Browse and read posts anytime. Sign in with Google to post, comment, and chat anonymously.
                  </Text>

                  {/* Feature Highlights Cards */}
                  <View style={styles.featuresList}>
                    <View style={styles.featureItem}>
                      <View style={[styles.featureIconWrap, { backgroundColor: '#f0fdf4' }]}>
                        <Zap size={16} color="#16a34a" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.featureTitle}>1-Tap Sign In with Google</Text>
                        <Text style={styles.featureDesc}>Instant, password-free login with your Google account.</Text>
                      </View>
                    </View>

                    <View style={styles.featureItem}>
                      <View style={[styles.featureIconWrap, { backgroundColor: '#eff6ff' }]}>
                        <ShieldCheck size={16} color="#2563eb" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.featureTitle}>100% Anonymous Nickname</Text>
                        <Text style={styles.featureDesc}>A random username is assigned so your real identity stays private.</Text>
                      </View>
                    </View>

                    <View style={styles.featureItem}>
                      <View style={[styles.featureIconWrap, { backgroundColor: '#faf5ff' }]}>
                        <RefreshCw size={16} color="#7c3aed" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.featureTitle}>Never Lose Your Chats</Text>
                        <Text style={styles.featureDesc}>Restore your joined groups & chats even if you clear app data.</Text>
                      </View>
                    </View>
                  </View>

                  {/* Direct 1-Tap Google Sign-In Button (or Web Sign-in) */}
                  {showWebInput ? (
                    <View style={styles.webInputBox}>
                      <Text style={styles.webInputLabel}>Enter your Google / Email to continue on Web:</Text>
                      <View style={styles.webInputRow}>
                        <TextInput
                          style={styles.webInput}
                          placeholder="your.email@gmail.com"
                          placeholderTextColor="#94a3b8"
                          value={webEmail}
                          onChangeText={setWebEmail}
                          autoCapitalize="none"
                          keyboardType="email-address"
                          autoFocus
                        />
                        <TouchableOpacity
                          style={[styles.webSubmitBtn, (!webEmail.trim() || loading) && { opacity: 0.5 }]}
                          onPress={handleWebEmailSubmit}
                          disabled={!webEmail.trim() || loading}
                        >
                          {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.webSubmitText}>Sign In</Text>}
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.googleBtn}
                      onPress={handleGoogleSignIn}
                      disabled={loading}
                      activeOpacity={0.88}
                    >
                      {loading ? (
                        <ActivityIndicator size="small" color="#0f172a" />
                      ) : (
                        <View style={styles.googleBtnContent}>
                          {/* Google 'G' Symbol */}
                          <View style={styles.googleSymbolBox}>
                            <Text style={{ fontSize: 18, fontWeight: '900', color: '#4285F4' }}>G</Text>
                          </View>
                          <Text style={styles.googleBtnText}>Continue with Google</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  )}

                  {/* Skip / Continue as Guest */}
                  <TouchableOpacity
                    style={styles.skipBtn}
                    onPress={() => setShowNameModal(false)}
                    hitSlop={10}
                  >
                    <Text style={styles.skipBtnText}>Continue reading as Guest</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 28,
    padding: 24,
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  topIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },

  // Feature Highlights List
  featuresList: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 14,
    gap: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  featureDesc: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 15,
  },

  // Google Sign-In Button
  googleBtn: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
  },
  googleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  googleSymbolBox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  googleBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },

  // Web Input Styling
  webInputBox: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 14,
  },
  webInputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  webInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  webInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#0f172a',
  },
  webSubmitBtn: {
    backgroundColor: '#000000',
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  webSubmitText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },

  skipBtn: {
    paddingVertical: 6,
  },
  skipBtnText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '600',
  },

  // Profile Logged-in Styling
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
    marginBottom: 12,
    backgroundColor: '#0f172a',
  },
  nickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  profileName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
  },
  pencilBtn: {
    padding: 4,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
  },
  editNickWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    marginBottom: 10,
  },
  editNickInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#6366f1',
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  saveNickBtn: {
    backgroundColor: '#6366f1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 6,
  },
  emailBadgeText: {
    fontSize: 12,
    color: '#16a34a',
    fontWeight: '700',
  },
  anonBadgeText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 6,
  },
  profileJoin: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
    marginBottom: 20,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: '#000000',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  logoutText: {
    color: '#ef4444',
    fontSize: 13,
    fontWeight: '700',
  },
});
