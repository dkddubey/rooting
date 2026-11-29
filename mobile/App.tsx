import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Modal,
  ScrollView,
  AppState
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { SocketProvider, useSocket } from './src/context/SocketContext';
import { mobileApi } from './src/services/api';
import { Member, UserConnectionItem, RelationshipRequestItem } from './src/types';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { FamilyScreen } from './src/screens/FamilyScreen';
import { ConnectionsScreen } from './src/screens/ConnectionsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';

type Tab = 'home' | 'family' | 'connections' | 'profile';

function MainApp() {
  const { user, loading } = useAuth();
  const { notifications, clearNotification, clearAllNotifications } = useSocket();
  const [tab, setTab] = useState<Tab>('home');
  const [members, setMembers] = useState<Member[]>([]);
  const [connections, setConnections] = useState<UserConnectionItem[]>([]);
  const [relRequests, setRelRequests] = useState<RelationshipRequestItem[]>([]);
  const [allUsers, setAllUsers] = useState<
    Array<{
      id: string;
      name: string;
      email: string;
      bio?: string;
      originPlaces?: string[];
      birthPlace?: string | null;
      fatherName?: string | null;
      motherName?: string | null;
    }>
  >([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editingTreeMembers, setEditingTreeMembers] = useState<Member[] | null>(null);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [mems, conns, rels, users] = await Promise.all([
        mobileApi.getMyMembers().catch(() => []),
        mobileApi.getConnections().catch(() => []),
        mobileApi.getRelationshipRequests().catch(() => []),
        mobileApi.getAllUsers().catch(() => [])
      ]);
      setMembers(mems);
      setConnections(conns);
      setRelRequests(rels);
      setAllUsers(users);
    } catch {
      // handled per call
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (notifications.length > 0) {
      loadData();
    }
  }, [notifications.length, loadData]);

  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      loadData();
    }, 15000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') loadData();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [user, loadData]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (user.profileCompleted === false) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}>
              <Ionicons name="git-branch" size={16} color="#ffffff" />
            </View>
            <Text style={styles.headerTitle}>Rooting</Text>
          </View>
          <Text style={styles.headerUser} numberOfLines={1}>{user.email}</Text>
        </View>
        <View style={styles.body}>
          <ProfileScreen
            isOnboarding
            members={members}
            connections={connections}
            onDataUpdated={loadData}
          />
        </View>
      </SafeAreaView>
    );
  }

  const pendingBadge =
    connections.filter(c => c.status === 'PENDING' && !c.isRequester).length +
    relRequests.filter(r => r.status === 'PENDING' && !r.isRequester).length;
  const totalNotifBadge = notifications.length + pendingBadge;
  const latestNotif = notifications[0];
  const showBanner = latestNotif && latestNotif.id !== dismissedBannerId;

  const initials = user.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems: Array<{
    id: Tab;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
    { id: 'family', label: 'Family', icon: 'git-network-outline', activeIcon: 'git-network' },
    { id: 'connections', label: 'Connections', icon: 'people-outline', activeIcon: 'people', badge: pendingBadge },
    { id: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' }
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="git-branch" size={16} color="#ffffff" />
          </View>
          <Text style={styles.headerTitle}>Rooting</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.bellBtn} onPress={() => setNotifModalOpen(true)}>
            <Ionicons name="notifications-outline" size={21} color="#334155" />
            {totalNotifBadge > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.badgeText}>{totalNotifBadge}</Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.userPill} onPress={() => setTab('profile')}>
            <View style={styles.userAvatar}>
              <Text style={styles.userAvatarText}>{initials}</Text>
            </View>
            <Text style={styles.headerUser} numberOfLines={1}>{user.name}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {showBanner && (
        <View style={styles.toastBanner}>
          <TouchableOpacity
            style={{ flex: 1 }}
            onPress={() => {
              setDismissedBannerId(latestNotif.id);
              setTab('connections');
            }}
          >
            <Text style={styles.toastTitle}>{latestNotif.title}</Text>
            <Text style={styles.toastMsg} numberOfLines={2}>{latestNotif.message}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setDismissedBannerId(latestNotif.id)} style={{ padding: 4 }}>
            <Ionicons name="close" size={18} color="#1e40af" />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.body}>
        {tab === 'home' && (
          <HomeScreen
            members={members}
            connections={connections}
            onRefresh={loadData}
            onOpenAddMember={() => {
              setEditingMember(null);
              setEditingTreeMembers(null);
              setTab('family');
              setShowAddModal(true);
            }}
            onEditMember={(m, treeMembers) => {
              setEditingMember(m);
              setEditingTreeMembers(treeMembers || null);
              setTab('family');
              setShowAddModal(true);
            }}
          />
        )}
        {tab === 'family' && (
          <FamilyScreen
            members={members}
            treeMembers={editingTreeMembers || members}
            connections={connections}
            onRefresh={loadData}
            showAddModal={showAddModal}
            setShowAddModal={v => {
              setShowAddModal(v);
              if (!v) setEditingTreeMembers(null);
            }}
            editingMember={editingMember}
            setEditingMember={setEditingMember}
          />
        )}
        {tab === 'connections' && (
          <ConnectionsScreen
            connections={connections}
            relationshipRequests={relRequests}
            allUsers={allUsers}
            onRefresh={loadData}
          />
        )}
        {tab === 'profile' && (
          <ProfileScreen
            members={members}
            connections={connections}
            onDataUpdated={loadData}
          />
        )}
      </View>

      <View style={styles.bottomNav}>
        {navItems.map(item => {
          const active = tab === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              style={styles.navItem}
              onPress={() => setTab(item.id)}
              activeOpacity={0.7}
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={active ? item.activeIcon : item.icon}
                  size={21}
                  color={active ? '#2563eb' : '#64748b'}
                />
                {item.badge && item.badge > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.navText, active && styles.navTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Modal
        visible={notifModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setNotifModalOpen(false)}
      >
        <View style={styles.notifOverlay}>
          <View style={styles.notifSheet}>
            <View style={styles.notifHeader}>
              <Text style={styles.notifHeaderTitle}>Notifications</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {notifications.length > 0 && (
                  <TouchableOpacity onPress={clearAllNotifications}>
                    <Text style={styles.clearAllText}>Clear all</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setNotifModalOpen(false)}>
                  <Ionicons name="close" size={22} color="#475569" />
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ paddingHorizontal: 16, paddingTop: 12 }} contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
              {pendingBadge > 0 && (
                <TouchableOpacity
                  style={styles.pendingAlert}
                  onPress={() => {
                    setNotifModalOpen(false);
                    setTab('connections');
                  }}
                >
                  <Ionicons name="people" size={18} color="#1d4ed8" />
                  <Text style={styles.pendingAlertText}>
                    You have {pendingBadge} pending connection/relationship request{pendingBadge > 1 ? 's' : ''}. Tap to review.
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color="#1d4ed8" />
                </TouchableOpacity>
              )}
              {notifications.length === 0 ? (
                <Text style={styles.emptyNotifs}>
                  {pendingBadge > 0 ? 'No new live alerts.' : 'You are all caught up!'}
                </Text>
              ) : (
                notifications.map(n => (
                  <View key={n.id} style={styles.notifCard}>
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() => {
                        setNotifModalOpen(false);
                        setTab('connections');
                      }}
                    >
                      <Text style={styles.notifTitle}>{n.title}</Text>
                      <Text style={styles.notifMsg}>{n.message}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => clearNotification(n.id)} style={{ padding: 4 }}>
                      <Ionicons name="close-circle-outline" size={18} color="#94a3b8" />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <SocketProvider>
          <MainApp />
        </SocketProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: {
    height: 54,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff'
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  userPill: { flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: 160 },
  userAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center'
  },
  userAvatarText: { fontSize: 11, fontWeight: '700', color: '#1d4ed8' },
  headerUser: { fontSize: 13, fontWeight: '600', color: '#334155', flexShrink: 1 },
  body: { flex: 1, backgroundColor: '#f1f5f9' },
  bottomNav: {
    height: 60,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingBottom: 2
  },
  navItem: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 2 },
  iconWrap: { position: 'relative' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3
  },
  badgeText: { color: '#ffffff', fontSize: 9, fontWeight: '700' },
  navText: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  navTextActive: { color: '#2563eb' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bellBtn: { position: 'relative', padding: 5 },
  bellBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderBottomWidth: 1,
    borderBottomColor: '#bfdbfe',
    paddingHorizontal: 14,
    paddingVertical: 9
  },
  toastTitle: { fontSize: 12.5, fontWeight: '700', color: '#1e3a8a' },
  toastMsg: { fontSize: 12, color: '#1d4ed8', marginTop: 1 },
  notifOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  notifSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
    paddingTop: 14
  },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  notifHeaderTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  clearAllText: { fontSize: 12.5, fontWeight: '600', color: '#2563eb' },
  pendingAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 12
  },
  pendingAlertText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#1e40af' },
  emptyNotifs: { textAlign: 'center', color: '#94a3b8', fontSize: 13, paddingVertical: 20 },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12
  },
  notifTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  notifMsg: { fontSize: 12, color: '#475569', marginTop: 2 }
});
