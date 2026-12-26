import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Member, UserConnectionItem } from '../types';
import { mobileApi } from '../services/api';
import { RelationSelector } from '../components/RelationSelector';
import { MemberTreeView } from '../components/MemberTreeView';

interface FamilyScreenProps {
  members: Member[];
  treeMembers?: Member[];
  connections?: UserConnectionItem[];
  onRefresh: () => Promise<void>;
  showAddModal: boolean;
  setShowAddModal: (v: boolean) => void;
  editingMember: Member | null;
  setEditingMember: (m: Member | null) => void;
}

type RelationPickerField = 'father' | 'mother' | 'spouse' | null;

export const FamilyScreen: React.FC<FamilyScreenProps> = ({
  members,
  treeMembers,
  connections = [],
  onRefresh,
  showAddModal,
  setShowAddModal,
  editingMember,
  setEditingMember
}) => {
  const { user } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [details, setDetails] = useState('');
  const [visibility, setVisibility] = useState<'CONNECTIONS' | 'PUBLIC' | 'PRIVATE'>('CONNECTIONS');
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');
  const [spouseId, setSpouseId] = useState('');
  const [childrenIds, setChildrenIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [viewingConn, setViewingConn] = useState<{
    id: string;
    name: string;
    members: Member[];
    canEditTree?: boolean;
  } | null>(null);

  const isViewingOther = Boolean(viewingConn);
  const activeMembers = viewingConn ? viewingConn.members : members;
  const selfMember = !isViewingOther
    ? activeMembers.find(m => m.linkedUserId === user?.id) || activeMembers[0] || null
    : activeMembers.find(m => !m.isRedacted) || activeMembers[0] || null;
  const activeSelected =
    (selectedMember && activeMembers.find(m => m.id === selectedMember.id)) || selfMember;

  useEffect(() => {
    setShowAboutModal(false);
  }, [activeSelected?.id]);

  const handleDoubleSelectMember = async (member: Member) => {
    if (member.isRedacted || !member.linkedUserId || member.linkedUserId === user?.id) return;
    const conn = connections.find(c => c.status === 'ACCEPTED' && c.otherUser.id === member.linkedUserId);
    if (!conn) return;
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

  const availableMembers = treeMembers && treeMembers.length > 0 ? treeMembers : members;
  const isOwner = !editingMember || editingMember.ownerUserId === user?.id;

  useEffect(() => {
    if (editingMember) {
      setFirstName(editingMember.firstName);
      setLastName(editingMember.lastName);
      setGender((editingMember.gender as 'male' | 'female' | 'other') || 'other');
      setDetails(editingMember.details || '');
      setVisibility(editingMember.visibility || 'CONNECTIONS');
      setFatherId(editingMember.fatherId || '');
      setMotherId(editingMember.motherId || '');
      setSpouseId(editingMember.spouseId || '');
      setChildrenIds(
        availableMembers
          .filter(m => m.fatherId === editingMember.id || m.motherId === editingMember.id)
          .map(m => m.id)
      );
    } else {
      setFirstName('');
      setLastName('');
      setGender('male');
      setDetails('');
      setVisibility('CONNECTIONS');
      setFatherId('');
      setMotherId('');
      setSpouseId('');
      setChildrenIds([]);
    }
  }, [editingMember, showAddModal]);

  const closeModal = () => {
    setShowAddModal(false);
    setEditingMember(null);
  };

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Missing fields', 'First and last name are required.');
      return;
    }
    setSaving(true);
    try {
      const isUserFather = fatherId.startsWith('user:');
      const isUserMother = motherId.startsWith('user:');
      const isUserSpouse = spouseId.startsWith('user:');

      const payload: Partial<Member> = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        details: details.trim() || null,
        ...(isOwner ? { visibility } : {}),
        fatherId: isUserFather ? editingMember?.fatherId || null : fatherId || null,
        motherId: isUserMother ? editingMember?.motherId || null : motherId || null,
        spouseId: isUserSpouse ? editingMember?.spouseId || null : spouseId || null,
        childrenIds
      };

      if (editingMember) {
        await mobileApi.updateMember(editingMember.id, payload);
      } else {
        await mobileApi.createMember(payload);
      }

      if (isOwner) {
        if (isUserFather) {
          await mobileApi.sendRelationshipRequest(fatherId.slice(5), 'FATHER', editingMember?.id);
        }
        if (isUserMother) {
          await mobileApi.sendRelationshipRequest(motherId.slice(5), 'MOTHER', editingMember?.id);
        }
        if (isUserSpouse) {
          await mobileApi.sendRelationshipRequest(spouseId.slice(5), 'SPOUSE', editingMember?.id);
        }
      }

      closeModal();
      await onRefresh();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save member.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (m: Member) => {
    Alert.alert('Delete Member', `Remove ${m.firstName} ${m.lastName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteMember(m.id);
            await onRefresh();
          } catch (e: any) {
            Alert.alert('Error', e.message || 'Could not delete member.');
          }
        }
      }
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={styles.fullContainer}>
        <View style={styles.topRow}>
          <Text style={styles.heading}>
            {isViewingOther ? `${viewingConn?.name}'s Tree` : `Family Tree (${members.length})`}
          </Text>
          {isViewingOther ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => {
                setViewingConn(null);
                setSelectedMember(null);
              }}
            >
              <Ionicons name="arrow-back" size={14} color="#2563eb" />
              <Text style={styles.backBtnText}>My Tree</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => {
                setEditingMember(null);
                setShowAddModal(true);
              }}
            >
              <Ionicons name="add" size={16} color="#ffffff" />
              <Text style={styles.addBtnText}>Add Member</Text>
            </TouchableOpacity>
          )}
        </View>

        {activeSelected ? (
          <View style={styles.treeWrapper}>
            <View style={styles.selectedBar}>
              <Text style={styles.selectedName} numberOfLines={1}>
                {activeSelected.isRedacted
                  ? 'Locked'
                  : `${activeSelected.firstName} ${activeSelected.lastName}${
                      !isViewingOther && activeSelected.linkedUserId === user?.id ? ' (You)' : ''
                    }`}
              </Text>
              {!activeSelected.isRedacted && (
                <View style={styles.rowActions}>
                  <TouchableOpacity onPress={() => setShowAboutModal(true)} style={styles.iconBtn}>
                    <Ionicons name="information-circle-outline" size={18} color="#475569" />
                  </TouchableOpacity>
                  {((!isViewingOther && activeSelected.ownerUserId === user?.id) ||
                    (isViewingOther && viewingConn?.canEditTree && activeSelected.visibility !== 'PRIVATE')) && (
                    <TouchableOpacity
                      onPress={() => {
                        setEditingMember(activeSelected);
                        setShowAddModal(true);
                      }}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="create-outline" size={18} color="#2563eb" />
                    </TouchableOpacity>
                  )}
                  {!isViewingOther &&
                    activeSelected.ownerUserId === user?.id &&
                    activeSelected.linkedUserId !== user?.id && (
                      <TouchableOpacity onPress={() => handleDelete(activeSelected)} style={styles.iconBtn}>
                        <Ionicons name="trash-outline" size={18} color="#dc2626" />
                      </TouchableOpacity>
                    )}
                </View>
              )}
            </View>
            <MemberTreeView
              members={activeMembers}
              selectedMember={activeSelected}
              onSelect={setSelectedMember}
              onDoubleSelect={handleDoubleSelectMember}
              showFullTree={true}
            />
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="git-network-outline" size={32} color="#2563eb" />
            <Text style={styles.emptyTitle}>No family members yet</Text>
            <Text style={styles.emptySub}>Tap Add Member to start building your family tree.</Text>
          </View>
        )}
      </View>

      <Modal
        visible={showAboutModal && Boolean(activeSelected)}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAboutModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.aboutCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                About {activeSelected ? `${activeSelected.firstName} ${activeSelected.lastName}` : ''}
              </Text>
              <TouchableOpacity onPress={() => setShowAboutModal(false)} style={{ padding: 4 }}>
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 240 }}>
              <Text style={styles.aboutText}>
                {activeSelected?.details || 'No details provided yet.'}
              </Text>
            </ScrollView>
            <View style={styles.aboutFooter}>
              {activeSelected &&
                !activeSelected.isRedacted &&
                ((!isViewingOther && activeSelected.ownerUserId === user?.id) ||
                  (isViewingOther && viewingConn?.canEditTree && activeSelected.visibility !== 'PRIVATE')) && (
                <TouchableOpacity
                  style={styles.aboutEditBtn}
                  onPress={() => {
                    setShowAboutModal(false);
                    setEditingMember(activeSelected);
                    setShowAddModal(true);
                  }}
                >
                  <Ionicons name="create-outline" size={15} color="#ffffff" />
                  <Text style={styles.aboutEditText}>Edit</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.aboutCloseBtn} onPress={() => setShowAboutModal(false)}>
                <Text style={styles.aboutCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showAddModal} animationType="slide" transparent onRequestClose={closeModal}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingMember ? 'Edit Family Member' : 'Add Family Member'}
              </Text>
              <TouchableOpacity onPress={closeModal} style={{ padding: 4 }}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ maxHeight: '80%' }}
              contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>First Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Raj"
                    value={firstName}
                    onChangeText={setFirstName}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Last Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Kumar"
                    value={lastName}
                    onChangeText={setLastName}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Gender</Text>
              <View style={styles.segmentRow}>
                {(['male', 'female', 'other'] as const).map(g => (
                  <TouchableOpacity
                    key={g}
                    onPress={() => setGender(g)}
                    style={[styles.segment, gender === g && styles.segmentActive]}
                  >
                    <Text style={[styles.segmentText, gender === g && styles.segmentTextActive]}>
                      {g.charAt(0).toUpperCase() + g.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>About</Text>
              <TextInput
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
                multiline
                placeholder="e.g. Née Sharma. Born in 1950 in Delhi, India."
                value={details}
                onChangeText={setDetails}
              />

              {isOwner && (
                <>
                  <Text style={styles.fieldLabel}>Visibility</Text>
                  <View style={styles.segmentRow}>
                    {(['CONNECTIONS', 'PUBLIC', 'PRIVATE'] as const).map(v => (
                      <TouchableOpacity
                        key={v}
                        onPress={() => setVisibility(v)}
                        style={[styles.segment, visibility === v && styles.segmentActive]}
                      >
                        <Text style={[styles.segmentText, visibility === v && styles.segmentTextActive]}>
                          {v}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <RelationSelector
                currentMemberId={editingMember?.id}
                members={availableMembers}
                connections={connections}
                allowUserRequests={isOwner}
                value={{ fatherId, motherId, spouseId, childrenIds }}
                onChange={next => {
                  setFatherId(next.fatherId);
                  setMotherId(next.motherId);
                  setSpouseId(next.spouseId);
                  setChildrenIds(next.childrenIds);
                }}
              />

            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={closeModal} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
                <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Member'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f1f5f9' },
  fullContainer: { flex: 1, padding: 12, gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  treeWrapper: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  selectedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  selectedName: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#0f172a', marginRight: 8 },
  emptyCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 6
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  emptySub: { fontSize: 12.5, color: '#64748b', textAlign: 'center' },
  aboutCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12
  },
  aboutText: { fontSize: 13.5, lineHeight: 20, color: '#334155' },
  aboutFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10
  },
  aboutEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  aboutEditText: { color: '#ffffff', fontSize: 12.5, fontWeight: '600' },
  aboutCloseBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  aboutCloseText: { color: '#334155', fontSize: 12.5, fontWeight: '600' },
  heading: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10
  },
  addBtnText: { color: '#fff', fontSize: 12.5, fontWeight: '600' },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10
  },
  backBtnText: { color: '#2563eb', fontSize: 12, fontWeight: '600' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1
  },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '700' },
  name: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  vis: { fontSize: 11, color: '#475569', marginTop: 3 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { padding: 6 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', padding: 14 },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, maxHeight: '90%' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  rowTwo: { flexDirection: 'row', gap: 8 },
  fieldLabel: { fontSize: 11.5, fontWeight: '600', color: '#475569', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    backgroundColor: '#f8fafc',
    color: '#0f172a'
  },
  textArea: { minHeight: 72 },
  segmentRow: { flexDirection: 'row', gap: 6 },
  segment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center'
  },
  segmentActive: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  segmentText: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  segmentTextActive: { color: '#2563eb' },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
    gap: 8
  },
  pickerLabel: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  pickerValue: { flex: 1, fontSize: 13, color: '#0f172a', textAlign: 'right' },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  cancelText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  saveBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10 },
  saveText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  pickerOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  pickerSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    paddingBottom: 24
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  pickerOptionActive: { backgroundColor: '#eff6ff', borderRadius: 8 },
  pickerOptionText: { fontSize: 14, color: '#0f172a' },
  pickerGroupHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    paddingTop: 12,
    paddingBottom: 4,
    paddingHorizontal: 10
  }
});
