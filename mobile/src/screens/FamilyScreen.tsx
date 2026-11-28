import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Member } from '../types';
import { mobileApi } from '../services/api';

interface FamilyScreenProps {
  members: Member[];
  onRefresh: () => Promise<void>;
  showAddModal: boolean;
  setShowAddModal: (v: boolean) => void;
  editingMember: Member | null;
  setEditingMember: (m: Member | null) => void;
}

export const FamilyScreen: React.FC<FamilyScreenProps> = ({
  members,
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
  const [birthYear, setBirthYear] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [visibility, setVisibility] = useState<'CONNECTIONS' | 'PUBLIC' | 'PRIVATE'>('CONNECTIONS');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingMember) {
      setFirstName(editingMember.firstName);
      setLastName(editingMember.lastName);
      setGender((editingMember.gender as 'male' | 'female' | 'other') || 'other');
      setBirthYear(editingMember.birthYear ? String(editingMember.birthYear) : '');
      setBirthPlace(editingMember.birthPlace || '');
      setVisibility(editingMember.visibility || 'CONNECTIONS');
    } else {
      setFirstName('');
      setLastName('');
      setGender('male');
      setBirthYear('');
      setBirthPlace('');
      setVisibility('CONNECTIONS');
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
      const payload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        birthYear: birthYear ? parseInt(birthYear, 10) : null,
        birthPlace: birthPlace.trim() || null,
        visibility
      };
      if (editingMember) {
        await mobileApi.updateMember(editingMember.id, payload);
      } else {
        await mobileApi.createMember(payload);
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

      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingMember ? 'Edit Family Member' : 'Add Family Member'}
            </Text>
            <TextInput style={styles.input} placeholder="First Name *" value={firstName} onChangeText={setFirstName} />
            <TextInput style={styles.input} placeholder="Last Name *" value={lastName} onChangeText={setLastName} />

            <View style={styles.segmentRow}>
              {(['male', 'female', 'other'] as const).map(g => (
                <TouchableOpacity
                  key={g}
                  onPress={() => setGender(g)}
                  style={[styles.segment, gender === g && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, gender === g && styles.segmentTextActive]}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Birth Year (optional)"
              keyboardType="numeric"
              value={birthYear}
              onChangeText={setBirthYear}
            />
            <TextInput
              style={styles.input}
              placeholder="Birthplace (optional)"
              value={birthPlace}
              onChangeText={setBirthPlace}
            />

            <View style={styles.segmentRow}>
              {(['CONNECTIONS', 'PUBLIC', 'PRIVATE'] as const).map(v => (
                <TouchableOpacity
                  key={v}
                  onPress={() => setVisibility(v)}
                  style={[styles.segment, visibility === v && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, visibility === v && styles.segmentTextActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={closeModal} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
                <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save'}</Text>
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
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 18, gap: 10 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: '#f8fafc'
  },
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
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  cancelText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  saveBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10 },
  saveText: { color: '#fff', fontSize: 13, fontWeight: '600' }
});
