import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
  RefreshControl,
  TextInput,
  Dimensions,
  Platform,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Search,
  Bell,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  MessageCircle,
  Shirt,
  Wine,
  Smartphone,
  ShoppingCart,
  Home as HomeIcon,
  Sparkles,
  GraduationCap,
  Briefcase,
  X,
  Store,
  Sparkle,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import BottomNavBar from '../../components/BottomNavBar';
import SEOHead from '../../components/SEOHead';

type Product = {
  _id: string;
  name: string;
  price: number;
  images: string[];
  category: string;
  sellerPhone?: string;
  sellerName?: string;
};

type CategorySection = {
  key: string;
  label: string;
  subtitle: string;
  products: Product[];
};

const CATEGORY_META: Record<string, { subtitle: string; bg: string; text: string; icon: any }> = {
  'Education': { subtitle: 'Books, Study Notes & Materials', bg: '#e0e7ff', text: '#4338ca', icon: GraduationCap },
  'Business': { subtitle: 'Services, B2B & Commercial', bg: '#fef3c7', text: '#b45309', icon: Briefcase },
  'Fashion': { subtitle: 'Clothes, Footwear & Accessories', bg: '#fce7f3', text: '#be185d', icon: Shirt },
  'Personal Care': { subtitle: 'Skincare, Wellness & Grooming', bg: '#dcfce7', text: '#15803d', icon: Sparkles },
  'Electronics': { subtitle: 'Gadgets, Tech & Accessories', bg: '#ede9fe', text: '#6d28d9', icon: Smartphone },
  'Grocery': { subtitle: 'Daily Essentials & Fresh Needs', bg: '#e0f2fe', text: '#0369a1', icon: ShoppingCart },
  'Home': { subtitle: 'Furniture, Decor & Kitchen', bg: '#fae8ff', text: '#86198f', icon: HomeIcon },
  'Beauty': { subtitle: 'Makeup, Cosmetics & Fragrance', bg: '#ffe4e6', text: '#9f1239', icon: Sparkle },
  'FMCG': { subtitle: 'Personal Care, Home Care & More', bg: '#dcfce7', text: '#15803d', icon: Sparkles },
};

// Top category cards list (Strictly ordered: Education, Business, Fashion, Personal Care, Electronics, then remaining)
const CATEGORY_PILLS = [
  { key: 'Education', label: 'Education', bg: '#e0e7ff', text: '#0f172a', icon: GraduationCap },
  { key: 'Business', label: 'Business', bg: '#fef3c7', text: '#0f172a', icon: Briefcase },
  { key: 'Fashion', label: 'Fashion', bg: '#fce7f3', text: '#0f172a', icon: Shirt },
  { key: 'Personal Care', label: 'Personal Care', bg: '#dcfce7', text: '#0f172a', icon: Sparkles },
  { key: 'Electronics', label: 'Electronics', bg: '#ede9fe', text: '#0f172a', icon: Smartphone },
  { key: 'Grocery', label: 'Grocery', bg: '#e0f2fe', text: '#0f172a', icon: ShoppingCart },
  { key: 'Home', label: 'Home', bg: '#fae8ff', text: '#0f172a', icon: HomeIcon },
  { key: 'Beauty', label: 'Beauty', bg: '#ffe4e6', text: '#0f172a', icon: Sparkle },
];

const SkeletonProductCard = () => {
  const pulseAnim = React.useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.9,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  return (
    <Animated.View style={[styles.skeletonCard, { opacity: pulseAnim }]}>
      <View style={styles.skeletonImage} />
      <View style={styles.skeletonText1} />
      <View style={styles.skeletonText2} />
      <View style={styles.skeletonBtn} />
    </Animated.View>
  );
};

const HomeSkeletonSection = () => {
  return (
    <View style={styles.skeletonSection}>
      <View style={styles.skeletonHeaderRow}>
        <View style={styles.skeletonTitle} />
        <View style={styles.skeletonSeeAll} />
      </View>
      <View style={styles.skeletonCardRow}>
        <SkeletonProductCard />
        <SkeletonProductCard />
        <SkeletonProductCard />
      </View>
    </View>
  );
};

// Web-friendly horizontal scroll wrapper: Left/Right arrow buttons, mouse-wheel scrolling, and drag-to-scroll on desktop browser
const WebHorizontalScroll = ({
  children,
  contentContainerStyle,
  style,
}: {
  children: React.ReactNode;
  contentContainerStyle?: any;
  style?: any;
}) => {
  const scrollRef = React.useRef<ScrollView>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const scrollByAmount = (amount: number) => {
    if (Platform.OS === 'web' && scrollRef.current) {
      const node = (scrollRef.current as any)?.getScrollableNode?.() || (scrollRef.current as any);
      if (node && typeof node.scrollBy === 'function') {
        node.scrollBy({ left: amount, behavior: 'smooth' });
      } else if (scrollRef.current.scrollTo) {
        scrollRef.current.scrollTo({ x: (node?.scrollLeft || 0) + amount, animated: true });
      }
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = (scrollRef.current as any)?.getScrollableNode?.() || (scrollRef.current as any);
    if (!node || !node.addEventListener) return;

    // 1. Mouse wheel horizontal scrolling
    const onWheel = (e: any) => {
      const isMostlyVertical = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
      const delta = isMostlyVertical ? e.deltaY : e.deltaX;
      if (delta !== 0) {
        const maxScroll = node.scrollWidth - node.clientWidth;
        if ((delta > 0 && node.scrollLeft < maxScroll - 2) || (delta < 0 && node.scrollLeft > 2)) {
          e.preventDefault();
          node.scrollLeft += delta;
          setCanScrollLeft(node.scrollLeft > 10);
          setCanScrollRight(node.scrollLeft < maxScroll - 10);
        }
      }
    };

    // 2. Mouse drag-to-scroll
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let hasDragged = false;

    const onMouseDown = (e: MouseEvent) => {
      isDown = true;
      hasDragged = false;
      startX = e.pageX - node.offsetLeft;
      scrollLeft = node.scrollLeft;
      node.style.cursor = 'grabbing';
    };

    const onMouseLeave = () => {
      isDown = false;
      node.style.cursor = 'grab';
    };

    const onMouseUp = () => {
      isDown = false;
      node.style.cursor = 'grab';
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDown) return;
      const x = e.pageX - node.offsetLeft;
      const walk = (x - startX) * 1.5;
      if (Math.abs(walk) > 4) {
        hasDragged = true;
        e.preventDefault();
      }
      node.scrollLeft = scrollLeft - walk;
    };

    const onClick = (e: MouseEvent) => {
      if (hasDragged) {
        e.stopPropagation();
        e.preventDefault();
        hasDragged = false;
      }
    };

    const updateArrows = () => {
      if (!node) return;
      const maxScroll = node.scrollWidth - node.clientWidth;
      setCanScrollLeft(node.scrollLeft > 10);
      setCanScrollRight(maxScroll > 10 && node.scrollLeft < maxScroll - 10);
    };

    node.style.cursor = 'grab';
    node.addEventListener('wheel', onWheel, { passive: false });
    node.addEventListener('mousedown', onMouseDown);
    node.addEventListener('mouseleave', onMouseLeave);
    node.addEventListener('mouseup', onMouseUp);
    node.addEventListener('mousemove', onMouseMove);
    node.addEventListener('click', onClick, true);
    node.addEventListener('scroll', updateArrows, { passive: true });

    const timer = setTimeout(updateArrows, 250);

    return () => {
      clearTimeout(timer);
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('mousedown', onMouseDown);
      node.removeEventListener('mouseleave', onMouseLeave);
      node.removeEventListener('mouseup', onMouseUp);
      node.removeEventListener('mousemove', onMouseMove);
      node.removeEventListener('click', onClick, true);
      node.removeEventListener('scroll', updateArrows);
    };
  }, []);

  return (
    <View style={[{ position: 'relative' }, style]}>
      {Platform.OS === 'web' && canScrollLeft && (
        <TouchableOpacity
          style={[styles.webScrollArrow, styles.webScrollArrowLeft]}
          onPress={() => scrollByAmount(-280)}
          activeOpacity={0.85}
        >
          <ChevronLeft size={18} color="#0f172a" strokeWidth={2.5} />
        </TouchableOpacity>
      )}

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={contentContainerStyle}
        onContentSizeChange={() => {
          if (Platform.OS === 'web' && scrollRef.current) {
            const node = (scrollRef.current as any)?.getScrollableNode?.() || (scrollRef.current as any);
            if (node) {
              const maxScroll = node.scrollWidth - node.clientWidth;
              setCanScrollLeft(node.scrollLeft > 10);
              setCanScrollRight(maxScroll > 10 && node.scrollLeft < maxScroll - 10);
            }
          }
        }}
        onScroll={(e) => {
          if (Platform.OS === 'web') {
            const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
            setCanScrollLeft(contentOffset.x > 10);
            setCanScrollRight(contentOffset.x < contentSize.width - layoutMeasurement.width - 10);
          }
        }}
        scrollEventThrottle={32}
      >
        {children}
      </ScrollView>

      {Platform.OS === 'web' && canScrollRight && (
        <TouchableOpacity
          style={[styles.webScrollArrow, styles.webScrollArrowRight]}
          onPress={() => scrollByAmount(280)}
          activeOpacity={0.85}
        >
          <ChevronRight size={18} color="#0f172a" strokeWidth={2.5} />
        </TouchableOpacity>
      )}
    </View>
  );
};

// Module-level memory cache so switching tabs never flashes skeleton loader or re-refreshes unnecessarily
let memoryCachedSections: CategorySection[] | null = null;

export default function ShopScreen() {
  const router = useRouter();
  const { requireName, socket } = useAuth();
  const [sections, setSections] = useState<CategorySection[]>(memoryCachedSections || []);
  const [initialLoading, setInitialLoading] = useState(!memoryCachedSections || memoryCachedSections.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const fetchHome = useCallback(async (isPullRefresh = false) => {
    try {
      const data = await api.getHomeFeed(isPullRefresh);
      if (Array.isArray(data) && data.length > 0) {
        memoryCachedSections = data;
        setSections(data);
        AsyncStorage.setItem('cached_home_feed', JSON.stringify(data)).catch(() => {});
      } else if (Array.isArray(data) && data.length === 0) {
        // If empty on initial load, retry once after a short delay
        setTimeout(async () => {
          try {
            const retryData = await api.getHomeFeed(true);
            if (Array.isArray(retryData) && retryData.length > 0) {
              memoryCachedSections = retryData;
              setSections(retryData);
              AsyncStorage.setItem('cached_home_feed', JSON.stringify(retryData)).catch(() => {});
            }
          } catch {}
        }, 1200);
      }
    } catch (err) {
      console.warn('Error fetching shop feed:', err);
    } finally {
      setRefreshing(false);
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem('cached_home_feed');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSections(parsed);
            setInitialLoading(false);
          }
        }
      } catch {}
      fetchHome(true);
    })();
  }, [fetchHome]);

  // Real-time socket updates for live products
  useEffect(() => {
    if (!socket) return;
    const handleRealtimeProductUpdate = () => {
      fetchHome(true);
    };
    socket.on('productAdded', handleRealtimeProductUpdate);
    socket.on('productUpdated', handleRealtimeProductUpdate);
    socket.on('productDeleted', handleRealtimeProductUpdate);
    return () => {
      socket.off('productAdded', handleRealtimeProductUpdate);
      socket.off('productUpdated', handleRealtimeProductUpdate);
      socket.off('productDeleted', handleRealtimeProductUpdate);
    };
  }, [socket, fetchHome]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchHome(true);
  };

  const handleWhatsApp = (phone?: string, productName?: string) => {
    requireName(() => {
      const num = phone ? phone.replace(/[^0-9]/g, '') : '919876543210';
      const msg = encodeURIComponent(`Hi! I'm interested in ordering "${productName || 'this item'}" on Aaskitt.`);
      Linking.openURL(`https://wa.me/${num}?text=${msg}`);
    });
  };

  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return sections;
    const q = searchQuery.toLowerCase().trim();
    return sections
      .map(section => {
        const matched = section.products.filter(
          p => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
        );
        return { ...section, products: matched };
      })
      .filter(section => section.products.length > 0);
  }, [sections, searchQuery]);

  const renderProductCard = (product: Product) => {
    const imageUri = product.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80';

    return (
      <TouchableOpacity
        key={product._id}
        style={styles.productCard}
        activeOpacity={0.92}
        onPress={() => router.push(`/product/${product._id}`)}
      >
        <View style={styles.productImageWrap}>
          <Image
            source={{ uri: imageUri }}
            style={styles.productImage}
            resizeMode="contain"
          />
        </View>

        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={1}>
            {product.name}
          </Text>
          <Text style={styles.productPrice}>
            ₹{product.price.toLocaleString('en-IN')}
          </Text>

          {/* WhatsApp Order Button */}
          <TouchableOpacity
            style={styles.whatsappBtn}
            activeOpacity={0.85}
            onPress={(e) => {
              e.stopPropagation?.();
              handleWhatsApp(product.sellerPhone, product.name);
            }}
          >
            <MessageCircle size={14} color="#ffffff" fill="#ffffff" />
            <Text style={styles.whatsappBtnText}>Order on WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSection = (section: CategorySection) => {
    const meta = CATEGORY_META[section.key] || {
      subtitle: section.subtitle || 'Explore collection',
      bg: '#f1f5f9',
      text: '#0f172a',
      icon: ShoppingBag,
    };

    return (
      <View key={section.key} style={styles.section}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>{section.label}</Text>
            <Text style={styles.sectionSubtitle}>{meta.subtitle}</Text>
          </View>
          <TouchableOpacity
            style={styles.seeAllBtn}
            onPress={() => router.push(`/shop/${section.key}`)}
            activeOpacity={0.7}
          >
            <Text style={styles.seeAllText}>See all</Text>
            <ChevronRight size={16} color="#4f46e5" strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        <WebHorizontalScroll contentContainerStyle={styles.productRow}>
          {section.products.map(renderProductCard)}
        </WebHorizontalScroll>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <SEOHead
        title="Aaskitt Shop - Browse Local Products & Direct WhatsApp Ordering"
        description="Discover student & local marketplace products across Education, Business, Fashion, Electronics and more with direct WhatsApp seller contact."
        canonicalPath="/shop"
        h1="Aaskitt Shop"
        h2="Local Marketplace & Direct WhatsApp Deals"
      />
     <View style={styles.webWrapper}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.logoText}>AASKITT</Text>
          <View style={styles.whatsAppTagRow}>
            <View style={styles.whatsappIconCircle}>
              <MessageCircle size={13} color="#22c55e" fill="#22c55e" />
            </View>
            <Text style={styles.directWhatsappText}>Direct on WhatsApp</Text>
          </View>
          <Text style={styles.subTagline}>Chat • Order • Shop Local</Text>
        </View>

        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={[styles.iconBtn, showSearch && styles.iconBtnActive]}
            onPress={() => setShowSearch(!showSearch)}
            activeOpacity={0.8}
          >
            <Search size={20} color="#0f172a" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/notifications')}
            activeOpacity={0.8}
          >
            <Bell size={20} color="#0f172a" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Optional Search Bar */}
      {showSearch && (
        <View style={styles.searchBarContainer}>
          <Search size={16} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products, notes, gadgets..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {/* Top Horizontal Category Pills */}
      <View style={styles.categoryPillsWrap}>
        <WebHorizontalScroll contentContainerStyle={styles.categoryPillsRow}>
          {CATEGORY_PILLS.map((cat) => {
            const IconComp = cat.icon;
            return (
              <TouchableOpacity
                key={cat.key}
                style={[styles.pillCard, { backgroundColor: cat.bg }]}
                activeOpacity={0.8}
                onPress={() => router.push(`/shop/${cat.key}`)}
              >
                <IconComp size={22} color={cat.text} strokeWidth={2.4} />
                <Text style={[styles.pillText, { color: cat.text }]}>{cat.label}</Text>
              </TouchableOpacity>
            );
          })}
        </WebHorizontalScroll>
      </View>

      {/* Main Product Feed */}
      <ScrollView
        style={styles.scrollBody}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#4f46e5"
            colors={['#4f46e5']}
          />
        }
      >
        {initialLoading ? (
          <View style={{ gap: 24, paddingTop: 10 }}>
            <HomeSkeletonSection />
            <HomeSkeletonSection />
          </View>
        ) : filteredSections.length === 0 ? (
          <View style={styles.emptyWrap}>
            <ShoppingBag size={52} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No matching products</Text>
            <Text style={styles.emptySubtext}>
              Try searching with another keyword or explore other categories.
            </Text>
          </View>
        ) : (
          filteredSections.map(renderSection)
        )}

        {/* Bottom space so content is never covered by BottomNavBar */}
        <View style={{ height: 130 }} />
      </ScrollView>

      {/* Bottom 4-Tab Navigation */}
      <BottomNavBar
        activeTab="shop"
        onHomePress={() => {}}
        onCommunityPress={() => router.push('/community')}
        onChatsPress={() => router.push('/chats')}
        onProfilePress={() => router.push('/profile')}
      />
     </View>
    </SafeAreaView>
  );
}

const WEB_MAX_WIDTH = 680;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    ...(Platform.OS === 'web' ? { alignItems: 'center' as const } : {}),
  },
  webWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: WEB_MAX_WIDTH,
    ...(Platform.OS === 'web' ? { alignSelf: 'center' as const } : {}),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
  },
  headerLeft: {
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.8,
  },
  whatsAppTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  whatsappIconCircle: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  directWhatsappText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#16a34a',
    letterSpacing: -0.2,
  },
  subTagline: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnActive: {
    backgroundColor: '#e2e8f0',
  },

  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
  },

  // Category Pills Row (Matches Screenshot: 2 large pills visible, horizontal scroll)
  categoryPillsWrap: {
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
    position: 'relative',
  },
  webScrollArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 40,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.16)',
        cursor: 'pointer',
      },
      default: {},
    }),
  },
  webScrollArrowLeft: {
    left: 8,
  },
  webScrollArrowRight: {
    right: 8,
  },
  categoryPillsRow: {
    paddingHorizontal: 16,
    gap: 12,
  },
  pillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 18,
    minWidth: 160,
  },
  pillText: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  // Scroll Content
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
  },

  // Sections
  section: {
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4f46e5',
  },

  // Product Row & Cards (Matches Screenshot)
  productRow: {
    paddingHorizontal: 16,
    gap: 14,
  },
  productCard: {
    width: 154,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)',
      },
    }),
  },
  productImageWrap: {
    width: '100%',
    height: 150,
    backgroundColor: '#ffffff',
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 6,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  heartBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  productInfo: {
    padding: 10,
  },
  productName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 8,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16a34a',
    borderRadius: 22,
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  whatsappBtnText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  // Empty state
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptySubtext: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
  },

  // Skeleton styles
  skeletonSection: {
    paddingLeft: 16,
    marginBottom: 16,
  },
  skeletonHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingRight: 16,
    marginBottom: 14,
  },
  skeletonTitle: {
    width: 140,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
  },
  skeletonSeeAll: {
    width: 60,
    height: 16,
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
  },
  skeletonCardRow: {
    flexDirection: 'row',
    gap: 12,
  },
  skeletonCard: {
    width: 154,
    height: 230,
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    padding: 10,
    gap: 8,
  },
  skeletonImage: {
    width: '100%',
    height: 120,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
  },
  skeletonText1: {
    width: '80%',
    height: 14,
    borderRadius: 4,
    backgroundColor: '#e2e8f0',
  },
  skeletonText2: {
    width: '50%',
    height: 14,
    borderRadius: 4,
    backgroundColor: '#e2e8f0',
  },
  skeletonBtn: {
    width: '100%',
    height: 28,
    borderRadius: 22,
    backgroundColor: '#e2e8f0',
    marginTop: 'auto',
  },
});
