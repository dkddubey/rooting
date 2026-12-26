import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Member, UserConnectionItem } from '../types';
import { mobileApi } from '../services/api';
import { MemberTreeView } from '../components/MemberTreeView';

interface HomeScreenProps {
  members: Member[];
  connections: UserConnectionItem[];
  onRefresh: () => Promise<void>;
  onOpenAddMember: () => void;
  onEditMember: (member: Member, treeMembers?: Member[]) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  members,
  connections,
  onRefresh,
  onOpenAddMember,
  onEditMember
}) => {
  const { user } = useAuth();
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [viewingConn, setViewingConn] = useState<{ id: string; name: string; members: Member[]; canEditTree?: boolean } | null>(null);
  const [linkEmail, setLinkEmail] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);

  const isViewingOther = Boolean(viewingConn);
  const activeMembers = viewingConn ? viewingConn.members : members;
  const memberMap = new Map(activeMembers.map(m => [m.id, m]));
  const selfMember = !isViewingOther ? activeMembers.find(m => m.linkedUserId === user?.id) : undefined;
  const displayMember =
    selectedMember && memberMap.has(selectedMember.id)
      ? memberMap.get(selectedMember.id)!
      : selfMember || activeMembers[0] || null;

  useEffect(() => {
    setShowAboutModal(false);
  }, [displayMember?.id]);

  const acceptedConns = connections.filter(c => c.status === 'ACCEPTED');

  const handleOpenConnectionTree = async (conn: UserConnectionItem) => {
    try {
      const graph = await mobileApi.getTreeGraph(conn.otherUser.id);
      const connMembers = (graph.nodes || []).map(n => n.data);
      setViewingConn({
        id: conn.otherUser.id,
        name: conn.otherUser.name,
        members: connMembers,
        canEditTree: Boolean(graph.canEditTree)
      });
      const targetSelf =
        connMembers.find(m => m.linkedUserId === conn.otherUser.id) ||
        connMembers.find(m => !m.isRedacted);
      setSelectedMember(targetSelf || connMembers[0] || null);
    } catch (e: any) {
      Alert.alert('Cannot view tree', e.message || 'Not connected.');
    }
  };

  useEffect(() => {
    if (!viewingConn) return;
    let active = true;
    mobileApi.getTreeGraph(viewingConn.id).then(graph => {
      if (!active) return;
      const connMembers = (graph.nodes || []).map(n => n.data);
      setViewingConn(prev =>
        prev && prev.id === viewingConn.id
          ? { ...prev, members: connMembers, canEditTree: Boolean(graph.canEditTree) }
          : prev
      );
    }).catch(() => {});
    return () => { active = false; };
  }, [members, connections]);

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

  const handleDoubleSelectMember = (member: Member) => {
    if (member.isRedacted || !member.linkedUserId || member.linkedUserId === user?.id) return;
    const conn = acceptedConns.find(c => c.otherUser.id === member.linkedUserId);
    if (conn) {
      handleOpenConnectionTree(conn);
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

  const isMale = displayMember?.gender === 'male';
  const isFemale = displayMember?.gender === 'female';
  const accentColor = isMale ? '#2563eb' : isFemale ? '#e11d48' : '#15803d';
  const initials = displayMember
    ? `${displayMember.firstName?.[0] || ''}${displayMember.lastName?.[0] || ''}`.toUpperCase()
    : '';

  return (
    <View style={styles.root}>
      <View style={styles.content}>
      {isViewingOther && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>Viewing {viewingConn?.name}'s family tree</Text>
          <TouchableOpacity onPress={() => { setViewingConn(null); setSelectedMember(null); }}>
            <Text style={styles.bannerLink}>Back to My Tree</Text>
          </TouchableOpacity>
        </View>
      )}

      {acceptedConns.length > 0 && !isViewingOther && (
        <View style={styles.connCard}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {acceptedConns.map(c => {
              const isFriend = c.connectionType === 'FRIEND';
              return (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => handleOpenConnectionTree(c)}
                  style={styles.connItem}
                >
                  <View style={[styles.connAvatar, isFriend && styles.connAvatarFriend]}>
                    <Text style={[styles.connAvatarText, isFriend && styles.connAvatarTextFriend]}>
                      {c.otherUser.name[0]?.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.connName} numberOfLines={1}>{c.otherUser.name.split(' ')[0]}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {displayMember ? (
        <>
          {/* Compressed Selected Member Card */}
          <View style={styles.profileCard}>
            <View style={[styles.accentStrip, { backgroundColor: accentColor }]} />
            <View style={styles.profileBody}>
              <View style={styles.compactHeader}>
                <View style={[styles.avatar, { backgroundColor: accentColor }]}>
                  {displayMember.isRedacted ? (
                    <Ionicons name="lock-closed-outline" size={18} color="#ffffff" />
                  ) : (
                    <Text style={styles.avatarText}>{initials}</Text>
                  )}
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {displayMember.isRedacted ? 'Locked' : `${displayMember.firstName} ${displayMember.lastName}`}
                  </Text>
                  <Text style={styles.memberMeta} numberOfLines={1}>
                    {displayMember.isRedacted
                      ? 'Details hidden by privacy settings'
                      : `${!isViewingOther && displayMember.linkedUserId === user?.id ? 'You' : 'Member'}${
                          displayMember.details ? ` · ${displayMember.details}` : ''
                        }`}
                  </Text>
                </View>
                {!displayMember.isRedacted && (
                  <View style={styles.headerActions}>
                    <TouchableOpacity style={styles.iconAction} onPress={() => setShowAboutModal(true)}>
                      <Ionicons name="information-circle-outline" size={19} color="#475569" />
                    </TouchableOpacity>
                    {((!isViewingOther && displayMember.ownerUserId === user?.id) ||
                      (isViewingOther && viewingConn?.canEditTree && displayMember.visibility !== 'PRIVATE')) && (
                      <TouchableOpacity style={styles.iconAction} onPress={() => onEditMember(displayMember, activeMembers)}>
                        <Ionicons name="create-outline" size={18} color="#2563eb" />
                      </TouchableOpacity>
                    )}
                    {!isViewingOther &&
                      displayMember.ownerUserId === user?.id &&
                      displayMember.linkedUserId !== user?.id && (
                        <TouchableOpacity style={styles.iconAction} onPress={handleDeleteMember}>
                          <Ionicons name="trash-outline" size={18} color="#dc2626" />
                        </TouchableOpacity>
                      )}
                  </View>
                )}
              </View>

              {!displayMember.isRedacted && (
                <View style={styles.footerRow}>
                  <View style={styles.linkStatusWrap}>
                    <Ionicons name="link-outline" size={13} color="#64748b" />
                    <Text style={styles.linkStatus} numberOfLines={1}>
                      {displayMember.linkedUser ? displayMember.linkedUser.email : 'Not linked to user'}
                    </Text>
                    {!isViewingOther && !displayMember.linkedUser && displayMember.ownerUserId === user?.id && (
                      <TouchableOpacity onPress={() => setShowLinkInput(v => !v)}>
                        <Text style={styles.actionLink}>{showLinkInput ? 'Cancel' : 'Link'}</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {!isViewingOther && (
                    <TouchableOpacity style={styles.addBtn} onPress={onOpenAddMember}>
                      <Ionicons name="add" size={14} color="#ffffff" />
                      <Text style={styles.addBtnText}>Add Member</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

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
            </View>
          </View>

          <View style={styles.treeCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="git-network-outline" size={16} color="#16a34a" />
              <Text style={styles.sectionTitle}>Family Tree</Text>
            </View>
            <MemberTreeView
              members={activeMembers}
              selectedMember={displayMember}
              onSelect={setSelectedMember}
              onDoubleSelect={handleDoubleSelectMember}
              showFullTree={isViewingOther}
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
              <Ionicons name="add" size={15} color="#ffffff" />
              <Text style={styles.addBtnText}>Add Member</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      </View>

      <Modal
        visible={showAboutModal && Boolean(displayMember)}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAboutModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                About {displayMember ? `${displayMember.firstName} ${displayMember.lastName}` : ''}
              </Text>
              <TouchableOpacity onPress={() => setShowAboutModal(false)} style={styles.iconAction}>
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 240 }}>
              <Text style={styles.modalBodyText}>
                {displayMember?.details || 'No details provided yet.'}
              </Text>
            </ScrollView>
            <View style={styles.modalFooter}>
              {displayMember &&
                !displayMember.isRedacted &&
                ((!isViewingOther && displayMember.ownerUserId === user?.id) ||
                  (isViewingOther && viewingConn?.canEditTree && displayMember.visibility !== 'PRIVATE')) && (
                  <TouchableOpacity
                    style={styles.modalEditBtn}
                    onPress={() => {
                      setShowAboutModal(false);
                      onEditMember(displayMember, activeMembers);
                    }}
                  >
                    <Ionicons name="create-outline" size={15} color="#ffffff" />
                    <Text style={styles.modalEditBtnText}>Edit</Text>
                  </TouchableOpacity>
                )}
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setShowAboutModal(false)}>
                <Text style={styles.modalCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f1f5f9' },
  content: { flex: 1, padding: 12, gap: 10 },
  banner: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  bannerText: { fontSize: 12, fontWeight: '600', color: '#1e3a8a' },
  bannerLink: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  connCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  connItem: { alignItems: 'center', marginRight: 12, width: 50 },
  connAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#86efac',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2
  },
  connAvatarText: { fontSize: 14, fontWeight: '700', color: '#166534' },
  connAvatarFriend: { backgroundColor: '#dbeafe', borderColor: '#93c5fd' },
  connAvatarTextFriend: { color: '#1d4ed8' },
  connName: { fontSize: 10.5, fontWeight: '600', color: '#334155' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  treeCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  accentStrip: { height: 4 },
  profileBody: { padding: 12, gap: 8 },
  compactHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  infoCol: { flex: 1 },
  memberName: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  memberMeta: { fontSize: 12, color: '#64748b', marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconAction: { padding: 6 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 8
  },
  linkStatusWrap: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  linkStatus: { fontSize: 11.5, color: '#64748b', flexShrink: 1 },
  actionLink: { fontSize: 11.5, fontWeight: '600', color: '#2563eb' },
  linkForm: { flexDirection: 'row', gap: 8, marginTop: 4 },
  linkInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    backgroundColor: '#f8fafc'
  },
  linkBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 12, justifyContent: 'center' },
  linkBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#2563eb',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  addBtnText: { color: '#fff', fontSize: 11.5, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  sectionTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 10
  },
  modalTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#0f172a', marginRight: 8 },
  modalBodyText: { fontSize: 13.5, lineHeight: 20, color: '#334155' },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10
  },
  modalEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  modalEditBtnText: { color: '#ffffff', fontSize: 12.5, fontWeight: '600' },
  modalCloseBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  modalCloseBtnText: { color: '#334155', fontSize: 12.5, fontWeight: '600' }
});
