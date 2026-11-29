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
  const [maidenName, setMaidenName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [deathPlace, setDeathPlace] = useState('');
  const [visibility, setVisibility] = useState<'CONNECTIONS' | 'PUBLIC' | 'PRIVATE'>('CONNECTIONS');
  const [bio, setBio] = useState('');
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');
  const [spouseId, setSpouseId] = useState('');
  const [pickerField, setPickerField] = useState<RelationPickerField>(null);
  const [saving, setSaving] = useState(false);

  const syncForm = () => {
    const parts = (user?.name || '').trim().split(/\s+/);
    const m = user?.member || members.find(x => x.linkedUserId === user?.id) || null;
    setFirstName(m?.firstName || parts[0] || '');
    setLastName(m?.lastName ?? parts.slice(1).join(' '));
    setMaidenName(m?.maidenName || '');
    setGender((m?.gender as 'male' | 'female' | 'other') || 'male');
    setBirthYear(m?.birthYear ? String(m.birthYear) : '');
    setDeathYear(m?.deathYear ? String(m.deathYear) : '');
    setBirthPlace(m?.birthPlace || '');
    setDeathPlace(m?.deathPlace || '');
    setVisibility(m?.visibility || 'CONNECTIONS');
    setBio(m?.bio || '');
    setFatherId(m?.fatherId || '');
    setMotherId(m?.motherId || '');
    setSpouseId(m?.spouseId || '');
  };

  useEffect(() => {
    syncForm();
    if (isOnboarding) setEditing(true);
  }, [user, members.length, isOnboarding]);

  const acceptedConnections = connections.filter(c => c.status === 'ACCEPTED');
  const potentialFathers = members.filter(
    m => (!selfMember || m.id !== selfMember.id) && (m.gender === 'male' || m.gender === 'other')
  );
  const potentialMothers = members.filter(
    m => (!selfMember || m.id !== selfMember.id) && (m.gender === 'female' || m.gender === 'other')
  );
  const potentialSpouses = members.filter(m => !selfMember || m.id !== selfMember.id);

  const getRelationLabel = (val: string) => {
    if (!val) return 'None';
    if (val.startsWith('user:')) {
      const uid = val.slice(5);
      const conn = acceptedConnections.find(c => c.otherUser.id === uid);
      return conn ? `${conn.otherUser.name} (Send Request)` : 'Connected User';
    }
    const found = members.find(m => m.id === val);
    return found ? `${found.firstName} ${found.lastName}` : 'Selected';
  };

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
        maidenName: maidenName.trim() || null,
        gender,
        birthYear: birthYear.trim() ? parseInt(birthYear.trim(), 10) : null,
        deathYear: deathYear.trim() ? parseInt(deathYear.trim(), 10) : null,
        birthPlace: birthPlace.trim() || null,
        deathPlace: deathPlace.trim() || null,
        visibility,
        bio: bio.trim() || null,
        fatherId: isUserFather ? selfMember?.fatherId || null : fatherId || null,
        motherId: isUserMother ? selfMember?.motherId || null : motherId || null,
        spouseId: isUserSpouse ? selfMember?.spouseId || null : spouseId || null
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
              {selfMember?.bio ? <Text style={styles.bio}>{selfMember.bio}</Text> : null}

              <View style={styles.infoGrid}>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Gender</Text>
                  <Text style={styles.infoVal}>{selfMember?.gender || '—'}</Text>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Visibility</Text>
                  <Text style={styles.infoVal}>{selfMember?.visibility || 'CONNECTIONS'}</Text>
                </View>
                {(selfMember?.birthYear || selfMember?.deathYear) ? (
                  <View style={styles.infoBox}>
                    <Text style={styles.infoLabel}>Years</Text>
                    <Text style={styles.infoVal}>
                      {selfMember.birthYear || '?'} – {selfMember.deathYear || 'Present'}
                    </Text>
                  </View>
                ) : null}
                {selfMember?.birthPlace ? (
                  <View style={styles.infoBox}>
                    <Text style={styles.infoLabel}>Birthplace</Text>
                    <Text style={styles.infoVal}>{selfMember.birthPlace}</Text>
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

              <Text style={styles.fieldLabel}>Maiden Name (Optional)</Text>
              <TextInput style={styles.input} value={maidenName} onChangeText={setMaidenName} placeholder="Maiden Name" />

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

              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Birth Year</Text>
                  <TextInput
                    style={styles.input}
                    value={birthYear}
                    onChangeText={setBirthYear}
                    keyboardType="numeric"
                    placeholder="e.g. 1990"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Death Year</Text>
                  <TextInput
                    style={styles.input}
                    value={deathYear}
                    onChangeText={setDeathYear}
                    keyboardType="numeric"
                    placeholder="Optional"
                  />
                </View>
              </View>

              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Birthplace</Text>
                  <TextInput style={styles.input} value={birthPlace} onChangeText={setBirthPlace} placeholder="Birthplace" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Death Place</Text>
                  <TextInput style={styles.input} value={deathPlace} onChangeText={setDeathPlace} placeholder="Optional" />
                </View>
              </View>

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
                <>
                  <Text style={styles.fieldLabel}>Family Links</Text>
                  <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerField('father')}>
                    <Text style={styles.pickerLabel}>Father</Text>
                    <Text style={styles.pickerValue} numberOfLines={1}>{getRelationLabel(fatherId)}</Text>
                    <Ionicons name="chevron-down" size={16} color="#64748b" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerField('mother')}>
                    <Text style={styles.pickerLabel}>Mother</Text>
                    <Text style={styles.pickerValue} numberOfLines={1}>{getRelationLabel(motherId)}</Text>
                    <Ionicons name="chevron-down" size={16} color="#64748b" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerField('spouse')}>
                    <Text style={styles.pickerLabel}>Spouse</Text>
                    <Text style={styles.pickerValue} numberOfLines={1}>{getRelationLabel(spouseId)}</Text>
                    <Ionicons name="chevron-down" size={16} color="#64748b" />
                  </TouchableOpacity>
                </>
              )}

              <Text style={styles.fieldLabel}>Biography / Life Story</Text>
              <TextInput
                style={[styles.input, { height: 76, textAlignVertical: 'top' }]}
                multiline
                value={bio}
                onChangeText={setBio}
                placeholder="Tell your family a little about yourself..."
              />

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

      <Modal visible={pickerField !== null} animationType="fade" transparent onRequestClose={() => setPickerField(null)}>
        <View style={styles.pickerOverlay}>
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Select {pickerField === 'father' ? 'Father' : pickerField === 'mother' ? 'Mother' : 'Spouse'}
              </Text>
              <TouchableOpacity onPress={() => setPickerField(null)}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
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
                  <Text style={styles.pickerOptionText}>{m.firstName} {m.lastName}</Text>
                  {pickerValue === m.id && <Ionicons name="checkmark" size={18} color="#2563eb" />}
                </TouchableOpacity>
              ))}
              {acceptedConnections.length > 0 && (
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
                        <Text style={styles.pickerOptionText}>{c.otherUser.name}</Text>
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
