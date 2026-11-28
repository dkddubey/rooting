import { User, Member, MemberMatchItem, UserConnectionItem, KinshipDetails, RelationshipRequestItem } from '../types/index.js';

const API_BASE = '/api';

function getHeaders(): HeadersInit {
  const token = localStorage.getItem('rootsconnect_token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function parseResponse<T = any>(res: Response, fallbackErrorMsg = 'Request failed'): Promise<T> {
  const text = await res.text();
  let data: any = null;

  if (text && text.trim().length > 0) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errorMsg =
      data?.error ||
      data?.message ||
      (typeof data === 'string' && data.length < 200 ? data : null) ||
      `${fallbackErrorMsg} (HTTP ${res.status})`;
    throw new Error(errorMsg);
  }

  return (data ?? {}) as T;
}

export const api = {
  // Auth & Profile
  async login(email: string, password: string) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return parseResponse(res, 'Login failed');
  },

  async register(data: { email: string; password: string; name: string; bio?: string; originPlaces?: string[]; gender?: string; birthYear?: number }) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return parseResponse(res, 'Registration failed');
  },

  async checkEmail(email: string): Promise<{ exists: boolean }> {
    const res = await fetch(`${API_BASE}/auth/check-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return parseResponse(res, 'Failed to check email');
  },

  async resetPassword(email: string, newPassword: string) {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, newPassword })
    });
    return parseResponse(res, 'Password reset failed');
  },

  async getMe(): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: getHeaders() });
    return parseResponse<User>(res, 'Failed to load user profile');
  },

  async updateProfile(data: {
    name?: string;
    bio?: string;
    originPlaces?: string[];
    avatarUrl?: string;
    fatherId?: string | null;
    motherId?: string | null;
    spouseId?: string | null;
  }): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    return parseResponse<User>(res, 'Failed to update profile');
  },

  async getDemoUsers(): Promise<Array<{ id: string; name: string; email: string; bio: string; originPlaces?: string[] }>> {
    const res = await fetch(`${API_BASE}/auth/demo-users`);
    return parseResponse(res, 'Failed to retrieve users');
  },

  async switchDemo(email: string) {
    const res = await fetch(`${API_BASE}/auth/switch-demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return parseResponse(res, 'Failed to switch user');
  },

  // Members & Family Trees
  async getMyMembers(): Promise<Member[]> {
    const res = await fetch(`${API_BASE}/members`, { headers: getHeaders() });
    return parseResponse<Member[]>(res, 'Failed to load family members');
  },

  async getTreeGraph(userId?: string): Promise<{ nodes: Array<{ id: string; data: Member }>; edges: any[]; canEditTree?: boolean }> {
    const url = userId ? `${API_BASE}/members/tree?userId=${userId}` : `${API_BASE}/members/tree`;
    const res = await fetch(url, { headers: getHeaders() });
    return parseResponse(res, 'Failed to load family tree');
  },

  async createMember(data: Partial<Member>): Promise<Member> {
    const res = await fetch(`${API_BASE}/members`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    return parseResponse<Member>(res, 'Failed to create member');
  },

  async updateMember(id: string, data: Partial<Member>): Promise<Member> {
    const res = await fetch(`${API_BASE}/members/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    return parseResponse<Member>(res, 'Failed to update member');
  },

  async linkMemberUser(memberId: string, payload: { email?: string; userId?: string }): Promise<Member> {
    const res = await fetch(`${API_BASE}/members/${memberId}/link-user`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    return parseResponse<Member>(res, 'Failed to link user to member');
  },

  async deleteMember(id: string) {
    const res = await fetch(`${API_BASE}/members/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return parseResponse(res, 'Failed to delete member');
  },

  // Matches
  async getMatches(): Promise<MemberMatchItem[]> {
    const res = await fetch(`${API_BASE}/matches`, { headers: getHeaders() });
    return parseResponse<MemberMatchItem[]>(res, 'Failed to load matches');
  },

  async acceptMatch(id: string) {
    const res = await fetch(`${API_BASE}/matches/${id}/accept`, {
      method: 'POST',
      headers: getHeaders()
    });
    return parseResponse(res, 'Failed to accept match');
  },

  async dismissMatch(id: string) {
    const res = await fetch(`${API_BASE}/matches/${id}/dismiss`, {
      method: 'POST',
      headers: getHeaders()
    });
    return parseResponse(res, 'Failed to dismiss match');
  },

  async triggerScan() {
    const res = await fetch(`${API_BASE}/matches/scan`, {
      method: 'POST',
      headers: getHeaders()
    });
    return parseResponse(res, 'Failed to run match scan');
  },

  // Connections & Kinship
  async getConnections(): Promise<UserConnectionItem[]> {
    const res = await fetch(`${API_BASE}/connections`, { headers: getHeaders() });
    return parseResponse<UserConnectionItem[]>(res, 'Failed to load connections');
  },

  async sendConnectionRequest(receiverId: string, connectionType: 'FAMILY' | 'FRIEND' = 'FAMILY', notes?: string) {
    const res = await fetch(`${API_BASE}/connections/request`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ receiverId, connectionType, notes })
    });
    return parseResponse(res, 'Failed to send connection request');
  },

  async respondConnection(id: string, status: 'ACCEPTED' | 'REJECTED') {
    const res = await fetch(`${API_BASE}/connections/respond/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ status })
    });
    return parseResponse(res, 'Failed to respond to connection request');
  },

  async updateConnectionEditPermission(id: string, allowEdit: boolean): Promise<{ id: string; canEditOther: boolean; otherCanEditMe: boolean }> {
    const res = await fetch(`${API_BASE}/connections/${id}/edit-permission`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ allowEdit })
    });
    return parseResponse(res, 'Failed to update edit permission');
  },

  async deleteConnection(id: string) {
    const res = await fetch(`${API_BASE}/connections/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return parseResponse(res, 'Failed to remove connection');
  },

  async getKinship(otherUserId: string): Promise<KinshipDetails> {
    const res = await fetch(`${API_BASE}/connections/kinship/${otherUserId}`, {
      headers: getHeaders()
    });
    return parseResponse<KinshipDetails>(res, 'Failed to compute kinship');
  },

  async getRelationshipRequests(): Promise<RelationshipRequestItem[]> {
    const res = await fetch(`${API_BASE}/connections/relationships`, { headers: getHeaders() });
    return parseResponse<RelationshipRequestItem[]>(res, 'Failed to load relationship requests');
  },

  async sendRelationshipRequest(receiverId: string, role: 'SPOUSE' | 'FATHER' | 'MOTHER', targetMemberId?: string) {
    const res = await fetch(`${API_BASE}/connections/relationships`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ receiverId, role, targetMemberId })
    });
    return parseResponse(res, 'Failed to send relationship request');
  },

  async respondRelationshipRequest(id: string, status: 'ACCEPTED' | 'REJECTED') {
    const res = await fetch(`${API_BASE}/connections/relationships/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ status })
    });
    return parseResponse(res, 'Failed to respond to relationship request');
  },

  // Seed Reset
  async resetSeed() {
    const res = await fetch(`${API_BASE}/seed/reset-seed`, { method: 'POST' });
    return parseResponse(res, 'Failed to reset seed');
  }
};
