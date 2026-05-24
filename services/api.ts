import { API_URL } from '../constants/config';

export const api = {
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

  getNearbyPosts: async (lat?: number, lng?: number) => {
    let url = `${API_URL}/posts/nearby`;
    if (lat && lng) {
      url += `?lat=${lat}&lng=${lng}`;
    }
    const res = await fetch(url);
    return res.json();
  },

  createPost: async (data: { anonymousId: string, nickname: string, content: string, latitude: number, longitude: number }) => {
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
  }
};
