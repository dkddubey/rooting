import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Switch,
  TextInput
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { UserConnectionItem, RelationshipRequestItem, KinshipDetails } from '../types';
import { mobileApi } from '../services/api';
import { KinshipModal } from '../components/KinshipModal';

interface DiscoverUser {
  id: string;
  name: string;
  email: string;
  bio?: string;
  originPlaces?: string[];
  birthPlace?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
}

interface ConnectionsScreenProps {
  connections: UserConnectionItem[];
  relationshipRequests: RelationshipRequestItem[];
  allUsers: DiscoverUser[];
  onRefresh: () => Promise<void>;
}

export const ConnectionsScreen: React.FC<ConnectionsScreenProps> = ({
  connections,
  relationshipRequests,
  allUsers,
  onRefresh
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'connections' | 'pending' | 'discover'>('connections');
  const [connectType, setConnectType] = useState<'FAMILY' | 'FRIEND'>('FAMILY');
  const [search, setSearch] = useState('');
  const [birthPlaceFilter, setBirthPlaceFilter] = useState('');
  const [fatherFilter, setFatherFilter] = useState('');
  const [motherFilter, setMotherFilter] = useState('');
  const [kinshipData, setKinshipData] = useState<KinshipDetails | null>(null);
  const [kinshipUserName, setKinshipUserName] = useState('');
  const [kinshipVisible, setKinshipVisible] = useState(false);

  const family = connections.filter(c => c.status === 'ACCEPTED' && c.connectionType !== 'FRIEND');
  const friends = connections.filter(c => c.status === 'ACCEPTED' && c.connectionType === 'FRIEND');
  const pendingConnReqs = connections.filter(c => c.status === 'PENDING' && !c.isRequester);
  const sentConnReqs = connections.filter(c => c.status === 'PENDING' && c.isRequester);
  const pendingRelReqs = relationshipRequests.filter(r => r.status === 'PENDING' && !r.isRequester);

  const incomingCount = pendingConnReqs.length + pendingRelReqs.length;

  const otherUsers = allUsers
    .filter(u => u.id !== user?.id)
    .filter(u => {
      const q = search.trim().toLowerCase();
      const bf = birthPlaceFilter.trim().toLowerCase();
      const ff = fatherFilter.trim().toLowerCase();
      const mf = motherFilter.trim().toLowerCase();

      const nameVal = `${u.name} ${u.email}`.toLowerCase();
      const placeVal = `${u.birthPlace || ''} ${(u.originPlaces || []).join(' ')}`.toLowerCase();
      const fatherVal = (u.fatherName || '').toLowerCase();
      const motherVal = (u.motherName || '').toLowerCase();

      if (q && !(nameVal.includes(q) || placeVal.includes(q) || fatherVal.includes(q) || motherVal.includes(q))) {
        return false;
      }
      if (bf && !placeVal.includes(bf)) return false;
      if (ff && !fatherVal.includes(ff)) return false;
      if (mf && !motherVal.includes(mf)) return false;
      return true;
    });

  const handleSend = async (receiverId: string) => {
    try {
      await mobileApi.sendConnectionRequest(receiverId, connectType);
      Alert.alert('Sent', 'Connection request sent.');
      await onRefresh();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not send request.');
    }
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert('Remove Connection', `Remove ${name} from your connections?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteConnection(id);
            await onRefresh();
          } catch (e: any) {
            Alert.alert('Error', e.message || 'Could not remove connection.');
          }
        }
      }
    ]);
  };

  const handleExploreKinship = async (otherUserId: string, otherUserName: string) => {
    try {
      const details = await mobileApi.getKinship(otherUserId);
      setKinshipData(details);
      setKinshipUserName(otherUserName);
      setKinshipVisible(true);
    } catch (e: any) {
      Alert.alert('Kinship unavailable', e.message || 'Could not compute kinship path.');
    }
  };

  const handleSendRoleRequest = (receiverId: string, name: string) => {
    Alert.alert('Link Family Role', `Send a family relationship request to ${name}:`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Spouse',
        onPress: async () => {
          try {
            await mobileApi.sendRelationshipRequest(receiverId, 'SPOUSE');
            Alert.alert('Sent', `Spouse request sent to ${name}.`);
            await onRefresh();
          } catch (e: any) {
            Alert.alert('Error', e.message || 'Could not send request.');
          }
        }
      },
      {
        text: 'Father',
        onPress: async () => {
          try {
            await mobileApi.sendRelationshipRequest(receiverId, 'FATHER');
            Alert.alert('Sent', `Father request sent to ${name}.`);
            await onRefresh();
          } catch (e: any) {
            Alert.alert('Error', e.message || 'Could not send request.');
          }
        }
      },
      {
        text: 'Mother',
        onPress: async () => {
          try {
            await mobileApi.sendRelationshipRequest(receiverId, 'MOTHER');
            Alert.alert('Sent', `Mother request sent to ${name}.`);
            await onRefresh();
          } catch (e: any) {
            Alert.alert('Error', e.message || 'Could not send request.');
          }
        }
      }
    ]);
  };

  return (
    <View style={styles.root}>
      {/* Sub-navigation Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'connections' && styles.tabBtnActive]}
          onPress={() => setActiveTab('connections')}
        >
          <Text style={[styles.tabText, activeTab === 'connections' && styles.tabTextActive]}>
            Connected ({family.length + friends.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'pending' && styles.tabBtnActive]}
          onPress={() => setActiveTab('pending')}
        >
          <Text style={[styles.tabText, activeTab === 'pending' && styles.tabTextActive]}>
            Pending{incomingCount > 0 ? ` (${incomingCount})` : ''}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'discover' && styles.tabBtnActive]}
          onPress={() => setActiveTab('discover')}
        >
          <Text style={[styles.tabText, activeTab === 'discover' && styles.tabTextActive]}>
            Discover
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {activeTab === 'connections' && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Family ({family.length})</Text>
              {family.length === 0 ? (
                <Text style={styles.empty}>No family connections yet. Check Discover to connect.</Text>
              ) : (
                family.map(c => (
                  <View key={c.id} style={styles.cardCol}>
                    <View style={styles.cardRow}>
                      <View style={[styles.avatar, { backgroundColor: '#dcfce7' }]}>
                        <Text style={[styles.avatarText, { color: '#166534' }]}>
                          {c.otherUser.name[0]?.toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{c.otherUser.name}</Text>
                        <Text style={styles.meta}>{c.kinshipTitle || c.otherUser.email}</Text>
                        {c.canEditOther && (
                          <Text style={styles.canEditBadge}>You can edit their non-private members</Text>
                        )}
                      </View>
                      <View style={styles.badgeGreen}>
                        <Text style={styles.badgeGreenText}>FAMILY</Text>
                      </View>
                    </View>

                    <View style={styles.permRow}>
                      <Text style={styles.permLabel}>Allow editing my non-private members</Text>
                      <Switch
                        value={Boolean(c.otherCanEditMe)}
                        onValueChange={async val => {
                          await mobileApi.updateConnectionEditPermission(c.id, val);
                          await onRefresh();
                        }}
                        trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
                        thumbColor={c.otherCanEditMe ? '#2563eb' : '#f8fafc'}
                      />
                    </View>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        style={styles.kinshipBtn}
                        onPress={() => handleExploreKinship(c.otherUser.id, c.otherUser.name)}
                      >
                        <Ionicons name="git-merge-outline" size={14} color="#1d4ed8" />
                        <Text style={styles.kinshipBtnText}>Explore Kinship</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.roleBtn}
                        onPress={() => handleSendRoleRequest(c.otherUser.id, c.otherUser.name)}
                      >
                        <Ionicons name="heart-outline" size={14} color="#0f766e" />
                        <Text style={styles.roleBtnText}>Link Role</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.removeBtn}
                        onPress={() => handleDelete(c.id, c.otherUser.name)}
                      >
                        <Ionicons name="trash-outline" size={16} color="#dc2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Friends ({friends.length})</Text>
              {friends.length === 0 ? (
                <Text style={styles.empty}>No friends added yet.</Text>
              ) : (
                friends.map(c => (
                  <View key={c.id} style={styles.cardCol}>
                    <View style={styles.cardRow}>
                      <View style={[styles.avatar, { backgroundColor: '#dbeafe' }]}>
                        <Text style={[styles.avatarText, { color: '#1d4ed8' }]}>
                          {c.otherUser.name[0]?.toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{c.otherUser.name}</Text>
                        <Text style={styles.meta}>{c.otherUser.email}</Text>
                        {c.canEditOther && (
                          <Text style={styles.canEditBadge}>You can edit their non-private members</Text>
                        )}
                      </View>
                      <View style={styles.badgeBlue}>
                        <Text style={styles.badgeBlueText}>FRIEND</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDelete(c.id, c.otherUser.name)}
                        style={{ paddingLeft: 8 }}
                      >
                        <Ionicons name="trash-outline" size={18} color="#dc2626" />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.permRow}>
                      <Text style={styles.permLabel}>Allow editing my non-private members</Text>
                      <Switch
                        value={Boolean(c.otherCanEditMe)}
                        onValueChange={async val => {
                          await mobileApi.updateConnectionEditPermission(c.id, val);
                          await onRefresh();
                        }}
                        trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
                        thumbColor={c.otherCanEditMe ? '#2563eb' : '#f8fafc'}
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}

        {activeTab === 'pending' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Incoming Requests ({incomingCount})</Text>
            {incomingCount === 0 ? (
              <Text style={styles.empty}>No incoming pending requests.</Text>
            ) : (
              <>
                {pendingRelReqs.map(r => (
                  <View key={r.id} style={[styles.card, { borderColor: '#bfdbfe' }]}>
                    <View style={[styles.avatar, { backgroundColor: '#dbeafe' }]}>
                      <Ionicons name="heart" size={16} color="#2563eb" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{r.requester.name}</Text>
                      <Text style={styles.meta}>Wants to link you as {r.role.toLowerCase()}</Text>
                    </View>
                    <View style={styles.actions}>
                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={async () => {
                          await mobileApi.respondRelationshipRequest(r.id, 'ACCEPTED');
                          await onRefresh();
                        }}
                      >
                        <Text style={styles.acceptText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={async () => {
                          await mobileApi.respondRelationshipRequest(r.id, 'REJECTED');
                          await onRefresh();
                        }}
                      >
                        <Ionicons name="close-circle-outline" size={22} color="#dc2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                {pendingConnReqs.map(c => (
                  <View key={c.id} style={[styles.card, { borderColor: '#fde68a' }]}>
                    <View style={[styles.avatar, { backgroundColor: '#fef3c7' }]}>
                      <Text style={[styles.avatarText, { color: '#92400e' }]}>
                        {c.otherUser.name[0]?.toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{c.otherUser.name}</Text>
                      <Text style={styles.meta}>
                        Wants to connect as {(c.connectionType || 'FAMILY').toLowerCase()}
                      </Text>
                    </View>
                    <View style={styles.actions}>
                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={async () => {
                          await mobileApi.respondConnection(c.id, 'ACCEPTED');
                          await onRefresh();
                        }}
                      >
                        <Text style={styles.acceptText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={async () => {
                          await mobileApi.respondConnection(c.id, 'REJECTED');
                          await onRefresh();
                        }}
                      >
                        <Ionicons name="close-circle-outline" size={22} color="#dc2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </>
            )}

            {sentConnReqs.length > 0 && (
              <View style={[styles.section, { marginTop: 10 }]}>
                <Text style={styles.sectionTitle}>Sent Requests ({sentConnReqs.length})</Text>
                {sentConnReqs.map(c => (
                  <View key={c.id} style={styles.card}>
                    <View style={[styles.avatar, { backgroundColor: '#f1f5f9' }]}>
                      <Text style={[styles.avatarText, { color: '#475569' }]}>
                        {c.otherUser.name[0]?.toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{c.otherUser.name}</Text>
                      <Text style={styles.meta}>
                        Pending {(c.connectionType || 'FAMILY').toLowerCase()} request
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDelete(c.id, c.otherUser.name)}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {activeTab === 'discover' && (
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Connect with Users</Text>
              <View style={styles.typeRow}>
                {(['FAMILY', 'FRIEND'] as const).map(t => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setConnectType(t)}
                    style={[styles.typePill, connectType === t && styles.typePillActive]}
                  >
                    <Text style={[styles.typeText, connectType === t && styles.typeTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={16} color="#94a3b8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search name, birthplace, father or mother..."
                placeholderTextColor="#94a3b8"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
              />
            </View>

            <View style={styles.filterGrid}>
              <TextInput
                style={styles.filterInput}
                placeholder="Birthplace..."
                placeholderTextColor="#94a3b8"
                value={birthPlaceFilter}
                onChangeText={setBirthPlaceFilter}
                autoCapitalize="none"
              />
              <TextInput
                style={styles.filterInput}
                placeholder="Father's name..."
                placeholderTextColor="#94a3b8"
                value={fatherFilter}
                onChangeText={setFatherFilter}
                autoCapitalize="none"
              />
              <TextInput
                style={styles.filterInput}
                placeholder="Mother's name..."
                placeholderTextColor="#94a3b8"
                value={motherFilter}
                onChangeText={setMotherFilter}
                autoCapitalize="none"
              />
            </View>

            {otherUsers.length === 0 ? (
              <Text style={styles.empty}>No users found.</Text>
            ) : (
              otherUsers.map(u => {
                const existing = connections.find(c => c.otherUser.id === u.id);
                return (
                  <View key={u.id} style={styles.card}>
                    <View style={[styles.avatar, { backgroundColor: '#f1f5f9' }]}>
                      <Text style={[styles.avatarText, { color: '#334155' }]}>
                        {u.name[0]?.toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{u.name}</Text>
                      <Text style={styles.meta}>{u.email}</Text>
                      {u.birthPlace ? (
                        <Text style={styles.subMeta} numberOfLines={1}>Birthplace: {u.birthPlace}</Text>
                      ) : null}
                      {(u.fatherName || u.motherName) ? (
                        <Text style={styles.subMeta} numberOfLines={1}>
                          {u.fatherName ? `Father: ${u.fatherName}` : ''}
                          {u.fatherName && u.motherName ? ' · ' : ''}
                          {u.motherName ? `Mother: ${u.motherName}` : ''}
                        </Text>
                      ) : null}
                    </View>
                    {existing?.status === 'ACCEPTED' ? (
                      <View style={styles.badgeGreen}>
                        <Text style={styles.badgeGreenText}>Connected</Text>
                      </View>
                    ) : existing?.status === 'PENDING' ? (
                      <View style={styles.badgeAmber}>
                        <Text style={styles.badgeAmberText}>
                          {existing.isRequester ? 'Sent' : 'Pending'}
                        </Text>
                      </View>
                    ) : (
                      <TouchableOpacity style={styles.acceptBtn} onPress={() => handleSend(u.id)}>
                        <Text style={styles.acceptText}>Connect</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      <KinshipModal
        visible={kinshipVisible}
        onClose={() => setKinshipVisible(false)}
        kinship={kinshipData}
        otherUserName={kinshipUserName}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f1f5f9' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#f8fafc'
  },
  tabBtnActive: { backgroundColor: '#2563eb' },
  tabText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  tabTextActive: { color: '#ffffff' },
  content: { padding: 14, gap: 18, paddingBottom: 24 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1
  },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '700' },
  name: { fontSize: 14.5, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 1 },
  empty: { fontSize: 12.5, color: '#94a3b8' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  acceptBtn: { backgroundColor: '#2563eb', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  acceptText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  cancelText: { color: '#dc2626', fontSize: 12, fontWeight: '600' },
  badgeGreen: { backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeGreenText: { fontSize: 10, fontWeight: '700', color: '#166534' },
  badgeBlue: { backgroundColor: '#dbeafe', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeBlueText: { fontSize: 10, fontWeight: '700', color: '#1d4ed8' },
  badgeAmber: { backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeAmberText: { fontSize: 10, fontWeight: '700', color: '#92400e' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeRow: { flexDirection: 'row', gap: 6 },
  typePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#fff' },
  typePillActive: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  typeText: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  typeTextActive: { color: '#2563eb' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 10,
    gap: 8
  },
  searchInput: { flex: 1, height: 38, fontSize: 13.5, color: '#0f172a' },
  cardCol: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  canEditBadge: { fontSize: 11, fontWeight: '600', color: '#059669', marginTop: 3 },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  permLabel: { fontSize: 12, color: '#334155', flex: 1, paddingRight: 8 },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  kinshipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  kinshipBtnText: { fontSize: 11.5, fontWeight: '600', color: '#1d4ed8' },
  roleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdfa',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  roleBtnText: { fontSize: 11.5, fontWeight: '600', color: '#0f766e' },
  removeBtn: {
    marginLeft: 'auto',
    padding: 6
  },
  filterGrid: {
    flexDirection: 'row',
    gap: 6
  },
  filterInput: {
    flex: 1,
    height: 34,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 8,
    fontSize: 11.5,
    color: '#0f172a'
  },
  subMeta: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2
  }
});
