import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { Member, UserConnectionItem } from '../types';
import { mobileApi } from '../services/api';
import { MemberTreeView } from '../components/MemberTreeView';

interface HomeScreenProps {
  members: Member[];
  connections: UserConnectionItem[];
  onRefresh: () => Promise<void>;
  onOpenAddMember: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  members,
  connections,
  onRefresh,
  onOpenAddMember
}) => {
  const { user } = useAuth();
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [viewingConn, setViewingConn] = useState<{ id: string; name: string; members: Member[] } | null>(null);
  const [linkEmail, setLinkEmail] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);

  const isViewingOther = Boolean(viewingConn);
  const activeMembers = viewingConn ? viewingConn.members : members;
  const memberMap = new Map(activeMembers.map(m => [m.id, m]));
  const selfMember = !isViewingOther ? activeMembers.find(m => m.linkedUserId === user?.id) : undefined;
  const displayMember =
    selectedMember && memberMap.has(selectedMember.id)
      ? memberMap.get(selectedMember.id)!
      : selfMember || activeMembers[0] || null;

  const familyConns = connections.filter(c => c.status === 'ACCEPTED' && c.connectionType !== 'FRIEND');

  const handleOpenConnectionTree = async (conn: UserConnectionItem) => {
    try {
      const graph = await mobileApi.getTreeGraph(conn.otherUser.id);
      const connMembers = (graph.nodes || []).map(n => n.data);
      setViewingConn({ id: conn.otherUser.id, name: conn.otherUser.name, members: connMembers });
      const targetSelf = connMembers.find(m => m.linkedUserId === conn.otherUser.id);
      setSelectedMember(targetSelf || connMembers[0] || null);
    } catch (e: any) {
      Alert.alert('Cannot view tree', e.message || 'Not connected.');
    }
  };

  const handleLinkUser = async () => {
    if (!displayMember || !linkEmail.trim()) return;
    try {
      const updated = await mobileApi.linkMemberUser(displayMember.id, linkEmail.trim());
      setSelectedMember(updated);
      setShowLinkInput(false);
      setLinkEmail('');
      await onRefresh();
    } catch (e: any) {
      Alert.alert('Link failed', e.message || 'User not found.');
    }
  };

  const handleDeleteMember = () => {
    if (!displayMember) return;
    Alert.alert('Delete Member', `Remove ${displayMember.firstName} ${displayMember.lastName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteMember(displayMember.id);
            setSelectedMember(null);
            await onRefresh();
          } catch (e: any) {
            Alert.alert('Error', e.message || 'Could not delete member.');
          }
        }
      }
    ]);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {isViewingOther && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>Viewing {viewingConn?.name}'s family tree</Text>
          <TouchableOpacity onPress={() => { setViewingConn(null); setSelectedMember(null); }}>
            <Text style={styles.bannerLink}>Back to My Tree</Text>
          </TouchableOpacity>
        </View>
      )}

      {familyConns.length > 0 && !isViewingOther && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Family Connections</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
            {familyConns.map(c => (
              <TouchableOpacity
                key={c.id}
                onPress={() => handleOpenConnectionTree(c)}
                style={styles.connChip}
              >
                <Text style={styles.connChipText}>{c.otherUser.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {displayMember ? (
        <>
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.memberName}>
                  {displayMember.firstName} {displayMember.lastName}
                </Text>
                <Text style={styles.memberMeta}>
                  {!isViewingOther && displayMember.linkedUserId === user?.id ? 'You' : 'Family Member'}
                  {displayMember.birthYear ? ` · b. ${displayMember.birthYear}` : ''}
                  {displayMember.birthPlace ? ` · ${displayMember.birthPlace}` : ''}
                </Text>
              </View>
              {!isViewingOther && displayMember.ownerUserId === user?.id && displayMember.linkedUserId !== user?.id && (
                <TouchableOpacity onPress={handleDeleteMember}>
                  <Text style={styles.deleteLink}>Delete</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.linkRow}>
              <Text style={styles.linkStatus}>
                Linked to application user:{' '}
                {displayMember.linkedUser ? `Yes (${displayMember.linkedUser.email})` : 'No'}
              </Text>
              {!isViewingOther && !displayMember.linkedUser && displayMember.ownerUserId === user?.id && (
                <TouchableOpacity onPress={() => setShowLinkInput(v => !v)}>
                  <Text style={styles.actionLink}>{showLinkInput ? 'Cancel' : 'Link User'}</Text>
                </TouchableOpacity>
              )}
            </View>

            {showLinkInput && (
              <View style={styles.linkForm}>
                <TextInput
                  style={styles.linkInput}
                  placeholder="User email..."
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={linkEmail}
                  onChangeText={setLinkEmail}
                />
                <TouchableOpacity style={styles.linkBtn} onPress={handleLinkUser}>
                  <Text style={styles.linkBtnText}>Link</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.pillsRow}>
              {displayMember.father && (
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() => setSelectedMember(memberMap.get(displayMember.fatherId!) || null)}
                >
                  <Text style={styles.pillText}>Father: {displayMember.father.firstName}</Text>
                </TouchableOpacity>
              )}
              {displayMember.mother && (
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() => setSelectedMember(memberMap.get(displayMember.motherId!) || null)}
                >
                  <Text style={styles.pillText}>Mother: {displayMember.mother.firstName}</Text>
                </TouchableOpacity>
              )}
              {displayMember.spouse && (
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() => setSelectedMember(memberMap.get(displayMember.spouseId!) || null)}
                >
                  <Text style={styles.pillText}>Spouse: {displayMember.spouse.firstName}</Text>
                </TouchableOpacity>
              )}
              {!isViewingOther && (
                <TouchableOpacity style={styles.addBtn} onPress={onOpenAddMember}>
                  <Text style={styles.addBtnText}>+ Add Member</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Family Tree</Text>
            <MemberTreeView
              members={activeMembers}
              selectedMember={displayMember}
              onSelect={setSelectedMember}
            />
          </View>
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.memberName}>Start your family tree</Text>
          <Text style={[styles.memberMeta, { marginTop: 4, marginBottom: 12 }]}>
            Add your parents, spouse, or children to get started.
          </Text>
          {!isViewingOther && (
            <TouchableOpacity style={styles.addBtn} onPress={onOpenAddMember}>
              <Text style={styles.addBtnText}>+ Add Member</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 14 },
  banner: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  bannerText: { fontSize: 12, fontWeight: '600', color: '#1e3a8a' },
  bannerLink: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
  connChip: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    marginRight: 8
  },
  connChipText: { fontSize: 12, fontWeight: '600', color: '#065f46' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  memberName: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  memberMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  deleteLink: { fontSize: 12, fontWeight: '600', color: '#dc2626' },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  linkStatus: { fontSize: 12, color: '#475569', flex: 1 },
  actionLink: { fontSize: 12, fontWeight: '600', color: '#2563eb' },
  linkForm: { flexDirection: 'row', gap: 8, marginTop: 8 },
  linkInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12
  },
  linkBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 12, justifyContent: 'center' },
  linkBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    alignItems: 'center'
  },
  pill: { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  pillText: { fontSize: 12, color: '#1d4ed8', fontWeight: '500' },
  addBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    alignSelf: 'flex-start'
  },
  addBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' }
});
