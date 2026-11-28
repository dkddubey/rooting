import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { UserConnectionItem, RelationshipRequestItem } from '../types';
import { mobileApi } from '../services/api';

interface ConnectionsScreenProps {
  connections: UserConnectionItem[];
  relationshipRequests: RelationshipRequestItem[];
  allUsers: Array<{ id: string; name: string; email: string }>;
  onRefresh: () => Promise<void>;
}

export const ConnectionsScreen: React.FC<ConnectionsScreenProps> = ({
  connections,
  relationshipRequests,
  allUsers,
  onRefresh
}) => {
  const { user } = useAuth();
  const [connectType, setConnectType] = useState<'FAMILY' | 'FRIEND'>('FAMILY');

  const family = connections.filter(c => c.status === 'ACCEPTED' && c.connectionType !== 'FRIEND');
  const friends = connections.filter(c => c.status === 'ACCEPTED' && c.connectionType === 'FRIEND');
  const pendingConnReqs = connections.filter(c => c.status === 'PENDING' && !c.isRequester);
  const pendingRelReqs = relationshipRequests.filter(r => r.status === 'PENDING' && !r.isRequester);

  const connectedIds = new Set(connections.map(c => c.otherUser.id));
  const discoverable = allUsers.filter(u => u.id !== user?.id && !connectedIds.has(u.id));

  const handleSend = async (receiverId: string) => {
    try {
      await mobileApi.sendConnectionRequest(receiverId, connectType);
      Alert.alert('Sent', 'Connection request sent.');
      await onRefresh();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not send request.');
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {(pendingRelReqs.length > 0 || pendingConnReqs.length > 0) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pending Requests</Text>
          {pendingRelReqs.map(r => (
            <View key={r.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{r.requester.name}</Text>
                <Text style={styles.meta}>Wants to link you as {r.role.toLowerCase()}</Text>
              </View>
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={async () => { await mobileApi.respondRelationshipRequest(r.id, 'ACCEPTED'); await onRefresh(); }}
                >
                  <Text style={styles.acceptText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={async () => { await mobileApi.respondRelationshipRequest(r.id, 'REJECTED'); await onRefresh(); }}
                >
                  <Text style={styles.rejectText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
          {pendingConnReqs.map(c => (
            <View key={c.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{c.otherUser.name}</Text>
                <Text style={styles.meta}>Wants to connect as {(c.connectionType || 'FAMILY').toLowerCase()}</Text>
              </View>
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={async () => { await mobileApi.respondConnection(c.id, 'ACCEPTED'); await onRefresh(); }}
                >
                  <Text style={styles.acceptText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={async () => { await mobileApi.respondConnection(c.id, 'REJECTED'); await onRefresh(); }}
                >
                  <Text style={styles.rejectText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Family ({family.length})</Text>
        {family.length === 0 ? (
          <Text style={styles.empty}>No family connections yet.</Text>
        ) : (
          family.map(c => (
            <View key={c.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{c.otherUser.name}</Text>
                <Text style={styles.meta}>{c.kinshipTitle || c.otherUser.email}</Text>
              </View>
              <TouchableOpacity onPress={async () => { await mobileApi.deleteConnection(c.id); await onRefresh(); }}>
                <Text style={styles.rejectText}>Remove</Text>
              </TouchableOpacity>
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
            <View key={c.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{c.otherUser.name}</Text>
                <Text style={styles.meta}>{c.otherUser.email}</Text>
              </View>
              <TouchableOpacity onPress={async () => { await mobileApi.deleteConnection(c.id); await onRefresh(); }}>
                <Text style={styles.rejectText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      {discoverable.length > 0 && (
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
          {discoverable.map(u => (
            <View key={u.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{u.name}</Text>
                <Text style={styles.meta}>{u.email}</Text>
              </View>
              <TouchableOpacity style={styles.acceptBtn} onPress={() => handleSend(u.id)}>
                <Text style={styles.acceptText}>Connect</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 18 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#475569', textTransform: 'uppercase' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center'
  },
  name: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  empty: { fontSize: 12, color: '#94a3b8' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  acceptBtn: { backgroundColor: '#2563eb', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  acceptText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  rejectText: { color: '#dc2626', fontSize: 12, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeRow: { flexDirection: 'row', gap: 6 },
  typePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#fff' },
  typePillActive: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  typeText: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  typeTextActive: { color: '#2563eb' }
});
