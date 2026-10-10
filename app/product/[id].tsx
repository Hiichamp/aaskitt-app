import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
  Dimensions,
  Share,
  Platform,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  Share2,
  MessageCircle,
  Store,
  ShieldCheck,
  Zap,
  Truck,
  CheckCircle2,
  MapPin,
  Banknote,
  Phone,
  Edit3,
  Plus,
  X,
} from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { api, productMemoryCache } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import ImageViewer from '../../components/ImageViewer';

const CATEGORIES = ['Education', 'Business', 'Fashion', 'Personal Care', 'Electronics', 'Grocery', 'Home', 'Beauty'];

type Product = {
  _id: string;
  sellerId?: string;
  name: string;
  description: string;
  price: number;
  images: string[];
  category: string;
  sellerName: string;
  sellerPhone?: string;
  sellerLocation?: string;
  sellerImage?: string;
  createdAt?: string;
  liveAt?: string;
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PRODUCT_MAX_WIDTH = 680;
const isWeb = Platform.OS === 'web';

export default function ProductDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { requireName } = useAuth();

  const cachedProduct = id ? productMemoryCache.get(id) : null;
  const [product, setProduct] = useState<Product | null>(cachedProduct || null);
  const [loading, setLoading] = useState(!cachedProduct);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isImageViewerVisible, setIsImageViewerVisible] = useState(false);
  const [selectedImageViewerIndex, setSelectedImageViewerIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState(
    isWeb ? Math.min(SCREEN_WIDTH, PRODUCT_MAX_WIDTH) : SCREEN_WIDTH
  );
  const carouselHeight = isWeb ? 460 : Math.min(containerWidth, 400);
  const carouselRef = React.useRef<ScrollView>(null);
  const [anonymousId, setAnonymousId] = useState<string | null>(null);

  // Edit product state
  const [showEditProduct, setShowEditProduct] = useState(false);
  const [editProdName, setEditProdName] = useState('');
  const [editProdDesc, setEditProdDesc] = useState('');
  const [editProdPrice, setEditProdPrice] = useState('');
  const [editProdCategory, setEditProdCategory] = useState('Education');
  const [editProdImages, setEditProdImages] = useState<string[]>([]);
  const [savingProductEdit, setSavingProductEdit] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('anonymousId').then(id => {
      if (id) setAnonymousId(id);
    });
  }, []);

  const handleOpenEdit = () => {
    if (!product) return;
    setEditProdName(product.name || '');
    setEditProdDesc(product.description || '');
    setEditProdPrice(product.price != null ? String(product.price) : '');
    setEditProdCategory(product.category || CATEGORIES[0]);
    setEditProdImages(Array.isArray(product.images) ? [...product.images] : []);
    setShowEditProduct(true);
  };

  const pickEditImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        base64: true,
        quality: 0.7,
        allowsMultipleSelection: true,
        selectionLimit: 6,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newImages = result.assets
          .filter(asset => !!asset.base64)
          .map(asset => `data:image/jpeg;base64,${asset.base64}`);
        setEditProdImages(prev => [...prev, ...newImages].slice(0, 6));
      }
    } catch (err) {
      console.error('Image picker error:', err);
    }
  };

  const handleSaveEdit = async () => {
    if (!product || !anonymousId) return;

    if (!editProdName.trim()) {
      if (Platform.OS === 'web') alert('Please enter a product name');
      else Alert.alert('Required', 'Please enter a product name');
      return;
    }
    if (!editProdPrice.trim() || isNaN(Number(editProdPrice))) {
      if (Platform.OS === 'web') alert('Please enter a valid price');
      else Alert.alert('Required', 'Please enter a valid price');
      return;
    }
    if (!editProdImages || editProdImages.length === 0) {
      const msg = 'Product image is required! Please keep at least 1 image.';
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Image Required', msg);
      return;
    }

    const prodId = product._id;
    const newName = editProdName.trim();
    const newPrice = Number(editProdPrice);
    const newDesc = editProdDesc.trim();
    const newCategory = editProdCategory;
    const newImages = editProdImages;

    const liveAt = new Date(Date.now() + 5 * 60 * 1000);

    // ── 1. INSTANT OPTIMISTIC UI UPDATE (0ms) ──
    const updatedProd: Product = {
      ...product,
      name: newName,
      price: newPrice,
      description: newDesc,
      category: newCategory,
      images: newImages,
      liveAt: liveAt.toISOString(),
    };
    setProduct(updatedProd);
    productMemoryCache.set(prodId, updatedProd);
    setShowEditProduct(false);

    const timerMsg = '✅ Product updated!\n\nChanges will be live in 5 minutes on the marketplace.';
    if (Platform.OS === 'web') alert(timerMsg);
    else Alert.alert('Product Updated! 🎉', timerMsg);

    // ── 2. Persist to backend ──
    setSavingProductEdit(true);
    try {
      const res = await api.updateProduct(prodId, {
        anonymousId,
        name: newName,
        price: newPrice,
        description: newDesc,
        category: newCategory,
        images: newImages,
      });
      if (res.success && res.product) {
        setProduct(prev => prev ? { ...prev, ...res.product } : res.product);
      } else {
        const msg = res.error || 'Failed to update product';
        if (Platform.OS === 'web') alert(msg);
        else Alert.alert('Error', msg);
      }
    } catch (err) {
      console.error('Update product error:', err);
    } finally {
      setSavingProductEdit(false);
    }
  };

  const handleSelectImage = (index: number) => {
    setActiveImageIndex(index);
    carouselRef.current?.scrollTo({ x: index * containerWidth, animated: true });
  };

  useEffect(() => {
    if (!id) return;
    if (!productMemoryCache.has(id)) {
      setLoading(true);
    }
    (async () => {
      try {
        const data = await api.getProduct(id, true);
        if (data && data._id) {
          setProduct(data);
        }
      } catch (err) {
        console.warn('Error fetching product from backend:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleWhatsApp = () => {
    if (!product) return;
    requireName(() => {
      const num = product.sellerPhone ? product.sellerPhone.replace(/[^0-9]/g, '') : '919876543210';
      const msg = encodeURIComponent(
        `Hello! I found "${product.name}" (₹${product.price}) on Aaskitt.\nShop: ${product.sellerName || 'Seller'}\nLocation: ${product.sellerLocation || 'Local'}\nPayment: Cash on Delivery (COD)\nI would like to place an order.`
      );
      Linking.openURL(`https://wa.me/${num}?text=${msg}`);
    });
  };

  const handleShare = async () => {
    if (!product) return;
    try {
      await Share.share({
        message: `Check out "${product.name}" for ₹${product.price} on Aaskitt! Only COD available.`,
      });
    } catch {}
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.webWrapper}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.circleBtn}>
              <ChevronLeft size={24} color="#0f172a" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Product Details</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#4f46e5" />
            <Text style={styles.loadingText}>Loading product details...</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.webWrapper}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.circleBtn}>
              <ChevronLeft size={24} color="#0f172a" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Product</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>Product not found</Text>
            <TouchableOpacity
              style={styles.backHomeBtn}
              onPress={() => router.replace('/home')}
            >
              <Text style={styles.backHomeBtnText}>Go to Marketplace</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const images = product.images && product.images.length > 0
    ? product.images
    : ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80'];

  const originalPrice = Math.round(product.price * 1.45);
  const discountPercent = Math.round(((originalPrice - product.price) / originalPrice) * 100);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View
        style={styles.webWrapper}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - containerWidth) > 2) {
            setContainerWidth(w);
          }
        }}
      >
        {/* Floating Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.circleBtn}
            activeOpacity={0.8}
          >
            <ChevronLeft size={22} color="#0f172a" />
          </TouchableOpacity>

          <View style={styles.headerActions}>
            {product && product.sellerId === anonymousId && (
              <TouchableOpacity
                style={[styles.circleBtn, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}
                onPress={handleOpenEdit}
                activeOpacity={0.8}
              >
                <Edit3 size={18} color="#2563eb" />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.circleBtn}
              onPress={handleShare}
              activeOpacity={0.8}
            >
              <Share2 size={18} color="#0f172a" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 5-Min Changes Live Timer Banner for seller */}
        {product && product.sellerId === anonymousId && product.liveAt && new Date(product.liveAt) > new Date() && (
          <View style={styles.pendingLiveBanner}>
            <Text style={styles.pendingLiveBannerText}>
              🕐 Changes live in {Math.max(1, Math.ceil((new Date(product.liveAt).getTime() - Date.now()) / 60000))} min across marketplace
            </Text>
          </View>
        )}

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Amazon-Style Gallery Carousel */}
          <View style={[styles.carouselContainer, { width: containerWidth, height: carouselHeight }]}>
            <ScrollView
              ref={carouselRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / (containerWidth || 1));
                setActiveImageIndex(idx);
              }}
            >
              {images.map((img, i) => (
                <TouchableOpacity
                  key={i}
                  activeOpacity={0.95}
                  onPress={() => {
                    setSelectedImageViewerIndex(i);
                    setIsImageViewerVisible(true);
                  }}
                  style={[styles.gallerySlide, { width: containerWidth, height: carouselHeight }]}
                >
                  <Image
                    source={{ uri: img }}
                    style={styles.galleryImage}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>

          {/* Amazon-style Image Counter Overlay (e.g. 1 / 4) */}
          {images.length > 1 && (
            <View style={styles.counterBadge}>
              <Text style={styles.counterBadgeText}>
                {activeImageIndex + 1} / {images.length}
              </Text>
            </View>
          )}

          {images.length > 1 && (
            <View style={styles.dotsRow}>
              {images.map((_, i) => (
                <View
                  key={i}
                  style={[styles.dot, activeImageIndex === i && styles.dotActive]}
                />
              ))}
            </View>
          )}
        </View>

        {/* Amazon-Style Horizontal Thumbnail Navigation Strip */}
        {images.length > 1 && (
          <View style={styles.thumbStripWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbStripContainer}
            >
              {images.map((img, i) => {
                const isSelected = activeImageIndex === i;
                return (
                  <TouchableOpacity
                    key={i}
                    onPress={() => handleSelectImage(i)}
                    activeOpacity={0.8}
                    style={[styles.thumbBox, isSelected && styles.thumbBoxSelected]}
                  >
                    <Image source={{ uri: img }} style={styles.thumbImage} resizeMode="contain" />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Product Details Section */}
        <View style={styles.detailsContainer}>
          {/* Category Chip */}
          <View style={styles.categoryChip}>
            <Text style={styles.categoryChipText}>{product.category}</Text>
          </View>

          {/* Product Title */}
          <Text style={styles.productTitle}>{product.name}</Text>

          {/* Price & Savings */}
          <View style={styles.priceRow}>
            <Text style={styles.currentPrice}>
              ₹{product.price.toLocaleString('en-IN')}
            </Text>
            <Text style={styles.originalPrice}>₹{originalPrice.toLocaleString('en-IN')}</Text>
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>{discountPercent}% OFF</Text>
            </View>
          </View>
          <Text style={styles.taxInclusive}>Inclusive of all taxes • Pay direct to seller on delivery/pickup</Text>

          {/* COMPULSORY COD NOTICE CARD */}
          <View style={styles.codCard}>
            <View style={styles.codIconCircle}>
              <Banknote size={24} color="#16a34a" />
            </View>
            <View style={styles.codContent}>
              <View style={styles.codHeaderRow}>
                <Text style={styles.codTitle}>Cash on Delivery (COD) Only</Text>
                <View style={styles.codBadge}>
                  <Text style={styles.codBadgeText}>0% Advance</Text>
                </View>
              </View>
              <Text style={styles.codSubText}>
                No need to pay in advance! Inspect your item on delivery or pickup and pay directly to the seller.
              </Text>
            </View>
          </View>

          {/* COMPULSORY FULL SELLER PROFILE DETAILS CARD */}
          <View style={styles.sellerProfileCard}>
            <Text style={styles.sellerSectionTitle}>Shop & Seller Details</Text>

            <View style={styles.sellerHeaderRow}>
              {product.sellerImage ? (
                <Image source={{ uri: product.sellerImage }} style={styles.sellerAvatarImage} resizeMode="cover" />
              ) : (
                <View style={styles.sellerAvatarPlaceholder}>
                  <Store size={22} color="#4f46e5" />
                </View>
              )}

              <View style={styles.sellerMainInfo}>
                <View style={styles.sellerNameRow}>
                  <Text style={styles.sellerNameText}>{product.sellerName || 'Local Merchant'}</Text>
                  <CheckCircle2 size={16} color="#16a34a" fill="#dcfce7" />
                </View>
                <Text style={styles.sellerVerifiedSub}>Verified Aaskitt Local Merchant</Text>
              </View>
            </View>

            <View style={styles.sellerDetailsList}>
              {/* Location Detail */}
              <View style={styles.sellerDetailRow}>
                <View style={[styles.detailIconCircle, { backgroundColor: '#fef2f2' }]}>
                  <MapPin size={15} color="#ef4444" />
                </View>
                <View style={styles.detailTextWrap}>
                  <Text style={styles.detailLabel}>Shop Location / Address</Text>
                  <Text style={styles.detailValue}>{product.sellerLocation || 'Location specified by merchant'}</Text>
                </View>
              </View>

              {/* WhatsApp Contact Detail */}
              <View style={styles.sellerDetailRow}>
                <View style={[styles.detailIconCircle, { backgroundColor: '#f0fdf4' }]}>
                  <Phone size={15} color="#16a34a" />
                </View>
                <View style={styles.detailTextWrap}>
                  <Text style={styles.detailLabel}>WhatsApp Contact Number</Text>
                  <Text style={styles.detailValue}>{product.sellerPhone || 'Direct WhatsApp ordering enabled'}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Trust Guarantees */}
          <View style={styles.guaranteeRow}>
            <View style={styles.guaranteeItem}>
              <ShieldCheck size={20} color="#16a34a" />
              <Text style={styles.guaranteeTitle}>Direct Deal</Text>
              <Text style={styles.guaranteeSub}>0% Commission</Text>
            </View>
            <View style={styles.guaranteeItem}>
              <Zap size={20} color="#f59e0b" />
              <Text style={styles.guaranteeTitle}>Quick Chat</Text>
              <Text style={styles.guaranteeSub}>Instant Replies</Text>
            </View>
            <View style={styles.guaranteeItem}>
              <Truck size={20} color="#3b82f6" />
              <Text style={styles.guaranteeTitle}>COD Delivery</Text>
              <Text style={styles.guaranteeSub}>Pay on arrival</Text>
            </View>
          </View>

          {/* Description */}
          {product.description ? (
            <View style={styles.descriptionSection}>
              <Text style={styles.sectionHeaderTitle}>Description</Text>
              <Text style={styles.descriptionBody}>{product.description}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Sticky Bottom WhatsApp CTA */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomPriceWrap}>
          <Text style={styles.bottomPriceLabel}>Total Price (COD)</Text>
          <Text style={styles.bottomPriceValue}>
            ₹{product.price.toLocaleString('en-IN')}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.orderWhatsAppCTA}
          activeOpacity={0.88}
          onPress={handleWhatsApp}
        >
          <MessageCircle size={18} color="#ffffff" fill="#ffffff" />
          <Text style={styles.orderWhatsAppCTAText}>Order on WhatsApp</Text>
        </TouchableOpacity>
      </View>
      </View>

      <ImageViewer
        images={images.map((uri) => ({ uri }))}
        imageIndex={selectedImageViewerIndex}
        visible={isImageViewerVisible}
        onRequestClose={() => setIsImageViewerVisible(false)}
        swipeToCloseEnabled={true}
        doubleTapToZoomEnabled={true}
      />

      {/* Edit Product Modal */}
      <Modal visible={showEditProduct} animationType="fade" transparent onRequestClose={() => setShowEditProduct(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <ScrollView
              style={{ width: '100%' }}
              contentContainerStyle={{ paddingBottom: 10 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.modalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Edit3 size={20} color="#4f46e5" />
                  <Text style={styles.modalTitle}>Edit Product</Text>
                </View>
                <TouchableOpacity onPress={() => setShowEditProduct(false)} style={styles.modalCloseBtn}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              {/* Category Chips Selector */}
              <Text style={styles.inputLabel}>Select Category *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryChipsRow}>
                {CATEGORIES.map(cat => {
                  const isSelected = editProdCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChip, isSelected && styles.catChipActive]}
                      onPress={() => setEditProdCategory(cat)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.catChipText, isSelected && styles.catChipTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.inputLabel}>Product Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Men's Cotton Casual Shirt"
                placeholderTextColor="#94a3b8"
                value={editProdName}
                onChangeText={setEditProdName}
              />

              <Text style={styles.inputLabel}>Price in INR (₹) *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 699"
                placeholderTextColor="#94a3b8"
                value={editProdPrice}
                onChangeText={setEditProdPrice}
                keyboardType="numeric"
              />

              <Text style={styles.inputLabel}>Description (Optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe fabric, size, highlights, condition..."
                placeholderTextColor="#94a3b8"
                value={editProdDesc}
                onChangeText={setEditProdDesc}
                multiline
                numberOfLines={3}
              />

              {/* Photos Row */}
              <Text style={styles.inputLabel}>Product Photos (Up to 6) *</Text>
              <View style={styles.photoPickerRow}>
                {editProdImages.map((img, i) => (
                  <View key={i} style={styles.imgThumbContainer}>
                    <Image source={{ uri: img }} style={styles.imgThumb} resizeMode="contain" />
                    <TouchableOpacity
                      style={styles.imgRemoveCircle}
                      onPress={() => setEditProdImages(prev => prev.filter((_, idx) => idx !== i))}
                    >
                      <X size={12} color="#ffffff" strokeWidth={3} />
                    </TouchableOpacity>
                  </View>
                ))}

                {editProdImages.length < 6 && (
                  <TouchableOpacity style={styles.addPhotoBox} onPress={pickEditImage} activeOpacity={0.8}>
                    <Plus size={24} color="#64748b" />
                    <Text style={styles.addPhotoText}>Add Photos</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.modalPrimaryBtn}
                onPress={handleSaveEdit}
                disabled={savingProductEdit}
                activeOpacity={0.88}
              >
                {savingProductEdit ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.modalPrimaryBtnText}>Save Changes Instantly</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    ...(isWeb ? {
      alignItems: 'center',
      backgroundColor: '#f1f5f9',
    } : {}),
  },
  webWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: PRODUCT_MAX_WIDTH,
    backgroundColor: '#ffffff',
    position: 'relative',
    ...(isWeb ? {
      alignSelf: 'center',
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: '#e2e8f0',
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
    } : {}),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
    width: '100%',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 10,
  },

  body: {
    flex: 1,
  },
  bodyContent: {
    paddingBottom: 20,
  },

  // Carousel
  carouselContainer: {
    backgroundColor: '#ffffff',
    position: 'relative',
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  gallerySlide: {
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 6,
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  counterBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  counterBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  dotsRow: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  dotActive: {
    backgroundColor: '#4f46e5',
    width: 20,
  },

  // Thumbnail Navigation Strip
  thumbStripWrapper: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingVertical: 10,
  },
  thumbStripContainer: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 10,
  },
  thumbBox: {
    width: 60,
    height: 60,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 3,
    opacity: 0.55,
  },
  thumbBoxSelected: {
    borderColor: '#4f46e5',
    opacity: 1,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },

  // Details
  detailsContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  categoryChip: {
    alignSelf: 'flex-start',
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 10,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4f46e5',
  },
  productTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5,
    lineHeight: 30,
    marginBottom: 12,
  },

  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  currentPrice: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5,
  },
  originalPrice: {
    fontSize: 16,
    color: '#94a3b8',
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  discountBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  discountBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803d',
  },
  taxInclusive: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 4,
    marginBottom: 18,
  },

  // COD Highlight Card
  codCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#bbf7d0',
    marginBottom: 20,
    gap: 12,
  },
  codIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dcfce7',
  },
  codContent: {
    flex: 1,
  },
  codHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  codTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#14532d',
  },
  codBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  codBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803d',
  },
  codSubText: {
    fontSize: 12,
    color: '#166534',
    lineHeight: 17,
    fontWeight: '500',
  },

  // Seller Details Card
  sellerProfileCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 22,
  },
  sellerSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  sellerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  sellerAvatarImage: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sellerAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#eef2ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  sellerMainInfo: {
    flex: 1,
  },
  sellerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sellerNameText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  sellerVerifiedSub: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2,
  },

  sellerDetailsList: {
    marginTop: 12,
    gap: 10,
  },
  sellerDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detailIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailTextWrap: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94a3b8',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 1,
  },

  // Guarantees
  guaranteeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 22,
  },
  guaranteeItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  guaranteeTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  guaranteeSub: {
    fontSize: 10.5,
    color: '#64748b',
    fontWeight: '500',
  },

  // Description
  descriptionSection: {
    marginTop: 4,
  },
  sectionHeaderTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  descriptionBody: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 22,
    fontWeight: '400',
  },

  // Sticky Bottom Bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 24 : 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    ...(isWeb ? {
      maxWidth: PRODUCT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    } : {}),
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  bottomPriceWrap: {
    justifyContent: 'center',
  },
  bottomPriceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
  },
  bottomPriceValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
  },
  orderWhatsAppCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#16a34a',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 24,
  },
  orderWhatsAppCTAText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },

  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    gap: 16,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 60,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  backHomeBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 22,
  },
  backHomeBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },

  // Edit Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 22,
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0f172a',
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 14,
  },
  categoryChipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  catChipActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  catChipTextActive: {
    color: '#ffffff',
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '600',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  photoPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  imgThumbContainer: {
    position: 'relative',
    width: 68,
    height: 68,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 2,
  },
  imgThumb: {
    width: '100%',
    height: '100%',
  },
  imgRemoveCircle: {
    position: 'absolute',
    top: 3,
    right: 3,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addPhotoBox: {
    width: 68,
    height: 68,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderStyle: 'dashed',
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  addPhotoText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
  },
  modalPrimaryBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
    marginBottom: 8,
  },
  modalPrimaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  pendingLiveBanner: {
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1,
    borderBottomColor: '#fde68a',
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingLiveBannerText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
  },
});
