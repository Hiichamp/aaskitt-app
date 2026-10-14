import React, { useEffect, useState } from 'react';
import Svg, { Path } from 'react-native-svg';

const GoogleIcon = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 48 48">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  TextInput,
  ScrollView,
  Modal,
  Image,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  Store,
  Plus,
  Package,
  Trash2,
  X,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  Phone,
  Tag,
  ArrowRight,
  ShieldAlert,
  MapPin,
  Edit3,
  Camera,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

const SafeAvatar = ({ name, size = 80 }: { name: string; size?: number }) => {
  const initials = (name || '?').charAt(0).toUpperCase();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#0f172a',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import PostCard from '../components/PostCard';
import BottomNavBar from '../components/BottomNavBar';
import SEOHead from '../components/SEOHead';

const CATEGORIES = ['Education', 'Business', 'Fashion', 'Personal Care', 'Electronics', 'Grocery', 'Home', 'Beauty'];

// In-memory seller cache per anonymousId for instant 0ms profile rendering
let memorySellerCache: Record<string, any> = {};

export default function ProfileScreen() {
  const router = useRouter();
  const { anonymousId, nickname, joinedAt, logout, requireName, requireGoogle, isGoogleLinked, setShowNameModal, setModalStep } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);

  const cached = anonymousId ? memorySellerCache[anonymousId] : null;

  // Seller state
  const [sellerCheckLoading, setSellerCheckLoading] = useState(!cached);
  const [isSeller, setIsSeller] = useState(cached?.isSeller || false);
  const [isSuspended, setIsSuspended] = useState(cached?.isSuspended || false);
  const [shopName, setShopName] = useState(cached?.shopName || '');
  const [sellerPhone, setSellerPhone] = useState(cached?.sellerPhone || '');
  const [shopLocation, setShopLocation] = useState(cached?.shopLocation || '');
  const [shopImage, setShopImage] = useState(cached?.shopImage || '');
  const [shopDetailsComplete, setShopDetailsComplete] = useState(cached?.shopDetailsComplete || false);

  // Registration & Edit Shop Modal state
  const [showSellerRegister, setShowSellerRegister] = useState(false);
  const [regShopName, setRegShopName] = useState(cached?.shopName || '');
  const [regPhone, setRegPhone] = useState(cached?.sellerPhone || '');
  const [regLocation, setRegLocation] = useState(cached?.shopLocation || '');
  const [regShopImage, setRegShopImage] = useState(cached?.shopImage || '');
  const [regLoading, setRegLoading] = useState(false);

  // Add product state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [myProducts, setMyProducts] = useState<any[]>(cached?.myProducts || []);
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCategory, setProdCategory] = useState('Education');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [addingProduct, setAddingProduct] = useState(false);
  const [activeSection, setActiveSection] = useState<'posts' | 'seller'>(cached?.isSeller ? 'seller' : 'posts');

  // Edit product state
  const [showEditProduct, setShowEditProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [editProdName, setEditProdName] = useState('');
  const [editProdDesc, setEditProdDesc] = useState('');
  const [editProdPrice, setEditProdPrice] = useState('');
  const [editProdCategory, setEditProdCategory] = useState('Education');
  const [editProdImages, setEditProdImages] = useState<string[]>([]);
  const [savingProductEdit, setSavingProductEdit] = useState(false);

  useEffect(() => {
    const fetchMyPosts = async () => {
      if (!anonymousId) return;
      try {
        const data = await api.getUserPosts(anonymousId);
        setPosts(data);
      } catch (err) {
        console.warn('Error fetching my posts', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMyPosts();
  }, [anonymousId]);

  // Check seller status and fetch listed products with instant AsyncStorage restoration
  useEffect(() => {
    if (!anonymousId) return;
    (async () => {
      // Step A: Restore from AsyncStorage if memory cache was empty
      if (!memorySellerCache[anonymousId]) {
        try {
          const stored = await AsyncStorage.getItem(`cached_seller_${anonymousId}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && typeof parsed === 'object') {
              memorySellerCache[anonymousId] = parsed;
              if (parsed.isSeller) {
                setIsSeller(true);
                setActiveSection('seller');
              }
              if (parsed.shopName) setShopName(parsed.shopName);
              if (parsed.sellerPhone) setSellerPhone(parsed.sellerPhone);
              if (parsed.shopLocation) setShopLocation(parsed.shopLocation);
              if (parsed.shopImage) setShopImage(parsed.shopImage);
              if (Array.isArray(parsed.myProducts)) setMyProducts(parsed.myProducts);
              setSellerCheckLoading(false);
            }
          }
        } catch {}
      }

      // Step B: Fetch latest seller status & products from backend
      try {
        const [sellerData, prods] = await Promise.all([
          api.checkSeller(anonymousId).catch(() => null),
          api.getMyProducts(anonymousId).catch(() => []),
        ]);

        const fetchedProds = Array.isArray(prods) ? prods : [];
        setMyProducts(fetchedProds);

        if (sellerData) {
          setIsSuspended(!!sellerData.isSuspended);
          const activeSeller = (!!sellerData.isSeller && !sellerData.isSuspended) || fetchedProds.length > 0;
          setIsSeller(activeSeller);

          if (activeSeller) {
            setShopName(sellerData.shopName || '');
            setSellerPhone(sellerData.sellerPhone || '');
            setShopLocation(sellerData.shopLocation || '');
            setShopImage(sellerData.shopImage || '');
            setShopDetailsComplete(!!sellerData.shopDetailsComplete);

            setRegShopName(sellerData.shopName || '');
            setRegPhone(sellerData.sellerPhone || '');
            setRegLocation(sellerData.shopLocation || '');
            setRegShopImage(sellerData.shopImage || '');
          }

          const cacheObj = {
            isSeller: activeSeller,
            isSuspended: !!sellerData.isSuspended,
            shopName: sellerData.shopName || '',
            sellerPhone: sellerData.sellerPhone || '',
            shopLocation: sellerData.shopLocation || '',
            shopImage: sellerData.shopImage || '',
            shopDetailsComplete: !!sellerData.shopDetailsComplete,
            myProducts: fetchedProds,
          };

          memorySellerCache[anonymousId] = cacheObj;
          AsyncStorage.setItem(`cached_seller_${anonymousId}`, JSON.stringify(cacheObj)).catch(() => {});
        }
      } catch (err) {
        console.warn('Error checking seller status:', err);
      } finally {
        setSellerCheckLoading(false);
      }
    })();
  }, [anonymousId]);

  const viewedPosts = React.useRef(new Set());
  const viewabilityConfig = React.useRef({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 1000,
  }).current;

  const onViewableItemsChanged = React.useRef(({ viewableItems }: any) => {
    viewableItems.forEach((viewable: any) => {
      if (viewable.isViewable && viewable.item && viewable.item._id) {
        const id = viewable.item._id;
        if (!viewedPosts.current.has(id)) {
          viewedPosts.current.add(id);
          setPosts((prev: any) =>
            prev.map((p: any) => (p._id === id ? { ...p, views: (p.views || 0) + 1 } : p))
          );
          api.incrementView(id).catch(() => {});
        }
      }
    });
  }).current;

  const handleDelete = (id: string) => {
    setPosts((prev: any) => prev.filter((p: any) => p._id !== id));
  };

  const handleLogout = async () => {
    const doLogout = async () => {
      try {
        setLoading(true);
        await logout();
        setPosts([]);
        router.replace('/home');
      } catch (err) {
        console.error('Logout error:', err);
      } finally {
        setLoading(false);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' &&
        window.confirm('Are you sure you want to log out? This will reset to a new anonymous guest session.');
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
        { text: 'Log Out', style: 'destructive', onPress: doLogout },
      ]
    );
  };

  const pickShopImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        base64: true,
        quality: 0.7,
        allowsMultipleSelection: false,
      });
      if (!result.canceled && result.assets[0]?.base64) {
        const uri = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setRegShopImage(uri);
      }
    } catch (err) {
      console.error('Shop image picker error:', err);
    }
  };

  const handleOpenAddProduct = () => {
    if (!shopDetailsComplete || !shopLocation || !sellerPhone || !shopName) {
      const msg = 'Shop details required! Please enter your Shop Name, Location, and WhatsApp number before adding products.';
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Setup Required', msg);
      setShowSellerRegister(true);
      return;
    }
    setShowAddProduct(true);
  };

  const handleRegisterSeller = async () => {
    if (!regShopName.trim()) {
      if (Platform.OS === 'web') alert('Please enter your Shop Name');
      else Alert.alert('Required', 'Please enter your Shop Name');
      return;
    }
    if (!regPhone.trim()) {
      if (Platform.OS === 'web') alert('Please enter your WhatsApp Number');
      else Alert.alert('Required', 'Please enter your WhatsApp Number');
      return;
    }
    if (!regLocation.trim()) {
      if (Platform.OS === 'web') alert('Please enter your Shop Location / Address');
      else Alert.alert('Required', 'Please enter your Shop Location / Address');
      return;
    }
    if (!anonymousId) return;

    setRegLoading(true);
    try {
      const res = await api.registerSeller({
        anonymousId,
        shopName: regShopName.trim(),
        phone: regPhone.trim(),
        location: regLocation.trim(),
        shopImage: regShopImage || undefined,
      });

      if (res.success) {
        setIsSeller(true);
        setShopName(regShopName.trim());
        setSellerPhone(regPhone.trim());
        setShopLocation(regLocation.trim());
        if (regShopImage) setShopImage(regShopImage);
        setShopDetailsComplete(true);
        setShowSellerRegister(false);
        setActiveSection('seller');
      } else {
        const msg = res.error || 'Failed to register seller profile';
        if (Platform.OS === 'web') alert(msg);
        else Alert.alert('Notice', msg);
      }
    } catch (err) {
      console.error('Seller registration error:', err);
    } finally {
      setRegLoading(false);
    }
  };

  const pickImage = async () => {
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
        setProdImages(prev => [...prev, ...newImages].slice(0, 6));
      }
    } catch (err) {
      console.error('Image picker error:', err);
    }
  };

  const handleAddProduct = async () => {
    if (!prodName.trim()) {
      if (Platform.OS === 'web') alert('Please enter a product name');
      else Alert.alert('Required', 'Please enter a product name');
      return;
    }
    if (!prodPrice.trim() || isNaN(Number(prodPrice))) {
      if (Platform.OS === 'web') alert('Please enter a valid price');
      else Alert.alert('Required', 'Please enter a valid price');
      return;
    }
    if (!prodImages || prodImages.length === 0) {
      const msg = 'Product image is required! Please add at least 1 image to publish.';
      if (Platform.OS === 'web') alert(msg);
      else Alert.alert('Image Required', msg);
      return;
    }
    if (!anonymousId) return;

    setAddingProduct(true);
    try {
      const res = await api.addProduct({
        anonymousId,
        category: prodCategory,
        name: prodName.trim(),
        description: prodDesc.trim(),
        price: Number(prodPrice),
        images: prodImages,
      });

      if (res.success && res.product) {
        setMyProducts(prev => [res.product, ...prev]);
        setIsSeller(true);
        setActiveSection('seller');
        setProdName('');
        setProdDesc('');
        setProdPrice('');
        setProdImages([]);
        setShowAddProduct(false);

        // Notify seller about 10-min live buffer
        const liveMsg = `✅ Product added successfully!\n\nYour product "${res.product.name || 'item'}" will be live on the Aaskitt marketplace in ~10 minutes. You can track its status in "My Shop".`;
        if (Platform.OS === 'web') {
          alert(liveMsg);
        } else {
          Alert.alert('Product Added! 🎉', liveMsg);
        }
      } else {
        const msg = res.error || 'Failed to add product';
        if (Platform.OS === 'web') alert(msg);
        else Alert.alert('Error', msg);
      }
    } catch (err) {
      console.error('Add product error:', err);
    } finally {
      setAddingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!anonymousId) return;
    const doDelete = async () => {
      // Optimistic UI update: remove card instantly from UI (0ms wait)
      setMyProducts(prev => prev.filter(p => p._id !== productId));
      try {
        await api.deleteProduct(productId, anonymousId);
      } catch (err) {
        console.error('Delete product error:', err);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this product from your shop?')) doDelete();
    } else {
      Alert.alert('Delete Product', 'Are you sure you want to remove this product?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  const handleOpenEditProduct = (prod: any) => {
    setEditingProduct(prod);
    setEditProdName(prod.name || '');
    setEditProdDesc(prod.description || '');
    setEditProdPrice(prod.price != null ? String(prod.price) : '');
    setEditProdCategory(prod.category || CATEGORIES[0]);
    setEditProdImages(Array.isArray(prod.images) ? [...prod.images] : []);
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

  const handleSaveEditProduct = async () => {
    if (!editingProduct || !anonymousId) return;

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

    const prodId = editingProduct._id;
    const newName = editProdName.trim();
    const newPrice = Number(editProdPrice);
    const newDesc = editProdDesc.trim();
    const newCategory = editProdCategory;
    const newImages = editProdImages;

    const liveAt = new Date(Date.now() + 5 * 60 * 1000);

    // ── 1. INSTANT OPTIMISTIC UPDATE (0ms) ──
    setMyProducts(prev =>
      prev.map(p =>
        p._id === prodId
          ? {
              ...p,
              name: newName,
              price: newPrice,
              description: newDesc,
              category: newCategory,
              images: newImages,
              isLive: false,
              liveIn: 5,
              isEdited: true,
              liveAt,
            }
          : p
      )
    );
    setShowEditProduct(false);

    const timerMsg = '✅ Product updated!\n\nChanges will be live in 5 minutes on the marketplace.';
    if (Platform.OS === 'web') alert(timerMsg);
    else Alert.alert('Product Updated! 🎉', timerMsg);

    // ── 2. Persist update to backend ──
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
        setMyProducts(prev =>
          prev.map(p => (p._id === prodId ? { ...p, ...res.product, isEdited: true } : p))
        );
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

  const renderItem = ({ item }: { item: any }) => (
    <PostCard
      post={item}
      onDelete={handleDelete}
      expanded={expandedPostId === item._id}
      onToggleExpand={() => setExpandedPostId(expandedPostId === item._id ? null : item._id)}
    />
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <SEOHead
        title="My Profile"
        description="View and manage your Aaskitt profile, nickname, posts, and seller studio listings."
        canonicalPath="/profile"
      />
      <View style={styles.webWrapper}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
            <ChevronLeft size={24} color="#0f172a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Profile</Text>
          <View style={{ width: 40 }} />
        </View>

      <FlatList
        data={activeSection === 'posts' ? posts : []}
        keyExtractor={item => item._id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        ListHeaderComponent={
          <View style={styles.profileHeader}>
            {/* User Avatar & Info */}
            <View style={styles.avatarWrapper}>
              {nickname ? (
                <SafeAvatar name={nickname} size={84} />
              ) : (
                <View style={styles.anonAvatar}>
                  <ShoppingBag size={32} color="#94a3b8" />
                </View>
              )}
            </View>

            <Text style={styles.nickname}>
              {nickname || (isGoogleLinked ? 'No Nickname Set' : 'Anonymous Guest')}
            </Text>
            <Text style={styles.joinedAt}>Member since {joinedAt || 'Recently'}</Text>

            {/* Profile Action Buttons */}
            <View style={styles.btnRow}>
              {nickname ? (
                <>
                  <TouchableOpacity
                    style={styles.actionPillBtn}
                    onPress={() => {
                      setModalStep('nickname');
                      setShowNameModal(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.actionPillText}>Change Name</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
                    <Text style={styles.logoutText}>Log Out</Text>
                  </TouchableOpacity>
                </>
              ) : isGoogleLinked ? (
                <>
                  <TouchableOpacity
                    style={styles.primaryPillBtn}
                    onPress={() => {
                      setModalStep('nickname');
                      setShowNameModal(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryPillText}>Set Nickname</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
                    <Text style={styles.logoutText}>Log Out</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={styles.googleProfileBtn}
                  onPress={() => requireName(() => {})}
                  activeOpacity={0.85}
                >
                  <GoogleIcon size={18} />
                  <Text style={styles.googleProfileBtnText}>Continue with Google</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Seller Studio Showcase Card */}
            {isSuspended ? (
              <View style={styles.sellerSuspendedCard}>
                <View style={styles.sellerSuspendedIconCircle}>
                  <ShieldAlert size={24} color="#ef4444" />
                </View>
                <View style={styles.sellerSuspendedContent}>
                  <Text style={styles.sellerSuspendedTitle}>Seller Privileges Suspended</Text>
                  <Text style={styles.sellerSuspendedDesc}>
                    Your seller account and store have been suspended by the administrator. All listed products have been removed and opening another store is disabled.
                  </Text>
                </View>
              </View>
            ) : sellerCheckLoading && !isSeller ? (
              <View style={[styles.sellerPromoCard, { minHeight: 90, justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="small" color="#4f46e5" />
              </View>
            ) : !isSeller ? (
              <View style={styles.sellerPromoCard}>
                <View style={styles.sellerPromoIconCircle}>
                  <Store size={24} color="#4f46e5" />
                </View>
                <View style={styles.sellerPromoContent}>
                  <Text style={styles.sellerPromoTitle}>Start Selling on Aaskitt</Text>
                  <Text style={styles.sellerPromoDesc}>
                    List fashion, groceries, gadgets & more. Direct orders on WhatsApp with 0% fee!
                  </Text>
                  <TouchableOpacity
                    style={styles.sellerPromoBtn}
                    activeOpacity={0.88}
                    onPress={() => {
                      requireGoogle(() => setShowSellerRegister(true));
                    }}
                  >
                    <Text style={styles.sellerPromoBtnText}>Become a Seller</Text>
                    <ArrowRight size={16} color="#ffffff" strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.sellerDashboardCard}>
                <View style={styles.sellerDashTop}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', flex: 1 }}>
                    {shopImage ? (
                      <Image source={{ uri: shopImage }} style={styles.dashShopImage} resizeMode="cover" />
                    ) : (
                      <View style={styles.dashShopImagePlaceholder}>
                        <Store size={22} color="#4f46e5" />
                      </View>
                    )}
                    <View style={styles.sellerDashInfo}>
                      <View style={styles.shopNameRow}>
                        <Text style={styles.dashShopName}>{shopName}</Text>
                        <CheckCircle2 size={16} color="#16a34a" fill="#dcfce7" />
                      </View>
                      {shopLocation ? (
                        <View style={styles.dashLocationRow}>
                          <MapPin size={12} color="#ef4444" />
                          <Text style={styles.dashLocationText} numberOfLines={1}>{shopLocation}</Text>
                        </View>
                      ) : null}
                      <View style={styles.dashPhoneRow}>
                        <Phone size={12} color="#64748b" />
                        <Text style={styles.dashPhoneText}>{sellerPhone || 'WhatsApp Connected'}</Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.sellerStatusBadge}>
                    <Text style={styles.sellerStatusText}>Active Seller</Text>
                  </View>
                </View>

                {/* Seller Quick Action Buttons */}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    style={[styles.dashAddBtn, { flex: 1 }]}
                    activeOpacity={0.88}
                    onPress={handleOpenAddProduct}
                  >
                    <Plus size={18} color="#ffffff" strokeWidth={2.5} />
                    <Text style={styles.dashAddBtnText}>Add Product</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.dashEditBtn}
                    activeOpacity={0.85}
                    onPress={() => setShowSellerRegister(true)}
                  >
                    <Edit3 size={16} color="#4f46e5" />
                    <Text style={styles.dashEditBtnText}>Edit Shop</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Profile Section Tabs */}
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabBtn, activeSection === 'posts' && styles.tabBtnActive]}
                onPress={() => setActiveSection('posts')}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabBtnText, activeSection === 'posts' && styles.tabBtnTextActive]}>
                  My Posts
                </Text>
              </TouchableOpacity>

              {isSeller && (
                <TouchableOpacity
                  style={[styles.tabBtn, activeSection === 'seller' && styles.tabBtnActive]}
                  onPress={() => setActiveSection('seller')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tabBtnText, activeSection === 'seller' && styles.tabBtnTextActive]}>
                    My Shop ({myProducts.length})
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Seller Panel: My Products List */}
            {activeSection === 'seller' && isSeller && (
              <View style={styles.myProductsSection}>
                {myProducts.length === 0 ? (
                  <View style={styles.emptyProductsWrap}>
                    <Package size={44} color="#cbd5e1" />
                    <Text style={styles.emptyProductsTitle}>No products listed yet</Text>
                    <Text style={styles.emptyProductsSub}>
                      Tap "Add Product" above to publish your first listing to the home feed.
                    </Text>
                  </View>
                ) : (
                  myProducts.map(prod => (
                    <View key={prod._id} style={styles.productRowCard}>
                      {prod.images && prod.images.length > 0 ? (
                        <Image source={{ uri: prod.images[0] }} style={styles.productRowImg} resizeMode="contain" />
                      ) : (
                        <View style={styles.productRowPlaceholder}>
                          <Package size={22} color="#94a3b8" />
                        </View>
                      )}

                      <View style={styles.productRowDetails}>
                        <Text style={styles.productRowName} numberOfLines={1}>
                          {prod.name}
                        </Text>
                        <Text style={styles.productRowPrice}>
                          ₹{prod.price?.toLocaleString('en-IN')}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View style={styles.productRowCategoryChip}>
                            <Text style={styles.productRowCategoryText}>{prod.category}</Text>
                          </View>
                          {prod.isLive === false || (prod.liveAt && new Date(prod.liveAt) > new Date()) ? (
                            <View style={{ backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
                              <Text style={{ fontSize: 10, fontWeight: '700', color: '#b45309' }}>
                                🕐 {prod.isEdited ? 'Changes live in' : 'Live in'}{' '}
                                {prod.liveIn != null && prod.liveIn > 0
                                  ? `${prod.liveIn} min`
                                  : prod.liveAt
                                  ? `${Math.max(1, Math.ceil((new Date(prod.liveAt).getTime() - Date.now()) / 60000))} min`
                                  : '5 min'}
                              </Text>
                            </View>
                          ) : (
                            <View style={{ backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
                              <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803d' }}>● Live</Text>
                            </View>
                          )}
                        </View>
                      </View>

                      {/* Row Action Buttons: Edit & Delete */}
                      <View style={styles.productRowActions}>
                        <TouchableOpacity
                          style={styles.editRowBtn}
                          onPress={() => handleOpenEditProduct(prod)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          activeOpacity={0.8}
                        >
                          <Edit3 size={16} color="#2563eb" />
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.deleteRowBtn}
                          onPress={() => handleDeleteProduct(prod._id)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          activeOpacity={0.8}
                        >
                          <Trash2 size={16} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          activeSection === 'posts' ? (
            loading ? (
              <ActivityIndicator size="small" color="#0f172a" style={{ marginTop: 40 }} />
            ) : (
              <Text style={styles.emptyText}>You haven't posted in the community yet.</Text>
            )
          ) : null
        }
      />
    </View>

      {/* Seller Registration / Edit Shop Details Modal */}
      <Modal visible={showSellerRegister} animationType="fade" transparent onRequestClose={() => setShowSellerRegister(false)}>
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
                  <Store size={22} color="#4f46e5" />
                  <Text style={styles.modalTitle}>
                    {isSeller ? 'Edit Shop Profile' : 'Shop Details (Step 2/2)'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShowSellerRegister(false)} style={styles.modalCloseBtn}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalSub}>
                Enter your shop details, location, and WhatsApp number. Buyers will contact you directly on WhatsApp!
              </Text>

              {/* Cover / Shop Photo Picker (Optional) */}
              <Text style={styles.inputLabel}>Shop Photo / Logo (Optional)</Text>
              <View style={styles.shopPhotoRow}>
                {regShopImage ? (
                  <View style={styles.shopPhotoPreviewWrap}>
                    <Image source={{ uri: regShopImage }} style={styles.shopPhotoPreview} resizeMode="cover" />
                    <TouchableOpacity
                      style={styles.imgRemoveCircle}
                      onPress={() => setRegShopImage('')}
                    >
                      <X size={12} color="#ffffff" strokeWidth={3} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.addShopPhotoBtn} onPress={pickShopImage} activeOpacity={0.8}>
                    <Camera size={20} color="#4f46e5" />
                    <Text style={styles.addShopPhotoText}>Upload Shop Photo</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.inputLabel}>Shop or Business Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Royal Fashion Store, City Grocery..."
                placeholderTextColor="#94a3b8"
                value={regShopName}
                onChangeText={setRegShopName}
              />

              <Text style={styles.inputLabel}>WhatsApp Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 919876543210 (with country code)"
                placeholderTextColor="#94a3b8"
                value={regPhone}
                onChangeText={setRegPhone}
                keyboardType="phone-pad"
              />

              <Text style={styles.inputLabel}>Shop Location / Address *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Connaught Place, New Delhi"
                placeholderTextColor="#94a3b8"
                value={regLocation}
                onChangeText={setRegLocation}
              />

              <TouchableOpacity
                style={styles.modalPrimaryBtn}
                onPress={handleRegisterSeller}
                disabled={regLoading}
                activeOpacity={0.88}
              >
                {regLoading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.modalPrimaryBtnText}>
                    {isSeller ? 'Save Shop Profile' : 'Complete Setup & Start Selling'}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Product Modal */}
      <Modal visible={showAddProduct} animationType="fade" transparent onRequestClose={() => setShowAddProduct(false)}>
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
                  <Plus size={22} color="#4f46e5" />
                  <Text style={styles.modalTitle}>Add New Product</Text>
                </View>
                <TouchableOpacity onPress={() => setShowAddProduct(false)} style={styles.modalCloseBtn}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              {/* Category Chips Selector */}
              <Text style={styles.inputLabel}>Select Category *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryChipsRow}>
                {CATEGORIES.map(cat => {
                  const isSelected = prodCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChip, isSelected && styles.catChipActive]}
                      onPress={() => setProdCategory(cat)}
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
                value={prodName}
                onChangeText={setProdName}
              />

              <Text style={styles.inputLabel}>Price in INR (₹) *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 699"
                placeholderTextColor="#94a3b8"
                value={prodPrice}
                onChangeText={setProdPrice}
                keyboardType="numeric"
              />

              <Text style={styles.inputLabel}>Description (Optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe fabric, size, highlights, condition..."
                placeholderTextColor="#94a3b8"
                value={prodDesc}
                onChangeText={setProdDesc}
                multiline
                numberOfLines={3}
              />

              {/* Photos Row */}
              <Text style={styles.inputLabel}>Product Photos (Up to 6) *</Text>
              <View style={styles.photoPickerRow}>
                {prodImages.map((img, i) => (
                  <View key={i} style={styles.imgThumbContainer}>
                    <Image source={{ uri: img }} style={styles.imgThumb} />
                    <TouchableOpacity
                      style={styles.imgRemoveCircle}
                      onPress={() => setProdImages(prev => prev.filter((_, idx) => idx !== i))}
                    >
                      <X size={12} color="#ffffff" strokeWidth={3} />
                    </TouchableOpacity>
                  </View>
                ))}

                {prodImages.length < 6 && (
                  <TouchableOpacity style={styles.addPhotoBox} onPress={pickImage} activeOpacity={0.8}>
                    <Plus size={24} color="#64748b" />
                    <Text style={styles.addPhotoText}>Add Photos</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.modalPrimaryBtn}
                onPress={handleAddProduct}
                disabled={addingProduct}
                activeOpacity={0.88}
              >
                {addingProduct ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.modalPrimaryBtnText}>Publish Product</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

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
                onPress={handleSaveEditProduct}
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

      <BottomNavBar
        activeTab="profile"
        onHomePress={() => router.push('/shop')}
        onCommunityPress={() => router.push('/community')}
        onChatsPress={() => router.push('/chats')}
        onProfilePress={() => {}}
      />
    </SafeAreaView>
  );
}

const WEB_PROFILE_MAX_WIDTH = 720;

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
    maxWidth: WEB_PROFILE_MAX_WIDTH,
    backgroundColor: '#ffffff',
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    width: '100%',
  },
  backBtn: {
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

  listContent: {
    paddingBottom: 130,
    width: '100%',
  },
  profileHeader: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
  },
  avatarWrapper: {
    marginBottom: 12,
  },
  anonAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nickname: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.5,
  },
  joinedAt: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 14,
  },

  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  actionPillBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
  },
  actionPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  primaryPillBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#0f172a',
    borderRadius: 20,
  },
  primaryPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  logoutBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#fef2f2',
    borderRadius: 20,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ef4444',
  },
  googleProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 22,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  googleProfileBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },

  // Seller Suspended Card
  sellerSuspendedCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    gap: 14,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  sellerSuspendedIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sellerSuspendedContent: {
    flex: 1,
  },
  sellerSuspendedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#991b1b',
    marginBottom: 3,
  },
  sellerSuspendedDesc: {
    fontSize: 12,
    color: '#b91c1c',
    lineHeight: 17,
  },

  // Seller Studio Showcase Promo
  sellerPromoCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eef2ff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    gap: 14,
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  sellerPromoIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sellerPromoContent: {
    flex: 1,
  },
  sellerPromoTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1e1b4b',
    marginBottom: 2,
  },
  sellerPromoDesc: {
    fontSize: 12,
    color: '#4338ca',
    lineHeight: 17,
    marginBottom: 10,
  },
  sellerPromoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#4f46e5',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  sellerPromoBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },

  // Seller Dashboard Box
  sellerDashboardCard: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 24,
  },
  dashShopImage: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  dashShopImagePlaceholder: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#eef2ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  sellerDashTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  sellerDashInfo: {
    gap: 2,
    flex: 1,
  },
  shopNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dashShopName: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0f172a',
  },
  dashLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dashLocationText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  dashPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  dashPhoneText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  sellerStatusBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sellerStatusText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803d',
  },
  dashAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#4f46e5',
    borderRadius: 14,
    paddingVertical: 12,
  },
  dashAddBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  dashEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e0e7ff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dashEditBtnText: {
    color: '#4f46e5',
    fontSize: 13,
    fontWeight: '800',
  },
  shopPhotoRow: {
    marginTop: 6,
    marginBottom: 4,
  },
  shopPhotoPreviewWrap: {
    position: 'relative',
    alignSelf: 'flex-start',
  },
  shopPhotoPreview: {
    width: 90,
    height: 70,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  addShopPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#eef2ff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#c7d2fe',
    borderStyle: 'dashed',
    alignSelf: 'flex-start',
  },
  addShopPhotoText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4f46e5',
  },

  // Tab Switcher
  tabRow: {
    flexDirection: 'row',
    width: '100%',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: '#0f172a',
  },
  tabBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94a3b8',
  },
  tabBtnTextActive: {
    color: '#0f172a',
  },

  // My Products List
  myProductsSection: {
    width: '100%',
    gap: 12,
  },
  emptyProductsWrap: {
    alignItems: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  emptyProductsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptyProductsSub: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 20,
  },
  productRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  productRowImg: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
  },
  productRowPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productRowDetails: {
    flex: 1,
  },
  productRowName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  productRowPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#4f46e5',
    marginTop: 2,
  },
  productRowCategoryChip: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  productRowCategoryText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },
  productRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editRowBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  deleteRowBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fee2e2',
  },

  emptyText: {
    textAlign: 'center',
    color: '#94a3b8',
    marginTop: 40,
    fontSize: 14,
    fontWeight: '600',
  },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 20,
    width: '92%',
    maxWidth: 440,
    maxHeight: Platform.OS === 'web' ? ('88vh' as any) : '88%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.2,
        shadowRadius: 28,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0f172a',
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSub: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 17,
    marginBottom: 12,
  },

  inputLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 5,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },

  categoryChipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  catChipActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  catChipTextActive: {
    color: '#ffffff',
  },

  photoPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  imgThumbContainer: {
    position: 'relative',
  },
  imgThumb: {
    width: 68,
    height: 68,
    borderRadius: 12,
  },
  imgRemoveCircle: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addPhotoBox: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  addPhotoText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },

  modalPrimaryBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 4,
  },
  modalPrimaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
