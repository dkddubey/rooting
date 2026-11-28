import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Member } from '../types';

interface MemberTreeViewProps {
  members: Member[];
  selectedMember: Member;
  onSelect: (member: Member) => void;
}

export const MemberTreeView: React.FC<MemberTreeViewProps> = ({
  members,
  selectedMember,
  onSelect
}) => {
  const [upLevels, setUpLevels] = useState(2);
  const [downLevels, setDownLevels] = useState(2);

  const memberMap = new Map(members.map(m => [m.id, m]));
  const getChildrenOf = (id: string) =>
    members.filter(m => m.fatherId === id || m.motherId === id);

  const father = selectedMember.fatherId ? memberMap.get(selectedMember.fatherId) : undefined;
  const mother = selectedMember.motherId ? memberMap.get(selectedMember.motherId) : undefined;
  const spouse = selectedMember.spouseId ? memberMap.get(selectedMember.spouseId) : undefined;
  const children = getChildrenOf(selectedMember.id);

  if (!father && !mother && !spouse && children.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          No parents, spouse, or children linked to {selectedMember.firstName} yet.
        </Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.controlsRow}>
        <View style={styles.controlPill}>
          <Text style={styles.controlLabel}>Upper</Text>
          <TouchableOpacity onPress={() => setUpLevels(v => Math.max(0, v - 1))} style={styles.stepBtn}>
            <Text style={styles.stepText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.levelVal}>{upLevels}</Text>
          <TouchableOpacity onPress={() => setUpLevels(v => Math.min(6, v + 1))} style={styles.stepBtn}>
            <Text style={styles.stepText}>+</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.controlPill}>
          <Text style={styles.controlLabel}>Lower</Text>
          <TouchableOpacity onPress={() => setDownLevels(v => Math.max(0, v - 1))} style={styles.stepBtn}>
            <Text style={styles.stepText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.levelVal}>{downLevels}</Text>
          <TouchableOpacity onPress={() => setDownLevels(v => Math.min(6, v + 1))} style={styles.stepBtn}>
            <Text style={styles.stepText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.treeContainer}>
          <UpperBranch
            person={selectedMember}
            remaining={upLevels}
            memberMap={memberMap}
            selectedId={selectedMember.id}
            onSelect={onSelect}
          />

          <View style={styles.rowCenter}>
            <NodeCard person={selectedMember} role="Selected" selectedId={selectedMember.id} onSelect={onSelect} />
            {spouse && (
              <>
                <View style={[styles.hLine, { backgroundColor: '#fda4af' }]} />
                <NodeCard person={spouse} role="Spouse" selectedId={selectedMember.id} onSelect={onSelect} />
              </>
            )}
          </View>

          <LowerBranch
            person={selectedMember}
            remaining={downLevels}
            depth={1}
            getChildrenOf={getChildrenOf}
            selectedId={selectedMember.id}
            onSelect={onSelect}
          />
        </View>
      </ScrollView>
    </View>
  );
};

function UpperBranch({
  person,
  remaining,
  memberMap,
  selectedId,
  onSelect,
  visited = new Set()
}: {
  person: Member;
  remaining: number;
  memberMap: Map<string, Member>;
  selectedId: string;
  onSelect: (m: Member) => void;
  visited?: Set<string>;
}) {
  if (remaining <= 0) return null;
  const father = person.fatherId && !visited.has(person.fatherId) ? memberMap.get(person.fatherId) : undefined;
  const mother = person.motherId && !visited.has(person.motherId) ? memberMap.get(person.motherId) : undefined;
  if (!father && !mother) return null;

  const nextVisited = new Set(visited);
  if (father) nextVisited.add(father.id);
  if (mother) nextVisited.add(mother.id);

  return (
    <View style={styles.colCenter}>
      <View style={styles.rowEnd}>
        {father && (
          <View style={styles.colCenter}>
            <UpperBranch person={father} remaining={remaining - 1} memberMap={memberMap} selectedId={selectedId} onSelect={onSelect} visited={nextVisited} />
            <NodeCard person={father} role="Father" selectedId={selectedId} onSelect={onSelect} />
          </View>
        )}
        {father && mother && <View style={styles.hLine} />}
        {mother && (
          <View style={styles.colCenter}>
            <UpperBranch person={mother} remaining={remaining - 1} memberMap={memberMap} selectedId={selectedId} onSelect={onSelect} visited={nextVisited} />
            <NodeCard person={mother} role="Mother" selectedId={selectedId} onSelect={onSelect} />
          </View>
        )}
      </View>
      <View style={styles.vLine} />
    </View>
  );
}

function LowerBranch({
  person,
  remaining,
  depth,
  getChildrenOf,
  selectedId,
  onSelect,
  visited = new Set()
}: {
  person: Member;
  remaining: number;
  depth: number;
  getChildrenOf: (id: string) => Member[];
  selectedId: string;
  onSelect: (m: Member) => void;
  visited?: Set<string>;
}) {
  if (remaining <= 0) return null;
  const children = getChildrenOf(person.id).filter(c => !visited.has(c.id));
  if (children.length === 0) return null;

  const nextVisited = new Set(visited);
  children.forEach(c => nextVisited.add(c.id));

  const roleFor = (c: Member) => {
    if (depth === 1) return c.gender === 'female' ? 'Daughter' : c.gender === 'male' ? 'Son' : 'Child';
    if (depth === 2) return c.gender === 'female' ? 'Granddaughter' : c.gender === 'male' ? 'Grandson' : 'Grandchild';
    return 'Descendant';
  };

  return (
    <View style={styles.colCenter}>
      <View style={styles.vLine} />
      <View style={styles.rowStart}>
        {children.map(child => (
          <View key={child.id} style={[styles.colCenter, { marginHorizontal: 6 }]}>
            <NodeCard person={child} role={roleFor(child)} selectedId={selectedId} onSelect={onSelect} />
            <LowerBranch
              person={child}
              remaining={remaining - 1}
              depth={depth + 1}
              getChildrenOf={getChildrenOf}
              selectedId={selectedId}
              onSelect={onSelect}
              visited={nextVisited}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function NodeCard({
  person,
  role,
  selectedId,
  onSelect
}: {
  person: Member;
  role: string;
  selectedId: string;
  onSelect: (m: Member) => void;
}) {
  const isSelected = person.id === selectedId;
  return (
    <TouchableOpacity
      onPress={() => onSelect(person)}
      style={[styles.node, isSelected ? styles.nodeSelected : styles.nodeDefault]}
      activeOpacity={0.8}
    >
      <Text style={[styles.roleText, isSelected && styles.roleTextSelected]}>{role.toUpperCase()}</Text>
      <Text style={[styles.nameText, isSelected && styles.nameTextSelected]} numberOfLines={1}>
        {person.firstName} {person.lastName}
      </Text>
      {person.birthYear ? (
        <Text style={[styles.yearText, isSelected && styles.roleTextSelected]}>b. {person.birthYear}</Text>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  controlsRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginBottom: 8 },
  controlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  controlLabel: { fontSize: 11, fontWeight: '600', color: '#475569' },
  stepBtn: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepText: { fontSize: 13, fontWeight: '700', color: '#334155' },
  levelVal: { fontSize: 12, fontWeight: '700', color: '#0f172a', minWidth: 14, textAlign: 'center' },
  scrollContent: { paddingVertical: 8, paddingHorizontal: 4, flexGrow: 1, justifyContent: 'center' },
  treeContainer: { alignItems: 'center' },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  rowStart: { flexDirection: 'row', alignItems: 'flex-start' },
  rowEnd: { flexDirection: 'row', alignItems: 'flex-end' },
  colCenter: { alignItems: 'center' },
  hLine: { width: 16, height: 2, backgroundColor: '#cbd5e1' },
  vLine: { width: 2, height: 18, backgroundColor: '#cbd5e1' },
  node: {
    minWidth: 130,
    maxWidth: 165,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1
  },
  nodeDefault: { backgroundColor: '#ffffff', borderColor: '#e2e8f0' },
  nodeSelected: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  roleText: { fontSize: 9, fontWeight: '700', color: '#94a3b8' },
  roleTextSelected: { color: '#dbeafe' },
  nameText: { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 1 },
  nameTextSelected: { color: '#ffffff' },
  yearText: { fontSize: 10, color: '#64748b', marginTop: 1 },
  emptyBox: { paddingVertical: 20, alignItems: 'center' },
  emptyText: { fontSize: 12, color: '#64748b', textAlign: 'center' }
});
