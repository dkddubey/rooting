import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Member, UserConnectionItem } from '../types';
import { mobileApi } from '../services/api';
import { RelationSelector } from '../components/RelationSelector';

interface ProfileScreenProps {
  isOnboarding?: boolean;
  members?: Member[];
  connections?: UserConnectionItem[];
  onDataUpdated?: () => Promise<void>;
}

type RelationPickerField = 'father' | 'mother' | 'spouse' | null;

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  isOnboarding = false,
  members = [],
  connections = [],
  onDataUpdated
}) => {
  const { user, updateProfile, logout } = useAuth();
  const selfMember = user?.member || members.find(m => m.linkedUserId === user?.id) || null;

  const [editing, setEditing] = useState(isOnboarding);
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

  const syncForm = () => {
    const parts = (user?.name || '').trim().split(/\s+/);
    const m = user?.member || members.find(x => x.linkedUserId === user?.id) || null;
    setFirstName(m?.firstName || parts[0] || '');
    setLastName(m?.lastName ?? parts.slice(1).join(' '));
    setGender((m?.gender as 'male' | 'female' | 'other') || 'male');
    setDetails(m?.details || '');
    setVisibility(m?.visibility || 'CONNECTIONS');
    setFatherId(m?.fatherId || '');
    setMotherId(m?.motherId || '');
    setSpouseId(m?.spouseId || '');
    setChildrenIds(
      m ? members.filter(x => x.fatherId === m.id || x.motherId === m.id).map(x => x.id) : []
    );
  };

  useEffect(() => {
    syncForm();
    if (isOnboarding) setEditing(true);
  }, [user, members.length, isOnboarding]);

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Missing fields', 'First Name and Last Name are required.');
      return;
    }
    setSaving(true);
    try {
      const isUserFather = fatherId.startsWith('user:');
      const isUserMother = motherId.startsWith('user:');
      const isUserSpouse = spouseId.startsWith('user:');

      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        details: details.trim() || null,
        visibility,
        fatherId: isUserFather ? selfMember?.fatherId || null : fatherId || null,
        motherId: isUserMother ? selfMember?.motherId || null : motherId || null,
        spouseId: isUserSpouse ? selfMember?.spouseId || null : spouseId || null,
        childrenIds
      });

      if (isUserFather) await mobileApi.sendRelationshipRequest(fatherId.slice(5), 'FATHER', selfMember?.id);
      if (isUserMother) await mobileApi.sendRelationshipRequest(motherId.slice(5), 'MOTHER', selfMember?.id);
      if (isUserSpouse) await mobileApi.sendRelationshipRequest(spouseId.slice(5), 'SPOUSE', selfMember?.id);

      if (onDataUpdated) await onDataUpdated();
      if (!isOnboarding) setEditing(false);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {isOnboarding && (
        <View style={styles.onboardingBanner}>
          <Text style={styles.onboardingTitle}>Complete Your Profile</Text>
          <Text style={styles.onboardingDesc}>
            Fill in your mandatory member details (First Name, Last Name, Gender) to create your profile in the family tree. You can add optional details now or anytime later.
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.cover} />
        <View style={styles.body}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {`${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() ||
                user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() ||
                '?'}
            </Text>
          </View>

          {!editing ? (
            <>
              <Text style={styles.name}>
                {selfMember ? `${selfMember.firstName} ${selfMember.lastName}` : user?.name}
              </Text>
              <Text style={styles.email}>{user?.email}</Text>

              <View style={styles.infoGrid}>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Gender</Text>
                  <Text style={styles.infoVal}>{selfMember?.gender || '—'}</Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Visibility</Text>
                  <Text style={styles.infoVal}>{selfMember?.visibility || 'CONNECTIONS'}</Text>
                </View>
                {selfMember?.details ? (
                  <View style={styles.infoBox}>
                    <Text style={styles.infoLabel}>Details</Text>
                    <Text style={styles.infoVal}>{selfMember.details}</Text>
                  </View>
                ) : null}
              </View>

              <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
                <Ionicons name="create-outline" size={15} color="#334155" />
                <Text style={styles.editBtnText}>Edit Profile</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.form}>
              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>First Name *</Text>
                  <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder="First Name *" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Last Name *</Text>
                  <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Last Name *" />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Gender *</Text>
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
                value={details}
                onChangeText={setDetails}
                placeholder="e.g. Born in 1990 in Delhi, India."
              />

              <Text style={styles.fieldLabel}>Visibility</Text>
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

              {!isOnboarding && (
                <RelationSelector
                  currentMemberId={selfMember?.id}
                  members={members}
                  connections={connections}
                  value={{ fatherId, motherId, spouseId, childrenIds }}
                  onChange={next => {
                    setFatherId(next.fatherId);
                    setMotherId(next.motherId);
                    setSpouseId(next.spouseId);
                    setChildrenIds(next.childrenIds);
                  }}
                />
              )}

              <View style={styles.row}>
                {!isOnboarding && (
                  <TouchableOpacity
                    onPress={() => {
                      syncForm();
                      setEditing(false);
                    }}
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
                  <Text style={styles.saveText}>
                    {saving ? 'Saving...' : isOnboarding ? 'Create Member Profile' : 'Save Profile'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Ionicons name="log-out-outline" size={18} color="#dc2626" />
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f1f5f9' },
  content: { padding: 14, gap: 14, paddingBottom: 28 },
  onboardingBanner: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 14,
    padding: 14
  },
  onboardingTitle: { fontSize: 15, fontWeight: '700', color: '#1e3a8a' },
  onboardingDesc: { fontSize: 12.5, color: '#1d4ed8', marginTop: 4, lineHeight: 18 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2
  },
  cover: { height: 70, backgroundColor: '#2563eb' },
  body: { paddingHorizontal: 16, paddingBottom: 20, alignItems: 'center' },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1d4ed8',
    borderWidth: 4,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -36,
    marginBottom: 10
  },
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  name: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  email: { fontSize: 13, color: '#64748b', marginTop: 2 },
  bio: { fontSize: 13.5, color: '#334155', textAlign: 'center', marginTop: 10 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, width: '100%', marginTop: 14 },
  infoBox: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10
  },
  infoLabel: { fontSize: 10.5, fontWeight: '600', color: '#94a3b8', textTransform: 'uppercase' },
  infoVal: { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 2, textTransform: 'capitalize' },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc'
  },
  editBtnText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  form: { width: '100%', gap: 10, marginTop: 10 },
  rowTwo: { flexDirection: 'row', gap: 8 },
  fieldLabel: { fontSize: 11.5, fontWeight: '600', color: '#475569', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    backgroundColor: '#f8fafc',
    color: '#0f172a'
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
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  cancelText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  saveBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10 },
  saveText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#fecaca'
  },
  logoutText: { color: '#dc2626', fontSize: 14, fontWeight: '600' },
  pickerOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  pickerSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    paddingBottom: 24
  },
  pickerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  pickerTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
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
