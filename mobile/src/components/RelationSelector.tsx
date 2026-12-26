import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Member, UserConnectionItem } from '../types';

export type MobileRelationRole = 'FATHER' | 'MOTHER' | 'SPOUSE' | 'SON' | 'DAUGHTER';

export interface MobileRelationValue {
  fatherId: string;
  motherId: string;
  spouseId: string;
  childrenIds: string[];
}

interface RelationSelectorProps {
  currentMemberId?: string;
  members: Member[];
  connections?: UserConnectionItem[];
  allowUserRequests?: boolean;
  value: MobileRelationValue;
  onChange: (next: MobileRelationValue) => void;
}

const ROLE_LABELS: Record<MobileRelationRole, string> = {
  FATHER: 'Father',
  MOTHER: 'Mother',
  SPOUSE: 'Spouse',
  SON: 'Son',
  DAUGHTER: 'Daughter'
};

export const RelationSelector: React.FC<RelationSelectorProps> = ({
  currentMemberId,
  members,
  connections = [],
  allowUserRequests = true,
  value,
  onChange
}) => {
  const availableRoles: MobileRelationRole[] = [
    ...(!value.fatherId ? (['FATHER'] as MobileRelationRole[]) : []),
    ...(!value.motherId ? (['MOTHER'] as MobileRelationRole[]) : []),
    ...(!value.spouseId ? (['SPOUSE'] as MobileRelationRole[]) : []),
    'SON',
    'DAUGHTER'
  ];

  const [role, setRole] = useState<MobileRelationRole>(availableRoles[0]);
  const [hideHierarchy, setHideHierarchy] = useState<boolean>(true);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [showMemberPicker, setShowMemberPicker] = useState(false);

  useEffect(() => {
    if (!availableRoles.includes(role)) {
      setRole(availableRoles[0]);
    }
  }, [value.fatherId, value.motherId, value.spouseId]);

  const alreadyLinkedIds = new Set<string>(
    [value.fatherId, value.motherId, value.spouseId, ...value.childrenIds].filter(Boolean)
  );

  const hierarchyIds = (() => {
    const visited = new Set<string>();
    const memberById = new Map(members.map(m => [m.id, m]));
    const queue: string[] = [];
    if (currentMemberId && memberById.has(currentMemberId)) {
      visited.add(currentMemberId);
      queue.push(currentMemberId);
    }
    alreadyLinkedIds.forEach(id => {
      if (!id.startsWith('user:') && memberById.has(id) && !visited.has(id)) {
        visited.add(id);
        queue.push(id);
      }
    });
    while (queue.length > 0) {
      const id = queue.shift()!;
      const m = memberById.get(id);
      if (!m) continue;
      const neighbors: string[] = [];
      if (m.fatherId) neighbors.push(m.fatherId);
      if (m.motherId) neighbors.push(m.motherId);
      if (m.spouseId) neighbors.push(m.spouseId);
      members.forEach(other => {
        if (other.fatherId === id || other.motherId === id || other.spouseId === id) {
          neighbors.push(other.id);
        }
      });
      for (const n of neighbors) {
        if (memberById.has(n) && !visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }
    return visited;
  })();

  const excludedMemberIds = hideHierarchy
    ? new Set<string>([...alreadyLinkedIds, ...hierarchyIds])
    : alreadyLinkedIds;

  const alreadyLinkedUserIds = new Set<string>(
    members
      .filter(m => excludedMemberIds.has(m.id) && m.linkedUserId)
      .map(m => m.linkedUserId as string)
  );

  const allAcceptedConnections = allowUserRequests
    ? connections.filter(c => c.status === 'ACCEPTED')
    : [];

  const acceptedConnections = allAcceptedConnections.filter(
    c =>
      !alreadyLinkedIds.has(`user:${c.otherUser.id}`) &&
      !alreadyLinkedUserIds.has(c.otherUser.id)
  );

  const others = members.filter(
    m => (!currentMemberId || m.id !== currentMemberId) && !excludedMemberIds.has(m.id)
  );
  const filteredMembers =
    role === 'FATHER' || role === 'SON'
      ? others.filter(m => m.gender === 'male')
      : role === 'MOTHER' || role === 'DAUGHTER'
      ? others.filter(m => m.gender === 'female')
      : others;

  const canPickUser = allowUserRequests && (role === 'FATHER' || role === 'MOTHER' || role === 'SPOUSE');

  const handleSelectMember = (selectedId: string) => {
    setShowMemberPicker(false);
    if (!selectedId) return;
    if (role === 'FATHER') {
      onChange({ ...value, fatherId: selectedId });
    } else if (role === 'MOTHER') {
      onChange({ ...value, motherId: selectedId });
    } else if (role === 'SPOUSE') {
      onChange({ ...value, spouseId: selectedId });
    } else if (!value.childrenIds.includes(selectedId)) {
      onChange({ ...value, childrenIds: [...value.childrenIds, selectedId] });
    }
  };

  const resolveLabel = (id: string) => {
    if (id.startsWith('user:')) {
      const uid = id.slice(5);
      const conn = allAcceptedConnections.find(c => c.otherUser.id === uid);
      return conn ? `${conn.otherUser.name} (Request)` : 'Connected User';
    }
    const m = members.find(x => x.id === id);
    return m ? `${m.firstName} ${m.lastName}` : 'Member';
  };

  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (value.fatherId) {
    chips.push({
      key: `father-${value.fatherId}`,
      label: `Father: ${resolveLabel(value.fatherId)}`,
      onRemove: () => onChange({ ...value, fatherId: '' })
    });
  }
  if (value.motherId) {
    chips.push({
      key: `mother-${value.motherId}`,
      label: `Mother: ${resolveLabel(value.motherId)}`,
      onRemove: () => onChange({ ...value, motherId: '' })
    });
  }
  if (value.spouseId) {
    chips.push({
      key: `spouse-${value.spouseId}`,
      label: `Spouse: ${resolveLabel(value.spouseId)}`,
      onRemove: () => onChange({ ...value, spouseId: '' })
    });
  }
  value.childrenIds.forEach(cid => {
    const child = members.find(m => m.id === cid);
    const childRole = child?.gender === 'female' ? 'Daughter' : 'Son';
    chips.push({
      key: `child-${cid}`,
      label: `${childRole}: ${resolveLabel(cid)}`,
      onRemove: () =>
        onChange({ ...value, childrenIds: value.childrenIds.filter(id => id !== cid) })
    });
  });

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionLabel}>Relations</Text>
        <TouchableOpacity
          onPress={() => setHideHierarchy(v => !v)}
          style={[styles.filterPill, hideHierarchy && styles.filterPillActive]}
          activeOpacity={0.7}
        >
          <Text style={[styles.filterPillText, hideHierarchy && styles.filterPillTextActive]}>
            {hideHierarchy ? 'Hiding tree relatives · Show all' : 'Showing all · Hide tree'}
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.dropdownRow}>
        <TouchableOpacity style={styles.dropdownBtn} onPress={() => setShowRolePicker(true)}>
          <Text style={styles.dropdownText} numberOfLines={1}>{ROLE_LABELS[role]}</Text>
          <Ionicons name="chevron-down" size={15} color="#64748b" />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.dropdownBtn, { flex: 1.4 }]} onPress={() => setShowMemberPicker(true)}>
          <Text style={styles.dropdownPlaceholder} numberOfLines={1}>
            Select {ROLE_LABELS[role]}...
          </Text>
          <Ionicons name="chevron-down" size={15} color="#64748b" />
        </TouchableOpacity>
      </View>

      {chips.length > 0 && (
        <View style={styles.chipsWrap}>
          {chips.map(ch => (
            <View key={ch.key} style={styles.chip}>
              <Text style={styles.chipText}>{ch.label}</Text>
              <TouchableOpacity onPress={ch.onRemove} style={{ paddingLeft: 4 }}>
                <Ionicons name="close-circle" size={15} color="#2563eb" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Role Picker Modal */}
      <Modal visible={showRolePicker} transparent animationType="fade" onRequestClose={() => setShowRolePicker(false)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select Relation Type</Text>
              <TouchableOpacity onPress={() => setShowRolePicker(false)}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>
            {availableRoles.map(r => (
              <TouchableOpacity
                key={r}
                style={[styles.option, role === r && styles.optionActive]}
                onPress={() => {
                  setRole(r);
                  setShowRolePicker(false);
                }}
              >
                <Text style={styles.optionText}>{ROLE_LABELS[r]}</Text>
                {role === r && <Ionicons name="checkmark" size={18} color="#2563eb" />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* Member Picker Modal (Gender-Filtered) */}
      <Modal visible={showMemberPicker} transparent animationType="fade" onRequestClose={() => setShowMemberPicker(false)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select {ROLE_LABELS[role]}</Text>
              <TouchableOpacity onPress={() => setShowMemberPicker(false)}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {filteredMembers.length === 0 && (!canPickUser || acceptedConnections.length === 0) ? (
                <Text style={styles.emptyText}>No matching members available.</Text>
              ) : null}

              {filteredMembers.map(m => (
                <TouchableOpacity
                  key={m.id}
                  style={styles.option}
                  onPress={() => handleSelectMember(m.id)}
                >
                  <Text style={styles.optionText}>
                    {m.firstName} {m.lastName}
                  </Text>
                </TouchableOpacity>
              ))}

              {canPickUser && acceptedConnections.length > 0 && (
                <>
                  <Text style={styles.groupHeader}>Connected Users (Send Request)</Text>
                  {acceptedConnections.map(c => (
                    <TouchableOpacity
                      key={`user:${c.otherUser.id}`}
                      style={styles.option}
                      onPress={() => handleSelectMember(`user:${c.otherUser.id}`)}
                    >
                      <Text style={styles.optionText}>
                        {c.otherUser.name} ({c.otherUser.email})
                      </Text>
                    </TouchableOpacity>
                  ))}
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
  container: { gap: 8, paddingTop: 4 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionLabel: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  filterPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1'
  },
  filterPillActive: { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' },
  filterPillText: { fontSize: 10.5, fontWeight: '600', color: '#475569' },
  filterPillTextActive: { color: '#1d4ed8' },
  dropdownRow: { flexDirection: 'row', gap: 8 },
  dropdownBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
    gap: 4
  },
  dropdownText: { fontSize: 13, fontWeight: '600', color: '#0f172a', flex: 1 },
  dropdownPlaceholder: { fontSize: 13, color: '#64748b', flex: 1 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  chipText: { fontSize: 11.5, fontWeight: '600', color: '#1e40af' },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    paddingBottom: 24
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  optionActive: { backgroundColor: '#eff6ff', borderRadius: 8 },
  optionText: { fontSize: 14, color: '#0f172a' },
  groupHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    paddingTop: 12,
    paddingBottom: 4,
    paddingHorizontal: 10
  },
  emptyText: { fontSize: 13, color: '#94a3b8', textAlign: 'center', paddingVertical: 16 }
});
