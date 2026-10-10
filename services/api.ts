import { API_URL } from '../constants/config';

const fetchWithTimeout = async (url: string, options: RequestInit = {}, timeoutMs = 15000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
};

export const productMemoryCache = new Map<string, any>();
export const categoryCacheFromHome = new Map<string, any[]>();

export const api = {
  googleAuth: async (data: { idToken?: string; googleUser?: any; currentAnonymousId?: string; currentNickname?: string }) => {
    const res = await fetch(`${API_URL}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  getMe: async (anonymousId: string) => {
    const res = await fetch(`${API_URL}/auth/me/${anonymousId}`);
    return res.json();
  },

  registerAnonymous: async (anonymousId: string, requestedNickname: string) => {
    const res = await fetch(`${API_URL}/auth/anonymous`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId, requestedNickname })
    });
    return res.json();
  },
  
  ping: async (anonymousId: string) => {
    return fetch(`${API_URL}/auth/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId })
    });
  },

  savePushToken: async (anonymousId: string, pushToken: string) => {
    return fetch(`${API_URL}/notifications/push-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId, pushToken })
    });
  },

  getNearbyPosts: async (lat?: number, lng?: number, category?: string, subCategory?: string) => {
    let url = `${API_URL}/posts/nearby?`;
    if (lat && lng) url += `lat=${lat}&lng=${lng}&`;
    if (category && category !== 'all') url += `category=${category}&`;
    if (subCategory) url += `subCategory=${subCategory}&`;
    
    const res = await fetch(url);
    return res.json();
  },

  getCommunityFeed: async () => {
    const res = await fetch(`${API_URL}/community/feed/all`);
    return res.json();
  },

  getUserPosts: async (anonymousId: string) => {
    const res = await fetch(`${API_URL}/posts/user/${anonymousId}`);
    return res.json();
  },

  getPost: async (postId: string) => {
    const res = await fetch(`${API_URL}/posts/${postId}`);
    return res.json();
  },

  createPost: async (data: { anonymousId: string, nickname: string, content: string, latitude: number, longitude: number, locationName?: string }) => {
    const res = await fetch(`${API_URL}/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  incrementView: async (postId: string) => {
    return fetch(`${API_URL}/posts/${postId}/view`, { method: 'PUT' });
  },

  getComments: async (postId: string) => {
    const res = await fetch(`${API_URL}/posts/${postId}/comments`);
    return res.json();
  },

  addComment: async (postId: string, data: { anonymousId: string, nickname: string, text: string, parentCommentId: string | null }) => {
    const res = await fetch(`${API_URL}/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  deletePost: async (postId: string, anonymousId: string) => {
    return fetch(`${API_URL}/posts/${postId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId })
    });
  },

  editPost: async (postId: string, anonymousId: string, content: string) => {
    const res = await fetch(`${API_URL}/posts/${postId}/edit`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId, content }),
    });
    return res.json();
  },

  reportPost: async (postId: string) => {
    return fetch(`${API_URL}/posts/${postId}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
  },

  // ─── Chat ────────────────────────────────────────────────────────────────
  sendChatRequest: async (data: {
    fromAnonymousId: string; fromNickname: string;
    toAnonymousId: string; toNickname: string;
    postId: string; firstMessage: string;
  }) => {
    const res = await fetch(`${API_URL}/chats/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  getUnreadCount: async (anonymousId: string) => {
    const res = await fetch(`${API_URL}/chats/unread/${anonymousId}`);
    return res.json();
  },

  getChatRequests: async (anonymousId: string) => {
    const res = await fetch(`${API_URL}/chats/requests/${anonymousId}`);
    return res.json();
  },

  acceptChatRequest: async (requestId: string) => {
    const res = await fetch(`${API_URL}/chats/request/${requestId}/accept`, { method: 'PUT' });
    return res.json();
  },

  declineChatRequest: async (requestId: string) => {
    const res = await fetch(`${API_URL}/chats/request/${requestId}/decline`, { method: 'PUT' });
    return res.json();
  },

  getMyChats: async (anonymousId: string) => {
    const res = await fetch(`${API_URL}/chats/${anonymousId}`);
    return res.json();
  },

  getChatMessages: async (chatId: string, anonymousId: string) => {
    const res = await fetch(`${API_URL}/chats/${chatId}/messages?anonymousId=${anonymousId}`);
    return res.json();
  },

  deleteChat: async (chatId: string, anonymousId: string) => {
    const res = await fetch(`${API_URL}/chats/${chatId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId })
    });
    return res.json();
  },

  deleteMessage: async (chatId: string, messageId: string, anonymousId: string, imageUrl?: string) => {
    const res = await fetch(`${API_URL}/chats/${chatId}/messages/${messageId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId, imageUrl })
    });
    return res.json();
  },

  sendMessage: async (chatId: string, data: { fromAnonymousId: string; text: string; images?: string[]; documents?: { base64: string, name: string }[] }) => {
    const res = await fetch(`${API_URL}/chats/${chatId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },



  getNotificationsUnreadCount: async (anonymousId: string) => {
    const res = await fetch(`${API_URL}/notifications/${anonymousId}/unread-count`);
    return res.json();
  },

  saveInterests: async (anonymousId: string, interests: string[]) => {
    const res = await fetch(`${API_URL}/auth/interests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId, interests })
    });
    return res.json();
  },

  // ─── Products / E-Commerce ─────────────────────────────────────────────────
  getProductCategories: async () => {
    const res = await fetchWithTimeout(`${API_URL}/products/categories`);
    return res.json();
  },

  getHomeFeed: async (isRefresh = false) => {
    const url = `${API_URL}/products/home${isRefresh ? '?refresh=true' : ''}`;
    const res = await fetchWithTimeout(url);
    const data = await res.json();
    if (Array.isArray(data)) {
      data.forEach((section: any) => {
        if (section && Array.isArray(section.products)) {
          // Pre-populate category cache from home feed data (instant "See All")
          const catKey = (section.key || '').toLowerCase().trim();
          if (catKey && section.products.length > 0) {
            categoryCacheFromHome.set(catKey, section.products);
          }
          section.products.forEach((p: any) => {
            if (p && p._id) productMemoryCache.set(p._id, p);
          });
        }
      });
    }
    return data;
  },

  getProductsByCategory: async (category: string, skip = 0, limit = 20) => {
    const res = await fetchWithTimeout(`${API_URL}/products/category/${category}?skip=${skip}&limit=${limit}`);
    const data = await res.json();
    if (data && Array.isArray(data.products)) {
      data.products.forEach((p: any) => {
        if (p && p._id) productMemoryCache.set(p._id, p);
      });
      // Update category cache with fresh server data
      const catKey = category.toLowerCase().trim();
      if (data.products.length > 0) {
        categoryCacheFromHome.set(catKey, data.products);
      }
    }
    return data;
  },

  getProduct: async (productId: string, forceFresh = false) => {
    if (!forceFresh && productMemoryCache.has(productId)) {
      return productMemoryCache.get(productId);
    }
    try {
      const res = await fetchWithTimeout(`${API_URL}/products/${productId}`);
      const data = await res.json();
      if (data && data._id) {
        productMemoryCache.set(data._id, data);
        return data;
      }
    } catch (e) {
      console.warn('Error fetching fresh product:', e);
    }
    return productMemoryCache.get(productId) || null;
  },

  // ─── Seller ────────────────────────────────────────────────────────────────
  checkSeller: async (anonymousId: string) => {
    const res = await fetchWithTimeout(`${API_URL}/products/seller/check/${anonymousId}`);
    return res.json();
  },

  registerSeller: async (data: { anonymousId: string; shopName: string; phone?: string; location?: string; shopImage?: string }) => {
    const res = await fetch(`${API_URL}/products/seller/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  addProduct: async (data: { anonymousId: string; category: string; name: string; description: string; price: number; images: string[] }) => {
    const res = await fetch(`${API_URL}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  getMyProducts: async (anonymousId: string) => {
    const res = await fetchWithTimeout(`${API_URL}/products/seller/my/${anonymousId}`);
    const data = await res.json();
    if (Array.isArray(data)) {
      // Cache each product for detail page instant view
      data.forEach((p: any) => {
        if (p && p._id) productMemoryCache.set(p._id, p);
      });
    }
    return data;
  },

  updateProduct: async (productId: string, data: { anonymousId: string; name?: string; description?: string; price?: number; category?: string; images?: string[] }) => {
    const res = await fetch(`${API_URL}/products/${productId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (result && result.product && result.product._id) {
      productMemoryCache.set(result.product._id, result.product);
    }
    return result;
  },

  deleteProduct: async (productId: string, anonymousId: string) => {
    const res = await fetch(`${API_URL}/products/${productId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId }),
    });
    return res.json();
  },
};
