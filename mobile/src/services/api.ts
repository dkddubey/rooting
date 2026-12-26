import { Platform, NativeModules } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, Member, UserConnectionItem, RelationshipRequestItem, KinshipDetails } from '../types';

const TOKEN_KEY = 'rootsconnect_token';

function extractHost(uri?: string | null): string | null {
  if (!uri) return null;
  const cleaned = uri.replace(/^[a-zA-Z]+:\/\//, '');
  const host = cleaned.split('/')[0]?.split(':')[0];
  return host || null;
}

function resolveDefaultApiBase(): string {
  const hostUri = Constants.expoConfig?.hostUri || Constants.experienceUrl;
  const sourceCode = NativeModules?.SourceCode;
  const scriptURL: string | undefined =
    typeof sourceCode?.getConstants === 'function'
      ? sourceCode.getConstants()?.scriptURL
      : sourceCode?.scriptURL;

  const host = extractHost(hostUri) || extractHost(scriptURL);
  if (
    host &&
    host !== 'localhost' &&
    host !== '127.0.0.1' &&
    !host.endsWith('.exp.direct') &&
    !host.endsWith('.expo.dev')
  ) {
    return `http://${host}:4000/api`;
  }

  return Platform.OS === 'android'
    ? 'http://10.0.2.2:4000/api'
    : 'http://localhost:4000/api';
}

export const API_BASE = process.env.EXPO_PUBLIC_API_URL || resolveDefaultApiBase();

async function getHeaders(): Promise<Record<string, string>> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function parseResponse<T = any>(res: Response, fallback = 'Request failed'): Promise<T> {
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
    throw new Error(data?.error || data?.message || `${fallback} (HTTP ${res.status})`);
  }
  return (data ?? {}) as T;
}

export const mobileApi = {
  async checkEmail(email: string): Promise<{ exists: boolean }> {
    const res = await fetch(`${API_BASE}/auth/check-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return parseResponse(res, 'Failed to check email');
  },

  async login(email: string, password: string) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return parseResponse<{ token: string; user: User }>(res, 'Login failed');
  },

  async register(data: { email: string; password: string; name: string; gender?: string; details?: string }) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return parseResponse<{ token: string; user: User }>(res, 'Registration failed');
  },

  async getMe(): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: await getHeaders() });
    return parseResponse<User>(res, 'Failed to load profile');
  },

  async updateProfile(data: Partial<Member> & { name?: string }): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: await getHeaders(),
      body: JSON.stringify(data)
    });
    return parseResponse<User>(res, 'Failed to update profile');
  },

  async getMyMembers(): Promise<Member[]> {
    const res = await fetch(`${API_BASE}/members`, { headers: await getHeaders() });
    return parseResponse<Member[]>(res, 'Failed to load members');
  },

  async getTreeGraph(userId?: string): Promise<{ nodes: Array<{ id: string; data: Member }>; edges: any[]; canEditTree?: boolean }> {
    const url = userId ? `${API_BASE}/members/tree?userId=${userId}` : `${API_BASE}/members/tree`;
    const res = await fetch(url, { headers: await getHeaders() });
    return parseResponse(res, 'Failed to load family tree');
  },

  async createMember(data: Partial<Member>): Promise<Member> {
    const res = await fetch(`${API_BASE}/members`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify(data)
    });
    return parseResponse<Member>(res, 'Failed to create member');
  },

  async updateMember(id: string, data: Partial<Member>): Promise<Member> {
    const res = await fetch(`${API_BASE}/members/${id}`, {
      method: 'PUT',
      headers: await getHeaders(),
      body: JSON.stringify(data)
    });
    return parseResponse<Member>(res, 'Failed to update member');
  },

  async deleteMember(id: string) {
    const res = await fetch(`${API_BASE}/members/${id}`, {
      method: 'DELETE',
      headers: await getHeaders()
    });
    return parseResponse(res, 'Failed to delete member');
  },

  async linkMemberUser(memberId: string, email: string): Promise<Member> {
    const res = await fetch(`${API_BASE}/members/${memberId}/link-user`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ email })
    });
    return parseResponse<Member>(res, 'Failed to link user');
  },

  async getConnections(): Promise<UserConnectionItem[]> {
    const res = await fetch(`${API_BASE}/connections`, { headers: await getHeaders() });
    return parseResponse<UserConnectionItem[]>(res, 'Failed to load connections');
  },

  async getAllUsers(): Promise<
    Array<{
      id: string;
      name: string;
      email: string;
      originPlaces?: string[];
      details?: string | null;
      fatherName?: string | null;
      motherName?: string | null;
    }>
  > {
    const res = await fetch(`${API_BASE}/auth/demo-users`);
    return parseResponse(res, 'Failed to load users');
  },

  async sendConnectionRequest(receiverId: string, connectionType: 'FAMILY' | 'FRIEND') {
    const res = await fetch(`${API_BASE}/connections/request`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ receiverId, connectionType })
    });
    return parseResponse(res, 'Failed to send connection request');
  },

  async respondConnection(id: string, status: 'ACCEPTED' | 'REJECTED') {
    const res = await fetch(`${API_BASE}/connections/respond/${id}`, {
      method: 'PUT',
      headers: await getHeaders(),
      body: JSON.stringify({ status })
    });
    return parseResponse(res, 'Failed to respond to connection request');
  },

  async updateConnectionEditPermission(id: string, allowEdit: boolean): Promise<{ id: string; canEditOther: boolean; otherCanEditMe: boolean }> {
    const res = await fetch(`${API_BASE}/connections/${id}/edit-permission`, {
      method: 'PUT',
      headers: await getHeaders(),
      body: JSON.stringify({ allowEdit })
    });
    return parseResponse(res, 'Failed to update edit permission');
  },

  async deleteConnection(id: string) {
    const res = await fetch(`${API_BASE}/connections/${id}`, {
      method: 'DELETE',
      headers: await getHeaders()
    });
    return parseResponse(res, 'Failed to remove connection');
  },

  async getKinship(otherUserId: string): Promise<KinshipDetails> {
    const res = await fetch(`${API_BASE}/connections/kinship/${otherUserId}`, {
      headers: await getHeaders()
    });
    return parseResponse<KinshipDetails>(res, 'Failed to load kinship');
  },

  async getRelationshipRequests(): Promise<RelationshipRequestItem[]> {
    const res = await fetch(`${API_BASE}/connections/relationships`, { headers: await getHeaders() });
    return parseResponse<RelationshipRequestItem[]>(res, 'Failed to load relationship requests');
  },

  async sendRelationshipRequest(receiverId: string, role: 'SPOUSE' | 'FATHER' | 'MOTHER', targetMemberId?: string) {
    const res = await fetch(`${API_BASE}/connections/relationships`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ receiverId, role, targetMemberId })
    });
    return parseResponse(res, 'Failed to send relationship request');
  },

  async respondRelationshipRequest(id: string, status: 'ACCEPTED' | 'REJECTED') {
    const res = await fetch(`${API_BASE}/connections/relationships/${id}`, {
      method: 'PUT',
      headers: await getHeaders(),
      body: JSON.stringify({ status })
    });
    return parseResponse(res, 'Failed to respond to relationship request');
  }
};
