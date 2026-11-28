import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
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
  const [tab, setTab] = useState<Tab>('home');
  const [members, setMembers] = useState<Member[]>([]);
  const [connections, setConnections] = useState<UserConnectionItem[]>([]);
  const [relRequests, setRelRequests] = useState<RelationshipRequestItem[]>([]);
  const [allUsers, setAllUsers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [showAddModal, setShowAddModal] = useState(false);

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

  const pendingBadge =
    connections.filter(c => c.status === 'PENDING' && !c.isRequester).length +
    relRequests.filter(r => r.status === 'PENDING' && !r.isRequester).length;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Rooting</Text>
        <Text style={styles.headerUser}>{user.name}</Text>
      </View>

      <View style={styles.body}>
        {tab === 'home' && (
          <HomeScreen
            members={members}
            connections={connections}
            onRefresh={loadData}
            onOpenAddMember={() => {
              setTab('family');
              setShowAddModal(true);
            }}
          />
        )}
        {tab === 'family' && (
          <FamilyScreen
            members={members}
            onRefresh={loadData}
            showAddModal={showAddModal}
            setShowAddModal={setShowAddModal}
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
        {tab === 'profile' && <ProfileScreen />}
      </View>

      <View style={styles.bottomNav}>
        {(
          [
            { id: 'home', label: 'Home' },
            { id: 'family', label: 'Family' },
            { id: 'connections', label: pendingBadge > 0 ? `Connections (${pendingBadge})` : 'Connections' },
            { id: 'profile', label: 'Profile' }
          ] as const
        ).map(item => (
          <TouchableOpacity
            key={item.id}
            style={styles.navItem}
            onPress={() => setTab(item.id)}
          >
            <Text style={[styles.navText, tab === item.id && styles.navTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: {
    height: 48,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff'
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  headerUser: { fontSize: 13, fontWeight: '500', color: '#64748b' },
  body: { flex: 1, backgroundColor: '#f8fafc' },
  bottomNav: {
    height: 56,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    backgroundColor: '#ffffff'
  },
  navItem: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  navTextActive: { color: '#2563eb' }
});
