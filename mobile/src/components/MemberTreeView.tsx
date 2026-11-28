import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Member } from '../types';

interface MemberTreeViewProps {
  members: Member[];
  selectedMember: Member;
  onSelect: (member: Member) => void;
}

interface TierItem {
  member: Member;
  role: string;
}

export const MemberTreeView: React.FC<MemberTreeViewProps> = ({
  members,
  selectedMember,
  onSelect
}) => {
  const [upLevels, setUpLevels] = useState(2);
  const [downLevels, setDownLevels] = useState(2);

  const memberMap = useMemo(() => new Map(members.map(m => [m.id, m])), [members]);

  const { upperTiers, spouse, lowerTiers, hasMoreUp, hasMoreDown } = useMemo(() => {
    const getChildrenOf = (id: string) =>
      members.filter(m => m.fatherId === id || m.motherId === id);

    // Build upper tiers: level 1 = Parents, level 2 = Grandparents, ...
    const up: Array<{ label: string; items: TierItem[] }> = [];
    const visitedUp = new Set<string>([selectedMember.id]);
    let currentUp: Member[] = [selectedMember];

    for (let lvl = 1; lvl <= upLevels; lvl++) {
      const nextItems: TierItem[] = [];
      const nextQueue: Member[] = [];

      for (const person of currentUp) {
        if (person.fatherId && !visitedUp.has(person.fatherId)) {
          const f = memberMap.get(person.fatherId);
          if (f) {
            visitedUp.add(f.id);
            nextQueue.push(f);
            nextItems.push({
              member: f,
              role: lvl === 1 ? 'Father' : lvl === 2 ? 'Grandfather' : 'Ancestor'
            });
          }
        }
        if (person.motherId && !visitedUp.has(person.motherId)) {
          const m = memberMap.get(person.motherId);
          if (m) {
            visitedUp.add(m.id);
            nextQueue.push(m);
            nextItems.push({
              member: m,
              role: lvl === 1 ? 'Mother' : lvl === 2 ? 'Grandmother' : 'Ancestor'
            });
          }
        }
      }

      if (nextItems.length === 0) break;
      const tierLabel =
        lvl === 1 ? 'Parents' : lvl === 2 ? 'Grandparents' : `Generation +${lvl}`;
      up.unshift({ label: tierLabel, items: nextItems });
      currentUp = nextQueue;
    }

    const sp = selectedMember.spouseId ? memberMap.get(selectedMember.spouseId) : undefined;

    // Build lower tiers: level 1 = Children, level 2 = Grandchildren, ...
    const down: Array<{ label: string; items: TierItem[] }> = [];
    const visitedDown = new Set<string>([selectedMember.id]);
    let currentDown: Member[] = [selectedMember];

    for (let lvl = 1; lvl <= downLevels; lvl++) {
      const nextItems: TierItem[] = [];
      const nextQueue: Member[] = [];

      for (const person of currentDown) {
        for (const child of getChildrenOf(person.id)) {
          if (!visitedDown.has(child.id)) {
            visitedDown.add(child.id);
            nextQueue.push(child);
            const role =
              lvl === 1
                ? child.gender === 'female'
                  ? 'Daughter'
                  : child.gender === 'male'
                  ? 'Son'
                  : 'Child'
                : lvl === 2
                ? child.gender === 'female'
                  ? 'Granddaughter'
                  : child.gender === 'male'
                  ? 'Grandson'
                  : 'Grandchild'
                : 'Descendant';
            nextItems.push({ member: child, role });
          }
        }
      }

      if (nextItems.length === 0) break;
      const tierLabel =
        lvl === 1 ? 'Children' : lvl === 2 ? 'Grandchildren' : `Generation -${lvl}`;
      down.push({ label: tierLabel, items: nextItems });
      currentDown = nextQueue;
    }

    const moreUp = currentUp.some(
      p =>
        (p.fatherId && !visitedUp.has(p.fatherId) && memberMap.has(p.fatherId)) ||
        (p.motherId && !visitedUp.has(p.motherId) && memberMap.has(p.motherId))
    );

    const moreDown = currentDown.some(p =>
      getChildrenOf(p.id).some(c => !visitedDown.has(c.id))
    );

    return { upperTiers: up, spouse: sp, lowerTiers: down, hasMoreUp: moreUp, hasMoreDown: moreDown };
  }, [members, memberMap, selectedMember, upLevels, downLevels]);

  const hasAny = upperTiers.length > 0 || Boolean(spouse) || lowerTiers.length > 0;

  if (!hasAny) {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="git-network-outline" size={28} color="#94a3b8" />
        <Text style={styles.emptyText}>
          No parents, spouse, or children linked to {selectedMember.firstName} yet.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      {hasMoreUp && (
        <TouchableOpacity
          onPress={() => setUpLevels(v => v + 1)}
          style={styles.arrowBtn}
          activeOpacity={0.7}
        >
          <Text style={[styles.arrowText, { transform: [{ rotate: '-90deg' }] }]}>&gt;</Text>
        </TouchableOpacity>
      )}

      <ScrollView
        style={styles.treeSurface}
        contentContainerStyle={styles.treeSurfaceContent}
        showsVerticalScrollIndicator={true}
      >
        {/* Upper Tiers */}
        {upperTiers.map(tier => (
          <View key={tier.label} style={styles.tierBlock}>
            <Text style={styles.tierLabel}>{tier.label}</Text>
            <View style={styles.tierWrap}>
              {tier.items.map(item => (
                <NodeCard
                  key={item.member.id}
                  person={item.member}
                  role={item.role}
                  selectedId={selectedMember.id}
                  onSelect={onSelect}
                />
              ))}
            </View>
            <View style={styles.connector}>
              <View style={styles.vLine} />
              <Ionicons name="chevron-down" size={12} color="#94a3b8" />
            </View>
          </View>
        ))}

        {/* Current Selected Member (+ Spouse) */}
        <View style={styles.tierBlock}>
          <View style={styles.tierWrap}>
            <NodeCard
              person={selectedMember}
              role="Selected"
              selectedId={selectedMember.id}
              onSelect={onSelect}
            />
            {spouse && (
              <NodeCard
                person={spouse}
                role="Spouse"
                selectedId={selectedMember.id}
                onSelect={onSelect}
              />
            )}
          </View>
        </View>

        {/* Lower Tiers */}
        {lowerTiers.map(tier => (
          <View key={tier.label} style={styles.tierBlock}>
            <View style={styles.connector}>
              <View style={styles.vLine} />
              <Ionicons name="chevron-down" size={12} color="#94a3b8" />
            </View>
            <Text style={styles.tierLabel}>{tier.label}</Text>
            <View style={styles.tierWrap}>
              {tier.items.map(item => (
                <NodeCard
                  key={item.member.id}
                  person={item.member}
                  role={item.role}
                  selectedId={selectedMember.id}
                  onSelect={onSelect}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      {hasMoreDown && (
        <TouchableOpacity
          onPress={() => setDownLevels(v => v + 1)}
          style={styles.arrowBtn}
          activeOpacity={0.7}
        >
          <Text style={[styles.arrowText, { transform: [{ rotate: '90deg' }] }]}>&gt;</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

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
  const initials = `${person.firstName?.[0] || ''}${person.lastName?.[0] || ''}`.toUpperCase();
  const isMale = person.gender === 'male';
  const isFemale = person.gender === 'female';

  const avatarBg = isSelected
    ? 'rgba(255,255,255,0.22)'
    : isMale
    ? '#dbeafe'
    : isFemale
    ? '#ffe4e6'
    : '#f1f5f9';
  const avatarText = isSelected ? '#ffffff' : isMale ? '#1d4ed8' : isFemale ? '#be123c' : '#334155';

  return (
    <TouchableOpacity
      onPress={() => onSelect(person)}
      style={[styles.node, isSelected ? styles.nodeSelected : styles.nodeDefault]}
      activeOpacity={0.85}
    >
      <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
        <Text style={[styles.avatarText, { color: avatarText }]}>{initials}</Text>
      </View>
      <View style={styles.nodeBody}>
        <Text style={[styles.roleText, isSelected && styles.roleTextSelected]}>{role.toUpperCase()}</Text>
        <Text style={[styles.nameText, isSelected && styles.nameTextSelected]} numberOfLines={1}>
          {person.firstName} {person.lastName}
        </Text>
        {person.birthYear ? (
          <Text style={[styles.yearText, isSelected && styles.roleTextSelected]}>b. {person.birthYear}</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  arrowBtn: {
    alignSelf: 'center',
    width: 36,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4
  },
  arrowText: { fontSize: 15, fontWeight: '700', color: '#475569', lineHeight: 18 },
  treeSurface: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9'
  },
  treeSurfaceContent: {
    padding: 12,
    alignItems: 'center'
  },
  tierBlock: { width: '100%', alignItems: 'center' },
  tierLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6
  },
  tierWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    width: '100%'
  },
  connector: { alignItems: 'center', marginVertical: 4 },
  vLine: { width: 2, height: 12, backgroundColor: '#cbd5e1' },
  node: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '47%',
    minWidth: 138,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1
  },
  nodeDefault: { backgroundColor: '#ffffff', borderColor: '#e2e8f0' },
  nodeSelected: { backgroundColor: '#2563eb', borderColor: '#1d4ed8' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: { fontSize: 11, fontWeight: '700' },
  nodeBody: { flex: 1 },
  roleText: { fontSize: 9, fontWeight: '700', color: '#94a3b8' },
  roleTextSelected: { color: '#dbeafe' },
  nameText: { fontSize: 12.5, fontWeight: '700', color: '#0f172a', marginTop: 1 },
  nameTextSelected: { color: '#ffffff' },
  yearText: { fontSize: 10, color: '#64748b', marginTop: 1 },
  emptyBox: { paddingVertical: 24, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 12.5, color: '#64748b', textAlign: 'center', paddingHorizontal: 12 }
});
