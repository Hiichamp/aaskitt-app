import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Linking,
  TextInput,
  Platform,
  RefreshControl,
  Animated,
  Dimensions,
  ScrollView,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';
const CARD_GAP = 12;
const CONTENT_MAX_WIDTH = 680;
const CONTENT_WIDTH = isWeb ? Math.min(SCREEN_WIDTH, CONTENT_MAX_WIDTH) : SCREEN_WIDTH;
const CARD_WIDTH = (CONTENT_WIDTH - 32 - CARD_GAP) / 2; // 32 = horizontal padding (16*2)
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ShoppingBag, MessageCircle, Search, X } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, categoryCacheFromHome } from '../../services/api';
import BottomNavBar from '../../components/BottomNavBar';
import { useAuth } from '../../contexts/AuthContext';

type Product = {
  _id: string;
  name: string;
  price: number;
  images: string[];
  category: string;
  sellerPhone?: string;
  sellerName?: string;
};

// Module-level memory cache per category — switching back won't flash loader
const memoryCategoryCache: Record<string, Product[]> = {};

// Get instant data: home feed cache → memory cache (0ms)
function getInstantCacheData(cacheKey: string): Product[] {
  if (memoryCategoryCache[cacheKey]?.length) return memoryCategoryCache[cacheKey];
  const fromHome = categoryCacheFromHome.get(cacheKey);
  if (fromHome?.length) return fromHome as Product[];
  return [];
}

// Skeleton loader for category page
const SkeletonCard = () => {
  const pulseAnim = React.useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.9, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.35, duration: 600, useNativeDriver: true }),
      ])
    ).start();
  }, [pulseAnim]);
  return (
    <Animated.View style={[styles.productCard, { opacity: pulseAnim }]}>
      <View style={[styles.productImageWrap, { backgroundColor: '#e2e8f0' }]} />
      <View style={styles.productInfo}>
        <View style={{ width: '70%', height: 12, backgroundColor: '#e2e8f0', borderRadius: 6, marginBottom: 6 }} />
        <View style={{ width: '40%', height: 14, backgroundColor: '#e2e8f0', borderRadius: 6 }} />
      </View>
    </Animated.View>
  );
};

export default function CategoryScreen() {
  const router = useRouter();
  const { category } = useLocalSearchParams<{ category: string }>();
  const { requireName } = useAuth();

  const cacheKey = category ? category.toLowerCase().trim() : '';
  const instantData = getInstantCacheData(cacheKey);

  const [products, setProducts] = useState<Product[]>(instantData);
  const [initialLoading, setInitialLoading] = useState(instantData.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchProducts = useCallback(async (isRefresh = false) => {
    if (!category) return;
    try {
      const data = await api.getProductsByCategory(category);
      if (data && Array.isArray(data.products)) {
        memoryCategoryCache[cacheKey] = data.products;
        setProducts(data.products);
        if (data.products.length > 0) {
          AsyncStorage.setItem(`cached_cat_${cacheKey}`, JSON.stringify(data.products)).catch(() => {});
        } else {
          AsyncStorage.removeItem(`cached_cat_${cacheKey}`).catch(() => {});
        }
      }
    } catch (err) {
      console.warn('Error fetching category products:', err);
    } finally {
      if (isRefresh) setRefreshing(false);
      setInitialLoading(false);
    }
  }, [category, cacheKey]);

  useEffect(() => {
    if (!category) return;
    // If we already have instant data, just fetch fresh in background
    if (instantData.length > 0) {
      setInitialLoading(false);
      fetchProducts(false);
      return;
    }
    // Otherwise try AsyncStorage, then API
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(`cached_cat_${cacheKey}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            memoryCategoryCache[cacheKey] = parsed;
            setProducts(parsed);
            setInitialLoading(false);
          }
        }
      } catch {}
      fetchProducts(false);
    })();
  }, [fetchProducts, category, cacheKey]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchProducts(true);
  };


  const handleWhatsApp = (phone?: string, productName?: string) => {
    requireName(() => {
      const num = phone ? phone.replace(/[^0-9]/g, '') : '919876543210';
      const msg = encodeURIComponent(`Hi! I'm interested in ordering "${productName || 'this product'}" from Aaskitt.`);
      Linking.openURL(`https://wa.me/${num}?text=${msg}`);
    });
  };

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;
    const q = searchQuery.toLowerCase().trim();
    return products.filter(p => p.name.toLowerCase().includes(q));
  }, [products, searchQuery]);

  const CategoryProductCard = React.memo(({
    item,
    onWhatsApp,
  }: {
    item: Product;
    onWhatsApp: (phone?: string, name?: string) => void;
  }) => {
    const [activeIdx, setActiveIdx] = useState(0);
    const images = (Array.isArray(item.images) && item.images.length > 0)
      ? item.images
      : ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80'];

    const cardWidth = isWeb ? CARD_WIDTH : (SCREEN_WIDTH - 32 - CARD_GAP) / 2;

    return (
      <TouchableOpacity
        style={styles.productCard}
        activeOpacity={0.92}
        onPress={() => router.push(`/product/${item._id}`)}
      >
        <View style={styles.productImageWrap}>
          {images.length > 1 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              onMomentumScrollEnd={(e: any) => {
                const x = e.nativeEvent.contentOffset.x;
                const w = e.nativeEvent.layoutMeasurement.width || cardWidth;
                if (w > 0) {
                  setActiveIdx(Math.round(x / w));
                }
              }}
              scrollEventThrottle={16}
            >
              {images.map((img, idx) => (
                <Image
                  key={idx}
                  source={{ uri: img }}
                  style={[styles.productImage, { width: cardWidth }]}
                  resizeMode="contain"
                />
              ))}
            </ScrollView>
          ) : (
            <Image
              source={{ uri: images[0] }}
              style={styles.productImage}
              resizeMode="contain"
            />
          )}

          {images.length > 1 && (
            <View style={styles.imageBadge}>
              <Text style={styles.imageBadgeText}>
                {activeIdx + 1}/{images.length}
              </Text>
            </View>
          )}

          {images.length > 1 && (
            <View style={styles.dotContainer}>
              {images.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    i === activeIdx ? styles.dotActive : styles.dotInactive,
                  ]}
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.productPrice}>
            ₹{item.price.toLocaleString('en-IN')}
          </Text>

          <TouchableOpacity
            style={styles.whatsappBtn}
            activeOpacity={0.85}
            onPress={(e) => {
              e.stopPropagation?.();
              onWhatsApp(item.sellerPhone, item.name);
            }}
          >
            <MessageCircle size={14} color="#ffffff" fill="#ffffff" />
            <Text style={styles.whatsappBtnText}>Order on WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  });

  const renderProductItem = ({ item }: { item: Product }) => (
    <CategoryProductCard item={item} onWhatsApp={handleWhatsApp} />
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
     <View style={styles.webWrapper}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <ChevronLeft size={24} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>{category || 'Products'}</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{filteredProducts.length} items</Text>
          </View>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* In-category Search Bar */}
      <View style={styles.searchBar}>
        <Search size={16} color="#94a3b8" />
        <TextInput
          style={styles.searchInput}
          placeholder={`Search in ${category || 'category'}...`}
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <X size={16} color="#94a3b8" />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Grid of Products */}
      <FlatList
        data={filteredProducts}
        keyExtractor={item => item._id}
        renderItem={renderProductItem}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#4f46e5"
            colors={['#4f46e5']}
          />
        }
        ListEmptyComponent={
          initialLoading ? (
            <View style={styles.columnWrapper}>
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (
          <View style={styles.emptyWrap}>
            <ShoppingBag size={52} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No products found</Text>
            <Text style={styles.emptySubtext}>
              {searchQuery ? 'Try another search term.' : 'New items will be added here soon by local sellers.'}
            </Text>
            <TouchableOpacity
              style={styles.backHomeBtn}
              onPress={() => router.replace('/shop')}
              activeOpacity={0.85}
            >
              <Text style={styles.backHomeBtnText}>Back to Marketplace</Text>
            </TouchableOpacity>
          </View>
          )
        }
      />

      <BottomNavBar
        activeTab="home"
        onHomePress={() => router.push('/shop')}
        onCommunityPress={() => router.push('/community')}
        onChatsPress={() => router.push('/chats')}
        onProfilePress={() => router.push('/profile')}
      />
     </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    ...(isWeb ? { alignItems: 'center' } : {}),
  },
  webWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    ...(isWeb ? { alignSelf: 'center' } : {}),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5,
  },
  countBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
  },

  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 130,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  productCard: {
    width: isWeb ? CARD_WIDTH : '48%',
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
    height: 155,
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
  imageBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    zIndex: 5,
  },
  imageBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  dotContainer: {
    position: 'absolute',
    bottom: 6,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    zIndex: 5,
  },
  dot: {
    height: 4,
    borderRadius: 2,
  },
  dotActive: {
    width: 12,
    backgroundColor: '#ffffff',
  },
  dotInactive: {
    width: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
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

  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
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
    paddingHorizontal: 20,
  },
  backHomeBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 8,
  },
  backHomeBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
});
