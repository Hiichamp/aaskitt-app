import React, { useState } from 'react';
import {
  Modal, View, Text, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, StyleSheet,
  TouchableWithoutFeedback, ActivityIndicator, Alert,
  ScrollView
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Shield, Sparkles, User, ArrowRight, Edit3, Check, Heart } from 'lucide-react-native';
import { useAuth } from '../contexts/AuthContext';

// ─── Interest Categories ───────────────────────────────────────────────────────
const INTEREST_OPTIONS = [
  { id: 'politics', label: 'Politics', emoji: '🏛️' },
  { id: 'technology', label: 'Technology', emoji: '💻' },
  { id: 'education', label: 'Education', emoji: '📚' },
  { id: 'buy_sell', label: 'Buy / Sell', emoji: '🛒' },
  { id: 'sports', label: 'Sports', emoji: '⚽' },
  { id: 'entertainment', label: 'Entertainment', emoji: '🎬' },
  { id: 'health', label: 'Health & Fitness', emoji: '💪' },
  { id: 'food', label: 'Food & Dining', emoji: '🍕' },
  { id: 'travel', label: 'Travel', emoji: '✈️' },
  { id: 'finance', label: 'Finance & Stocks', emoji: '📈' },
  { id: 'jobs', label: 'Jobs & Career', emoji: '💼' },
  { id: 'college', label: 'College Life', emoji: '🎓' },
  { id: 'gaming', label: 'Gaming', emoji: '🎮' },
  { id: 'music', label: 'Music', emoji: '🎵' },
  { id: 'art', label: 'Art & Design', emoji: '🎨' },
  { id: 'news', label: 'Local News', emoji: '📰' },
  { id: 'memes', label: 'Memes & Fun', emoji: '😂' },
  { id: 'relationships', label: 'Relationships', emoji: '💕' },
  { id: 'startups', label: 'Startups', emoji: '🚀' },
  { id: 'housing', label: 'Housing & PG', emoji: '🏠' },
];

// Safe avatar component that won't crash if SVG fails to load
const SafeAvatar = ({ name, size = 72 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

// Official Google Material Design Logo SVG
const GoogleIcon = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 48 48">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

// ─── Interest Chip Component ─────────────────────────────────────────────────
const InterestChip = ({ 
  item, 
  selected, 
  onToggle 
}: { 
  item: typeof INTEREST_OPTIONS[0]; 
  selected: boolean; 
  onToggle: () => void 
}) => (
  <TouchableOpacity
    style={[styles.interestChip, selected && styles.interestChipSelected]}
    onPress={onToggle}
    activeOpacity={0.7}
  >
    <Text style={styles.interestEmoji}>{item.emoji}</Text>
    <Text style={[styles.interestLabel, selected && styles.interestLabelSelected]}>
      {item.label}
    </Text>
    {selected && (
      <View style={styles.interestCheck}>
        <Check size={10} color="#ffffff" strokeWidth={3} />
      </View>
    )}
  </TouchableOpacity>
);

export default function NameModal() {
  const {
    showNameModal,
    setShowNameModal,
    modalStep,
    setModalStep,
    loginWithGoogle,
    saveNickname,
    saveInterests,
    interests: savedInterests,
    logout,
    nickname,
    joinedAt,
    isGoogleLinked,
    authLoading,
    anonymousId
  } = useAuth();

  const [inputNickname, setInputNickname] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [savingNickname, setSavingNickname] = useState(false);
  const [savingInterests, setSavingInterests] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      const res = await loginWithGoogle();
      if (res && res.success) {
        if (res.nickname) {
          // loginWithGoogle handles transition
        } else {
          setModalStep('nickname');
        }
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  // Combined: save nickname + interests together
  const handleSetNicknameAndInterests = async () => {
    const trimmed = inputNickname.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a nickname');
      return;
    }
    if (trimmed.length < 2) {
      setErrorMsg('Nickname must be at least 2 characters');
      return;
    }
    if (trimmed.length > 25) {
      setErrorMsg('Nickname cannot exceed 25 characters');
      return;
    }
    if (selectedInterests.length < 2) {
      setErrorMsg('Please select at least 2 interests');
      return;
    }

    setErrorMsg(null);
    setSavingNickname(true);
    try {
      const result = await saveNickname(trimmed);
      if (result.success) {
        setInputNickname('');
        // Now save interests immediately after nickname is set
        const intResult = await saveInterests(selectedInterests);
        if (!intResult.success && intResult.error) {
          setErrorMsg(intResult.error);
        }
        // saveInterests already closes the modal
      } else if (result.error) {
        setErrorMsg(result.error);
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to save');
    } finally {
      setSavingNickname(false);
    }
  };

  // For existing users returning to interests step only
  const handleSaveInterestsOnly = async () => {
    if (selectedInterests.length < 2) {
      setErrorMsg('Please select at least 2 interests');
      return;
    }
    setErrorMsg(null);
    setSavingInterests(true);
    try {
      const result = await saveInterests(selectedInterests);
      if (!result.success && result.error) {
        setErrorMsg(result.error);
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to save interests');
    } finally {
      setSavingInterests(false);
    }
  };

  const toggleInterest = (id: string) => {
    setSelectedInterests(prev => {
      if (prev.includes(id)) {
        return prev.filter(i => i !== id);
      }
      return [...prev, id];
    });
    if (errorMsg) setErrorMsg(null);
  };

  const handleLogout = async () => {
    const doLogout = async () => {
      setShowNameModal(false);
      await logout();
    };

    if (Platform.OS === 'web') {
      const confirmed = typeof window !== 'undefined' && window.confirm('Are you sure you want to log out? This will reset to a new anonymous guest session.');
      if (confirmed) {
        await doLogout();
      }
      return;
    }

    Alert.alert(
      'Log Out',
      'Are you sure you want to log out? This will reset to a new anonymous guest session.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: doLogout }
      ]
    );
  };

  // Determine which UI state to display
  const hasCustomNickname = nickname && !nickname.startsWith('Guest_');
  // interests step = user already has nickname but needs to pick interests (returning user)
  const isInterestsOnlyStep = modalStep === 'interests' && hasCustomNickname;
  // nickname step = needs nickname (and interests together on same screen)
  const isNicknameStep = (modalStep === 'nickname' || modalStep === 'interests') && !hasCustomNickname;
  const isProfileStep = modalStep === 'profile';

  return (
    <Modal visible={showNameModal} transparent animationType="fade">
      <TouchableWithoutFeedback onPress={() => {
        // Don't allow dismissing during onboarding
        if (isNicknameStep || isInterestsOnlyStep) return;
        setShowNameModal(false);
      }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.overlay}
        >
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={[
              styles.modalContainer,
              (isNicknameStep || isInterestsOnlyStep) && styles.modalContainerTall
            ]}>

              {/* ──────────── COMBINED: NICKNAME + INTERESTS (same screen) ──────────── */}
              {isNicknameStep ? (
                <ScrollView
                  style={styles.scrollContent}
                  contentContainerStyle={styles.scrollContentInner}
                  showsVerticalScrollIndicator={false}
                  bounces={true}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.badgeWrap}>
                    <Sparkles size={16} color="#4338ca" />
                    <Text style={styles.badgeText}>Set Up Your Profile</Text>
                  </View>

                  <Text style={styles.title}>Choose Your Nickname</Text>
                  <Text style={styles.subtitle}>
                    Pick your anonymous handle. If taken, a unique number will be added automatically.
                  </Text>

                  {errorMsg && (
                    <View style={styles.errorBox}>
                      <Text style={styles.errorText}>{errorMsg}</Text>
                    </View>
                  )}

                  {/* Nickname Input */}
                  <View style={styles.inputContainer}>
                    <View style={styles.inputPrefix}>
                      <User size={18} color="#64748b" />
                    </View>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. Ashwin, Shadow, Cosmic"
                      placeholderTextColor="#94a3b8"
                      value={inputNickname}
                      onChangeText={(t) => {
                        setInputNickname(t);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      maxLength={25}
                      autoCapitalize="words"
                      autoCorrect={false}
                      returnKeyType="done"
                      autoFocus
                    />
                  </View>

                  {/* ── Interests Section (right below nickname) ── */}
                  <View style={styles.interestsSectionHeader}>
                    <Heart size={14} color="#ec4899" fill="#ec4899" />
                    <Text style={styles.interestsSectionTitle}>What interests you?</Text>
                  </View>
                  <Text style={styles.interestsSectionSub}>
                    Select topics to personalize your feed (min 2)
                  </Text>

                  {/* Selected count indicator */}
                  <View style={styles.selectedCountRow}>
                    <Text style={[
                      styles.selectedCountText,
                      selectedInterests.length >= 2 && { color: '#10b981' }
                    ]}>
                      {selectedInterests.length} selected
                    </Text>
                    <Text style={styles.selectedCountHint}>
                      {selectedInterests.length < 2 ? `(pick ${2 - selectedInterests.length} more)` : '✓'}
                    </Text>
                  </View>

                  {/* Interest chips grid */}
                  <View style={styles.interestsGrid}>
                    {INTEREST_OPTIONS.map(item => (
                      <InterestChip
                        key={item.id}
                        item={item}
                        selected={selectedInterests.includes(item.id)}
                        onToggle={() => toggleInterest(item.id)}
                      />
                    ))}
                  </View>

                  {/* Submit button */}
                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      (selectedInterests.length < 2 || !inputNickname.trim()) && styles.primaryButtonDisabled
                    ]}
                    onPress={handleSetNicknameAndInterests}
                    disabled={savingNickname || selectedInterests.length < 2 || !inputNickname.trim()}
                    activeOpacity={0.85}
                  >
                    {savingNickname ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <Text style={styles.primaryButtonText}>Let's Go!</Text>
                        <ArrowRight size={18} color="#ffffff" />
                      </>
                    )}
                  </TouchableOpacity>

                  <View style={styles.privacyRow}>
                    <Shield size={13} color="#64748b" />
                    <Text style={styles.privacyText}>100% anonymous · Real name never shown</Text>
                  </View>

                  <TouchableOpacity style={styles.closeGuestBtn} onPress={() => setShowNameModal(false)}>
                    <Text style={styles.closeGuestBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </ScrollView>

              ) : isInterestsOnlyStep ? (
                /* ──── INTERESTS ONLY (returning user who has nickname but no interests) ──── */
                <ScrollView
                  style={styles.scrollContent}
                  contentContainerStyle={styles.scrollContentInner}
                  showsVerticalScrollIndicator={false}
                  bounces={true}
                >
                  <View style={[styles.badgeWrap, { backgroundColor: '#fdf2f8' }]}>
                    <Heart size={14} color="#ec4899" fill="#ec4899" />
                    <Text style={[styles.badgeText, { color: '#ec4899' }]}>Personalize Your Feed</Text>
                  </View>

                  <Text style={styles.title}>What interests you?</Text>
                  <Text style={styles.subtitle}>
                    Select topics you'd like to see. We'll show you the most relevant posts & communities.
                  </Text>

                  {errorMsg && (
                    <View style={styles.errorBox}>
                      <Text style={styles.errorText}>{errorMsg}</Text>
                    </View>
                  )}

                  <View style={styles.selectedCountRow}>
                    <Text style={[
                      styles.selectedCountText,
                      selectedInterests.length >= 2 && { color: '#10b981' }
                    ]}>
                      {selectedInterests.length} selected
                    </Text>
                    <Text style={styles.selectedCountHint}>
                      {selectedInterests.length < 2 ? `(pick ${2 - selectedInterests.length} more)` : '✓'}
                    </Text>
                  </View>

                  <View style={styles.interestsGrid}>
                    {INTEREST_OPTIONS.map(item => (
                      <InterestChip
                        key={item.id}
                        item={item}
                        selected={selectedInterests.includes(item.id)}
                        onToggle={() => toggleInterest(item.id)}
                      />
                    ))}
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      selectedInterests.length < 2 && styles.primaryButtonDisabled
                    ]}
                    onPress={handleSaveInterestsOnly}
                    disabled={savingInterests || selectedInterests.length < 2}
                    activeOpacity={0.85}
                  >
                    {savingInterests ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <Text style={styles.primaryButtonText}>Save Interests</Text>
                        <ArrowRight size={18} color="#ffffff" />
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.skipBtn}
                    onPress={() => {
                      const defaults = ['technology', 'entertainment', 'news'];
                      setSelectedInterests(defaults);
                      saveInterests(defaults);
                    }}
                  >
                    <Text style={styles.skipBtnText}>Skip for now</Text>
                  </TouchableOpacity>
                </ScrollView>

              ) : isProfileStep ? (
                /* ──────────────── PROFILE VIEW ──────────────── */
                <>
                  <View style={styles.profileAvatar}>
                    <SafeAvatar name={nickname || 'User'} size={72} />
                  </View>
                  <Text style={styles.profileName}>{nickname}</Text>
                  <Text style={styles.profileJoin}>Joined {joinedAt || 'Recently'}</Text>

                  {/* Show selected interests */}
                  {savedInterests && savedInterests.length > 0 && (
                    <View style={styles.profileInterestsRow}>
                      {savedInterests.slice(0, 5).map(id => {
                        const found = INTEREST_OPTIONS.find(o => o.id === id);
                        return found ? (
                          <View key={id} style={styles.profileInterestTag}>
                            <Text style={styles.profileInterestEmoji}>{found.emoji}</Text>
                            <Text style={styles.profileInterestLabel}>{found.label}</Text>
                          </View>
                        ) : null;
                      })}
                      {savedInterests.length > 5 && (
                        <View style={styles.profileInterestTag}>
                          <Text style={styles.profileInterestLabel}>+{savedInterests.length - 5}</Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Change Nickname Button */}
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={() => {
                      setErrorMsg(null);
                      setInputNickname(nickname || '');
                      setModalStep('nickname');
                    }}
                    activeOpacity={0.85}
                  >
                    <Edit3 size={16} color="#0f172a" />
                    <Text style={styles.secondaryButtonText}>Change Nickname</Text>
                  </TouchableOpacity>

                  {/* Update Interests Button */}
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={() => {
                      setErrorMsg(null);
                      setSelectedInterests(savedInterests || []);
                      setModalStep('interests');
                    }}
                    activeOpacity={0.85}
                  >
                    <Heart size={16} color="#0f172a" />
                    <Text style={styles.secondaryButtonText}>Update Interests</Text>
                  </TouchableOpacity>

                  {/* Switch Google Account button */}
                  <TouchableOpacity
                    style={styles.googleButton}
                    onPress={handleGoogleSignIn}
                    disabled={googleLoading}
                    activeOpacity={0.85}
                  >
                    {googleLoading ? (
                      <ActivityIndicator size="small" color="#0f172a" />
                    ) : (
                      <>
                        <GoogleIcon size={18} />
                        <Text style={styles.googleButtonText}>Switch Google Account</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  {/* Log Out button */}
                  <TouchableOpacity style={styles.modalLogoutBtn} onPress={handleLogout} activeOpacity={0.8}>
                    <Text style={styles.modalLogoutText}>Log Out</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.closeBtn} onPress={() => setShowNameModal(false)}>
                    <Text style={styles.closeBtnText}>Close</Text>
                  </TouchableOpacity>
                </>
              ) : (
                /* ──────────────── GOOGLE SIGN IN ──────────────── */
                googleLoading || authLoading ? (
                  <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 28, gap: 14 }}>
                    <ActivityIndicator size="large" color="#4338ca" />
                    <Text style={{ fontSize: 17, fontWeight: '800', color: '#0f172a' }}>
                      Signing in with Google...
                    </Text>
                    <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 18 }}>
                      Setting up your secure anonymous profile. Please wait a moment...
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.badgeWrap}>
                      <Sparkles size={16} color="#4338ca" />
                      <Text style={styles.badgeText}>Sign-In Required</Text>
                    </View>

                    <Text style={styles.title}>Continue with Google</Text>
                    <Text style={styles.subtitle}>
                      Continue with Google to verify your account, become a seller, and connect with people.
                    </Text>

                    {errorMsg && (
                      <View style={styles.errorBox}>
                        <Text style={styles.errorText}>{errorMsg}</Text>
                      </View>
                    )}

                    {/* ── Official Google Material Button ── */}
                    <TouchableOpacity
                      style={styles.googleButton}
                      onPress={handleGoogleSignIn}
                      disabled={googleLoading || authLoading}
                      activeOpacity={0.85}
                    >
                      <GoogleIcon size={22} />
                      <Text style={styles.googleButtonText}>Continue with Google</Text>
                    </TouchableOpacity>

                    {/* Privacy note */}
                    <View style={styles.privacyRow}>
                      <Shield size={13} color="#64748b" />
                      <Text style={styles.privacyText}>100% secure · Your identity remains anonymous to others</Text>
                    </View>

                    <TouchableOpacity style={styles.closeGuestBtn} onPress={() => setShowNameModal(false)}>
                      <Text style={styles.closeGuestBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  </>
                )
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
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 28,
    padding: 24,
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8
  },
  modalContainerTall: {
    maxHeight: '88%',
    padding: 0,
    overflow: 'hidden',
  },

  // ─── Scrollable content ──────────────────────────────────────────────
  scrollContent: {
    width: '100%',
  },
  scrollContentInner: {
    padding: 24,
    alignItems: 'center',
  },

  // ─── Interests Section Header ────────────────────────────────────────
  interestsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    marginBottom: 4,
    alignSelf: 'flex-start',
  },
  interestsSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  interestsSectionSub: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 10,
    alignSelf: 'flex-start',
  },

  // ─── Interests Grid ──────────────────────────────────────────────────
  interestsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    width: '100%',
    marginBottom: 18,
  },
  interestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  interestChipSelected: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  interestEmoji: {
    fontSize: 14,
  },
  interestLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  interestLabelSelected: {
    color: '#ffffff',
  },
  interestCheck: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#10b981',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 1,
  },
  selectedCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  selectedCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
  },
  selectedCountHint: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  skipBtn: {
    paddingVertical: 8,
  },
  skipBtnText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '600',
  },

  // ─── Profile interests display ──────────────────────────────────────
  profileInterestsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  profileInterestTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  profileInterestEmoji: {
    fontSize: 12,
  },
  profileInterestLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },

  // ─── Common styles ──────────────────────────────────────────────────
  badgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 14
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338ca'
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
    textAlign: 'center',
    letterSpacing: -0.3
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18
  },
  errorBox: {
    width: '100%',
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
    alignItems: 'center'
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center'
  },
  inputContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    paddingHorizontal: 14,
    marginBottom: 16,
    height: 50
  },
  inputPrefix: {
    marginRight: 10
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
    height: '100%'
  },
  primaryButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 12
  },
  primaryButtonDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0,
  },
  primaryButtonText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: -0.1
  },
  secondaryButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 10
  },
  secondaryButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a'
  },
  googleButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.1
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12
  },
  privacyText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500'
  },
  closeGuestBtn: {
    paddingVertical: 6
  },
  closeGuestBtnText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '600'
  },
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
    marginBottom: 14,
    backgroundColor: '#f8fafc'
  },
  profileName: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 4,
    letterSpacing: -0.5
  },
  profileJoin: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 20
  },
  modalLogoutBtn: {
    width: '100%',
    paddingVertical: 12,
    backgroundColor: '#fef2f2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#fecaca',
    alignItems: 'center',
    marginBottom: 10
  },
  modalLogoutText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700'
  },
  closeBtn: {
    width: '100%',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 13,
    alignItems: 'center'
  },
  closeBtnText: {
    color: '#0f172a',
    fontSize: 14.5,
    fontWeight: '700'
  }
});
