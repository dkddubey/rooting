import React, { useState, useEffect } from 'react';
import { Member, UserConnectionItem } from '../types/index.js';
import { X, Heart } from 'lucide-react';

export type RelationRole = 'FATHER' | 'MOTHER' | 'SPOUSE' | 'SON' | 'DAUGHTER';

export interface RelationValue {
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
  value: RelationValue;
  onChange: (next: RelationValue) => void;
}

const ROLE_LABELS: Record<RelationRole, string> = {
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
  const availableRoles: RelationRole[] = [
    ...(!value.fatherId ? (['FATHER'] as RelationRole[]) : []),
    ...(!value.motherId ? (['MOTHER'] as RelationRole[]) : []),
    ...(!value.spouseId ? (['SPOUSE'] as RelationRole[]) : []),
    'SON',
    'DAUGHTER'
  ];

  const [role, setRole] = useState<RelationRole>(availableRoles[0]);
  const [hideHierarchy, setHideHierarchy] = useState<boolean>(true);

  useEffect(() => {
    if (!availableRoles.includes(role)) {
      setRole(availableRoles[0]);
    }
  }, [value.fatherId, value.motherId, value.spouseId]);

  const alreadyLinkedIds = new Set<string>(
    [value.fatherId, value.motherId, value.spouseId, ...value.childrenIds].filter(Boolean)
  );

  // BFS across the family graph starting from currentMemberId and selected relations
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

  const getFilteredMembers = (r: RelationRole): Member[] => {
    const others = members.filter(
      m => (!currentMemberId || m.id !== currentMemberId) && !excludedMemberIds.has(m.id)
    );
    if (r === 'FATHER' || r === 'SON') {
      return others.filter(m => m.gender === 'male');
    }
    if (r === 'MOTHER' || r === 'DAUGHTER') {
      return others.filter(m => m.gender === 'female');
    }
    return others;
  };

  const filteredMembers = getFilteredMembers(role);
  const canPickUser = allowUserRequests && (role === 'FATHER' || role === 'MOTHER' || role === 'SPOUSE');

  const handleSelectTarget = (selectedId: string) => {
    if (!selectedId) return;
    if (role === 'FATHER') {
      onChange({ ...value, fatherId: selectedId });
    } else if (role === 'MOTHER') {
      onChange({ ...value, motherId: selectedId });
    } else if (role === 'SPOUSE') {
      onChange({ ...value, spouseId: selectedId });
    } else {
      if (!value.childrenIds.includes(selectedId)) {
        onChange({ ...value, childrenIds: [...value.childrenIds, selectedId] });
      }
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
    <div className="pt-2 border-t border-slate-100 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center space-x-1.5">
          <Heart className="w-4 h-4 text-rose-500" />
          <label className="text-xs font-semibold text-slate-700">Relations</label>
        </div>
        <button
          type="button"
          onClick={() => setHideHierarchy(v => !v)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
            hideHierarchy
              ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
          }`}
        >
          {hideHierarchy ? 'Hiding tree relatives · Show all' : 'Showing all · Hide tree relatives'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Relation Type</label>
          <select
            value={role}
            onChange={e => setRole(e.target.value as RelationRole)}
            className="w-full text-xs px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
          >
            {availableRoles.map(r => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">
            Select {ROLE_LABELS[role]}
          </label>
          <select
            value=""
            onChange={e => handleSelectTarget(e.target.value)}
            className="w-full text-xs px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
          >
            <option value="">-- Choose {ROLE_LABELS[role]} --</option>
            {filteredMembers.length > 0 && (
              <optgroup label="In Family Tree">
                {filteredMembers.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </option>
                ))}
              </optgroup>
            )}
            {canPickUser && acceptedConnections.length > 0 && (
              <optgroup label="Connected Users (Sends Request)">
                {acceptedConnections.map(c => (
                  <option key={`user:${c.otherUser.id}`} value={`user:${c.otherUser.id}`}>
                    {c.otherUser.name} ({c.otherUser.email})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {chips.map(ch => (
            <span
              key={ch.key}
              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-50 text-blue-800 border border-blue-200"
            >
              <span>{ch.label}</span>
              <button
                type="button"
                onClick={ch.onRemove}
                className="text-blue-500 hover:text-blue-800"
                title="Remove relation"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
