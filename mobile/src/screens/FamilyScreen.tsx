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
  const [maidenName, setMaidenName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [deathPlace, setDeathPlace] = useState('');
  const [bio, setBio] = useState('');
  const [visibility, setVisibility] = useState<'CONNECTIONS' | 'PUBLIC' | 'PRIVATE'>('CONNECTIONS');
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');
  const [spouseId, setSpouseId] = useState('');
  const [pickerField, setPickerField] = useState<RelationPickerField>(null);
  const [saving, setSaving] = useState(false);

  const availableMembers = treeMembers && treeMembers.length > 0 ? treeMembers : members;
  const acceptedConnections = connections.filter(c => c.status === 'ACCEPTED');
  const isOwner = !editingMember || editingMember.ownerUserId === user?.id;

  useEffect(() => {
    if (editingMember) {
      setFirstName(editingMember.firstName);
      setLastName(editingMember.lastName);
      setMaidenName(editingMember.maidenName || '');
      setGender((editingMember.gender as 'male' | 'female' | 'other') || 'other');
      setBirthYear(editingMember.birthYear ? String(editingMember.birthYear) : '');
      setDeathYear(editingMember.deathYear ? String(editingMember.deathYear) : '');
      setBirthPlace(editingMember.birthPlace || '');
      setDeathPlace(editingMember.deathPlace || '');
      setBio(editingMember.bio || '');
      setVisibility(editingMember.visibility || 'CONNECTIONS');
      setFatherId(editingMember.fatherId || '');
      setMotherId(editingMember.motherId || '');
      setSpouseId(editingMember.spouseId || '');
    } else {
      setFirstName('');
      setLastName('');
      setMaidenName('');
      setGender('male');
      setBirthYear('');
      setDeathYear('');
      setBirthPlace('');
      setDeathPlace('');
      setBio('');
      setVisibility('CONNECTIONS');
      setFatherId('');
      setMotherId('');
      setSpouseId('');
    }
    setPickerField(null);
  }, [editingMember, showAddModal]);

  const closeModal = () => {
    setPickerField(null);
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
        maidenName: maidenName.trim() || null,
        gender,
        birthYear: birthYear.trim() ? parseInt(birthYear.trim(), 10) : null,
        deathYear: deathYear.trim() ? parseInt(deathYear.trim(), 10) : null,
        birthPlace: birthPlace.trim() || null,
        deathPlace: deathPlace.trim() || null,
        bio: bio.trim() || null,
        ...(isOwner ? { visibility } : {}),
        fatherId: isUserFather ? editingMember?.fatherId || null : fatherId || null,
        motherId: isUserMother ? editingMember?.motherId || null : motherId || null,
        spouseId: isUserSpouse ? editingMember?.spouseId || null : spouseId || null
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

  const potentialFathers = availableMembers.filter(
    m => (!editingMember || m.id !== editingMember.id) && (m.gender === 'male' || m.gender === 'other')
  );
  const potentialMothers = availableMembers.filter(
    m => (!editingMember || m.id !== editingMember.id) && (m.gender === 'female' || m.gender === 'other')
  );
  const potentialSpouses = availableMembers.filter(
    m => !editingMember || m.id !== editingMember.id
  );

  const getRelationLabel = (val: string) => {
    if (!val) return 'None';
    if (val.startsWith('user:')) {
      const uid = val.slice(5);
      const conn = acceptedConnections.find(c => c.otherUser.id === uid);
      return conn ? `${conn.otherUser.name} (Send Request)` : 'Connected User';
    }
    const found = availableMembers.find(m => m.id === val);
    if (!found) return 'Selected';
    return `${found.firstName} ${found.lastName}${found.birthYear ? ` (${found.birthYear})` : ''}`;
  };

  const pickerCandidates =
    pickerField === 'father'
      ? potentialFathers
      : pickerField === 'mother'
      ? potentialMothers
      : potentialSpouses;

  const pickerValue =
    pickerField === 'father' ? fatherId : pickerField === 'mother' ? motherId : spouseId;

  const setPickerValue = (val: string) => {
    if (pickerField === 'father') setFatherId(val);
    else if (pickerField === 'mother') setMotherId(val);
    else if (pickerField === 'spouse') setSpouseId(val);
    setPickerField(null);
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.heading}>Family Members ({members.length})</Text>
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
        </View>

        {members.map(m => {
          const isMale = m.gender === 'male';
          const isFemale = m.gender === 'female';
          const bg = isMale ? '#dbeafe' : isFemale ? '#ffe4e6' : '#f1f5f9';
          const fg = isMale ? '#1d4ed8' : isFemale ? '#be123c' : '#334155';
          const initials = `${m.firstName?.[0] || ''}${m.lastName?.[0] || ''}`.toUpperCase();

          return (
            <View key={m.id} style={styles.card}>
              <View style={[styles.avatar, { backgroundColor: bg }]}>
                <Text style={[styles.avatarText, { color: fg }]}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>
                  {m.firstName} {m.lastName} {m.linkedUserId === user?.id ? '(You)' : ''}
                </Text>
                <Text style={styles.meta}>
                  {m.gender}
                  {m.birthYear ? ` · b. ${m.birthYear}` : ''}
                  {m.deathYear ? ` – d. ${m.deathYear}` : ''}
                  {m.birthPlace ? ` · ${m.birthPlace}` : ''}
                </Text>
                <Text style={styles.vis}>
                  {m.visibility || 'CONNECTIONS'}
                  {m.linkedUser ? ` · Linked: ${m.linkedUser.email}` : ''}
                </Text>
              </View>
              {m.ownerUserId === user?.id && (
                <View style={styles.rowActions}>
                  <TouchableOpacity
                    onPress={() => {
                      setEditingMember(m);
                      setShowAddModal(true);
                    }}
                    style={styles.iconBtn}
                  >
                    <Ionicons name="create-outline" size={18} color="#2563eb" />
                  </TouchableOpacity>
                  {m.linkedUserId !== user?.id && (
                    <TouchableOpacity onPress={() => handleDelete(m)} style={styles.iconBtn}>
                      <Ionicons name="trash-outline" size={18} color="#dc2626" />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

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

              <Text style={styles.fieldLabel}>Maiden Name (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Sharma"
                value={maidenName}
                onChangeText={setMaidenName}
              />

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

              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Birth Year</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. 1950"
                    keyboardType="numeric"
                    value={birthYear}
                    onChangeText={setBirthYear}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Death Year</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Optional"
                    keyboardType="numeric"
                    value={deathYear}
                    onChangeText={setDeathYear}
                  />
                </View>
              </View>

              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Birthplace</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Delhi, India"
                    value={birthPlace}
                    onChangeText={setBirthPlace}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Death Place</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Optional"
                    value={deathPlace}
                    onChangeText={setDeathPlace}
                  />
                </View>
              </View>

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

              <Text style={styles.fieldLabel}>Family Connections</Text>
              <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerField('father')}>
                <Text style={styles.pickerLabel}>Father</Text>
                <Text style={styles.pickerValue} numberOfLines={1}>
                  {getRelationLabel(fatherId)}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerField('mother')}>
                <Text style={styles.pickerLabel}>Mother</Text>
                <Text style={styles.pickerValue} numberOfLines={1}>
                  {getRelationLabel(motherId)}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerField('spouse')}>
                <Text style={styles.pickerLabel}>Spouse / Partner</Text>
                <Text style={styles.pickerValue} numberOfLines={1}>
                  {getRelationLabel(spouseId)}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Biography / Life Story</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Brief story, career, or family notes..."
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                value={bio}
                onChangeText={setBio}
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

      {/* Relation Picker Sub-Modal */}
      <Modal
        visible={pickerField !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setPickerField(null)}
      >
        <View style={styles.pickerOverlay}>
          <View style={styles.pickerSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Select {pickerField === 'father' ? 'Father' : pickerField === 'mother' ? 'Mother' : 'Spouse'}
              </Text>
              <TouchableOpacity onPress={() => setPickerField(null)}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              <TouchableOpacity
                style={[styles.pickerOption, pickerValue === '' && styles.pickerOptionActive]}
                onPress={() => setPickerValue('')}
              >
                <Text style={styles.pickerOptionText}>None</Text>
                {pickerValue === '' && <Ionicons name="checkmark" size={18} color="#2563eb" />}
              </TouchableOpacity>

              {pickerCandidates.map(m => (
                <TouchableOpacity
                  key={m.id}
                  style={[styles.pickerOption, pickerValue === m.id && styles.pickerOptionActive]}
                  onPress={() => setPickerValue(m.id)}
                >
                  <Text style={styles.pickerOptionText}>
                    {m.firstName} {m.lastName}
                    {m.birthYear ? ` (${m.birthYear})` : ''}
                  </Text>
                  {pickerValue === m.id && <Ionicons name="checkmark" size={18} color="#2563eb" />}
                </TouchableOpacity>
              ))}

              {isOwner && acceptedConnections.length > 0 && (
                <>
                  <Text style={styles.pickerGroupHeader}>Connected Users (Send Request)</Text>
                  {acceptedConnections.map(c => {
                    const val = `user:${c.otherUser.id}`;
                    return (
                      <TouchableOpacity
                        key={val}
                        style={[styles.pickerOption, pickerValue === val && styles.pickerOptionActive]}
                        onPress={() => setPickerValue(val)}
                      >
                        <Text style={styles.pickerOptionText}>
                          {c.otherUser.name} ({c.otherUser.email})
                        </Text>
                        {pickerValue === val && <Ionicons name="checkmark" size={18} color="#2563eb" />}
                      </TouchableOpacity>
                    );
                  })}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f1f5f9' },
  content: { padding: 14, gap: 10, paddingBottom: 24 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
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
