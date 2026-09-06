import { API_URL } from '../constants/config';

export const api = {
  loginWithGoogle: async (data: {
    email: string;
    googleId?: string;
    name?: string;
    photoUrl?: string;
    currentAnonymousId?: string;
  }) => {
    const res = await fetch(`${API_URL}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  updateNickname: async (anonymousId: string, newNickname: string) => {
    const res = await fetch(`${API_URL}/auth/nickname`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anonymousId, newNickname }),
    });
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
};
