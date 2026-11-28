import React, { useState } from 'react';
import { Member } from '../types/index.js';
import { TreePine, ChevronDown } from 'lucide-react';

interface PedigreeTreeProps {
  members: Member[];
  selectedNode: Member;
  onSelect: (member: Member) => void;
  onEdit?: (member: Member) => void;
  highlightedMemberId?: string | null;
}

export const PedigreeTree: React.FC<PedigreeTreeProps> = ({
  members,
  selectedNode,
  onSelect,
  onEdit,
  highlightedMemberId
}) => {
  const [upLevels, setUpLevels] = useState<number>(2);
  const [downLevels, setDownLevels] = useState<number>(2);

  const memberMap = new Map(members.map(m => [m.id, m]));
  const getChildrenOf = (id: string) =>
    members.filter(m => m.fatherId === id || m.motherId === id);

  const father = selectedNode.fatherId ? memberMap.get(selectedNode.fatherId) : undefined;
  const mother = selectedNode.motherId ? memberMap.get(selectedNode.motherId) : undefined;
  const spouse = selectedNode.spouseId ? memberMap.get(selectedNode.spouseId) : undefined;
  const children = getChildrenOf(selectedNode.id);

  const hasAnyRelations = Boolean(father || mother || spouse || children.length > 0);

  // Check if there are additional upper or lower generations beyond current upLevels/downLevels
  const hasMoreUp = (() => {
    const visited = new Set<string>([selectedNode.id]);
    let frontier: Member[] = [selectedNode];
    for (let lvl = 0; lvl < upLevels; lvl++) {
      const next: Member[] = [];
      for (const p of frontier) {
        if (p.fatherId && !visited.has(p.fatherId) && memberMap.has(p.fatherId)) {
          visited.add(p.fatherId);
          next.push(memberMap.get(p.fatherId)!);
        }
        if (p.motherId && !visited.has(p.motherId) && memberMap.has(p.motherId)) {
          visited.add(p.motherId);
          next.push(memberMap.get(p.motherId)!);
        }
      }
      frontier = next;
    }
    return frontier.some(
      p =>
        (p.fatherId && !visited.has(p.fatherId) && memberMap.has(p.fatherId)) ||
        (p.motherId && !visited.has(p.motherId) && memberMap.has(p.motherId))
    );
  })();

  const hasMoreDown = (() => {
    const visited = new Set<string>([selectedNode.id]);
    let frontier: Member[] = [selectedNode];
    for (let lvl = 0; lvl < downLevels; lvl++) {
      const next: Member[] = [];
      for (const p of frontier) {
        for (const c of getChildrenOf(p.id)) {
          if (!visited.has(c.id)) {
            visited.add(c.id);
            next.push(c);
          }
        }
      }
      frontier = next;
    }
    return frontier.some(p => getChildrenOf(p.id).some(c => !visited.has(c.id)));
  })();

  if (!hasAnyRelations) {
    return (
      <div className="text-center py-8 text-xs text-gray-500">
        No parents, spouse, or children linked to {selectedNode.firstName} yet.{' '}
        {onEdit && (
          <button
            onClick={() => onEdit(selectedNode)}
            className="text-blue-600 hover:underline font-medium"
          >
            Link family members
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 space-y-1.5">
      {/* Top "<" (Up) button to load an extra upper generation */}
      {hasMoreUp && (
        <div className="shrink-0 flex justify-center">
          <button
            type="button"
            onClick={() => setUpLevels(v => v + 1)}
            className="inline-flex items-center justify-center w-9 h-7 rounded-full bg-gray-100 hover:bg-blue-50 text-gray-600 hover:text-blue-600 border border-gray-200 transition text-sm font-bold"
            title="Show more upper levels"
            aria-label="Show more upper levels"
          >
            <span className="-rotate-90 inline-block leading-none">&gt;</span>
          </button>
        </div>
      )}

      {/* Mobile Vertical Tree (fits screen width, scrolls independently) */}
      <div className="md:hidden flex-1 min-h-0 overflow-y-auto">
        <MobileVerticalTree
          selectedNode={selectedNode}
          spouse={spouse}
          upLevels={upLevels}
          downLevels={downLevels}
          memberMap={memberMap}
          getChildrenOf={getChildrenOf}
          highlightedMemberId={highlightedMemberId}
          onSelect={onSelect}
        />
      </div>

      {/* Desktop Horizontal Pedigree Canvas */}
      <div className="hidden md:block overflow-x-auto py-3">
        <div className="min-w-max mx-auto flex flex-col items-center px-4">
          {/* UPPER LEVELS (Parents -> Grandparents -> ...) */}
          <UpperLevels
            person={selectedNode}
            remainingLevels={upLevels}
            memberMap={memberMap}
            selectedId={selectedNode.id}
            highlightedMemberId={highlightedMemberId}
            onSelect={onSelect}
          />

          {/* SELECTED NODE (+ Spouse) */}
          <div className="flex items-center">
            <TreeNode
              person={selectedNode}
              role="Selected"
              isSelected={true}
              isHighlighted={selectedNode.id === highlightedMemberId}
              onSelect={onSelect}
            />
            {spouse && (
              <>
                <div className="w-6 border-t-2 border-dashed border-rose-300" />
                <TreeNode
                  person={spouse}
                  role="Spouse"
                  isSelected={false}
                  isHighlighted={spouse.id === highlightedMemberId}
                  onSelect={onSelect}
                />
              </>
            )}
          </div>

          {/* LOWER LEVELS (Children -> Grandchildren -> ...) */}
          <LowerLevels
            person={selectedNode}
            remainingLevels={downLevels}
            depth={1}
            getChildrenOf={getChildrenOf}
            highlightedMemberId={highlightedMemberId}
            onSelect={onSelect}
          />
        </div>
      </div>

      {/* Bottom ">" (Down) button to load an extra lower generation */}
      {hasMoreDown && (
        <div className="shrink-0 flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setDownLevels(v => v + 1)}
            className="inline-flex items-center justify-center w-9 h-7 rounded-full bg-gray-100 hover:bg-blue-50 text-gray-600 hover:text-blue-600 border border-gray-200 transition text-sm font-bold"
            title="Show more lower levels"
            aria-label="Show more lower levels"
          >
            <span className="rotate-90 inline-block leading-none">&gt;</span>
          </button>
        </div>
      )}
    </div>
  );
};

function UpperLevels({
  person,
  remainingLevels,
  memberMap,
  selectedId,
  highlightedMemberId,
  onSelect,
  visited = new Set()
}: {
  person: Member;
  remainingLevels: number;
  memberMap: Map<string, Member>;
  selectedId: string;
  highlightedMemberId?: string | null;
  onSelect: (m: Member) => void;
  visited?: Set<string>;
}) {
  if (remainingLevels <= 0) return null;

  const father =
    person.fatherId && !visited.has(person.fatherId)
      ? memberMap.get(person.fatherId)
      : undefined;
  const mother =
    person.motherId && !visited.has(person.motherId)
      ? memberMap.get(person.motherId)
      : undefined;

  if (!father && !mother) return null;

  const nextVisited = new Set(visited);
  if (father) nextVisited.add(father.id);
  if (mother) nextVisited.add(mother.id);

  return (
    <div className="flex flex-col items-center">
      <div className="flex items-end justify-center gap-8">
        {father && (
          <div className="flex flex-col items-center">
            <UpperLevels
              person={father}
              remainingLevels={remainingLevels - 1}
              memberMap={memberMap}
              selectedId={selectedId}
              highlightedMemberId={highlightedMemberId}
              onSelect={onSelect}
              visited={nextVisited}
            />
            <TreeNode
              person={father}
              role="Father"
              isSelected={father.id === selectedId}
              isHighlighted={father.id === highlightedMemberId}
              onSelect={onSelect}
            />
          </div>
        )}

        {father && mother && (
          <div className="self-end mb-7 w-8 h-0.5 bg-gray-300 -mx-8 z-0" />
        )}

        {mother && (
          <div className="flex flex-col items-center">
            <UpperLevels
              person={mother}
              remainingLevels={remainingLevels - 1}
              memberMap={memberMap}
              selectedId={selectedId}
              highlightedMemberId={highlightedMemberId}
              onSelect={onSelect}
              visited={nextVisited}
            />
            <TreeNode
              person={mother}
              role="Mother"
              isSelected={mother.id === selectedId}
              isHighlighted={mother.id === highlightedMemberId}
              onSelect={onSelect}
            />
          </div>
        )}
      </div>
      <div className="w-0.5 h-6 bg-gray-300" />
    </div>
  );
}

function LowerLevels({
  person,
  remainingLevels,
  depth,
  getChildrenOf,
  highlightedMemberId,
  onSelect,
  visited = new Set()
}: {
  person: Member;
  remainingLevels: number;
  depth: number;
  getChildrenOf: (id: string) => Member[];
  highlightedMemberId?: string | null;
  onSelect: (m: Member) => void;
  visited?: Set<string>;
}) {
  if (remainingLevels <= 0) return null;

  const children = getChildrenOf(person.id).filter(c => !visited.has(c.id));
  if (children.length === 0) return null;

  const nextVisited = new Set(visited);
  children.forEach(c => nextVisited.add(c.id));

  const getRole = (c: Member) => {
    if (depth === 1) return c.gender === 'female' ? 'Daughter' : c.gender === 'male' ? 'Son' : 'Child';
    if (depth === 2) return c.gender === 'female' ? 'Granddaughter' : c.gender === 'male' ? 'Grandson' : 'Grandchild';
    return 'Descendant';
  };

  return (
    <div className="flex flex-col items-center">
      <div className="w-0.5 h-6 bg-gray-300" />
      <div className="flex items-start justify-center">
        {children.map((child, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === children.length - 1;
          const isOnly = children.length === 1;

          return (
            <div key={child.id} className="relative flex flex-col items-center px-3">
              {!isOnly && (
                <div
                  className="absolute top-0 h-0.5 bg-gray-300"
                  style={{
                    left: isFirst ? '50%' : 0,
                    right: isLast ? '50%' : 0
                  }}
                />
              )}
              <div className="w-0.5 h-5 bg-gray-300" />
              <TreeNode
                person={child}
                role={getRole(child)}
                isSelected={false}
                isHighlighted={child.id === highlightedMemberId}
                onSelect={onSelect}
              />
              <LowerLevels
                person={child}
                remainingLevels={remainingLevels - 1}
                depth={depth + 1}
                getChildrenOf={getChildrenOf}
                highlightedMemberId={highlightedMemberId}
                onSelect={onSelect}
                visited={nextVisited}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TreeNode({
  person,
  role,
  isSelected,
  isHighlighted,
  onSelect
}: {
  person: Member;
  role: string;
  isSelected: boolean;
  isHighlighted?: boolean;
  onSelect: (m: Member) => void;
}) {
  const isMale = person.gender === 'male';
  const isFemale = person.gender === 'female';
  const badgeColor = isMale
    ? 'bg-blue-100 text-blue-800 border-blue-200'
    : isFemale
    ? 'bg-rose-100 text-rose-800 border-rose-200'
    : 'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <button
      onClick={() => onSelect(person)}
      className={`relative z-10 flex items-center space-x-2.5 px-3 py-2 rounded-xl border transition text-left w-full md:w-auto md:min-w-[150px] md:max-w-[195px] ${
        isSelected
          ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-200'
          : isHighlighted
          ? 'bg-amber-50 text-gray-900 border-amber-400 ring-2 ring-amber-200 shadow-sm'
          : 'bg-white border-gray-200 text-gray-800 hover:border-blue-300 hover:bg-blue-50 shadow-xs'
      }`}
    >
      <div
        className={`w-7 h-7 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 ${
          isSelected ? 'bg-white/20 text-white border-white/30' : badgeColor
        }`}
      >
        {person.firstName[0]}{person.lastName?.[0] || ''}
      </div>
      <div className="min-w-0">
        <div
          className={`text-[10px] font-semibold uppercase tracking-wide ${
            isSelected ? 'text-blue-100' : 'text-gray-400'
          }`}
        >
          {role}
        </div>
        <div className="text-xs font-semibold truncate">
          {person.firstName} {person.lastName}
        </div>
        {person.birthYear && (
          <div className={`text-[10px] ${isSelected ? 'text-blue-100' : 'text-gray-400'}`}>
            b. {person.birthYear}
          </div>
        )}
      </div>
    </button>
  );
}

function MobileVerticalTree({
  selectedNode,
  spouse,
  upLevels,
  downLevels,
  memberMap,
  getChildrenOf,
  highlightedMemberId,
  onSelect
}: {
  selectedNode: Member;
  spouse?: Member;
  upLevels: number;
  downLevels: number;
  memberMap: Map<string, Member>;
  getChildrenOf: (id: string) => Member[];
  highlightedMemberId?: string | null;
  onSelect: (m: Member) => void;
}) {
  const upperTiers: Array<{ label: string; items: Array<{ member: Member; role: string }> }> = [];
  const visitedUp = new Set<string>([selectedNode.id]);
  let currentUp: Member[] = [selectedNode];

  for (let lvl = 1; lvl <= upLevels; lvl++) {
    const items: Array<{ member: Member; role: string }> = [];
    const nextQ: Member[] = [];
    for (const p of currentUp) {
      if (p.fatherId && !visitedUp.has(p.fatherId)) {
        const f = memberMap.get(p.fatherId);
        if (f) {
          visitedUp.add(f.id);
          nextQ.push(f);
          items.push({ member: f, role: lvl === 1 ? 'Father' : lvl === 2 ? 'Grandfather' : 'Ancestor' });
        }
      }
      if (p.motherId && !visitedUp.has(p.motherId)) {
        const m = memberMap.get(p.motherId);
        if (m) {
          visitedUp.add(m.id);
          nextQ.push(m);
          items.push({ member: m, role: lvl === 1 ? 'Mother' : lvl === 2 ? 'Grandmother' : 'Ancestor' });
        }
      }
    }
    if (items.length === 0) break;
    upperTiers.unshift({
      label: lvl === 1 ? 'Parents' : lvl === 2 ? 'Grandparents' : `Generation +${lvl}`,
      items
    });
    currentUp = nextQ;
  }

  const lowerTiers: Array<{ label: string; items: Array<{ member: Member; role: string }> }> = [];
  const visitedDown = new Set<string>([selectedNode.id]);
  let currentDown: Member[] = [selectedNode];

  for (let lvl = 1; lvl <= downLevels; lvl++) {
    const items: Array<{ member: Member; role: string }> = [];
    const nextQ: Member[] = [];
    for (const p of currentDown) {
      for (const c of getChildrenOf(p.id)) {
        if (!visitedDown.has(c.id)) {
          visitedDown.add(c.id);
          nextQ.push(c);
          const role =
            lvl === 1
              ? c.gender === 'female' ? 'Daughter' : c.gender === 'male' ? 'Son' : 'Child'
              : lvl === 2
              ? c.gender === 'female' ? 'Granddaughter' : c.gender === 'male' ? 'Grandson' : 'Grandchild'
              : 'Descendant';
          items.push({ member: c, role });
        }
      }
    }
    if (items.length === 0) break;
    lowerTiers.push({
      label: lvl === 1 ? 'Children' : lvl === 2 ? 'Grandchildren' : `Generation -${lvl}`,
      items
    });
    currentDown = nextQ;
  }

  return (
    <div className="bg-gray-50/60 border border-gray-100 rounded-xl p-3 space-y-2">
      {upperTiers.map(tier => (
        <div key={tier.label} className="flex flex-col items-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
            {tier.label}
          </span>
          <div className="grid grid-cols-2 gap-2 w-full">
            {tier.items.map(item => (
              <TreeNode
                key={item.member.id}
                person={item.member}
                role={item.role}
                isSelected={item.member.id === selectedNode.id}
                isHighlighted={item.member.id === highlightedMemberId}
                onSelect={onSelect}
              />
            ))}
          </div>
          <div className="flex flex-col items-center my-1">
            <div className="w-0.5 h-3 bg-gray-300" />
            <ChevronDown className="w-3 h-3 text-gray-400 -mt-1" />
          </div>
        </div>
      ))}

      <div className="grid grid-cols-2 gap-2 w-full">
        <div className={spouse ? '' : 'col-span-2 flex justify-center'}>
          <TreeNode
            person={selectedNode}
            role="Selected"
            isSelected={true}
            isHighlighted={selectedNode.id === highlightedMemberId}
            onSelect={onSelect}
          />
        </div>
        {spouse && (
          <TreeNode
            person={spouse}
            role="Spouse"
            isSelected={false}
            isHighlighted={spouse.id === highlightedMemberId}
            onSelect={onSelect}
          />
        )}
      </div>

      {lowerTiers.map(tier => (
        <div key={tier.label} className="flex flex-col items-center">
          <div className="flex flex-col items-center my-1">
            <div className="w-0.5 h-3 bg-gray-300" />
            <ChevronDown className="w-3 h-3 text-gray-400 -mt-1" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
            {tier.label}
          </span>
          <div className="grid grid-cols-2 gap-2 w-full">
            {tier.items.map(item => (
              <TreeNode
                key={item.member.id}
                person={item.member}
                role={item.role}
                isSelected={item.member.id === selectedNode.id}
                isHighlighted={item.member.id === highlightedMemberId}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PedigreeEmpty({ onOpenAddModal }: { onOpenAddModal: () => void }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
      <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
        <TreePine className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-2">Start your family tree</h3>
      <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">
        Add your parents, grandparents, or other family members to build your family history.
      </p>
      <button
        onClick={onOpenAddModal}
        className="inline-flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition"
      >
        <span>Add First Family Member</span>
      </button>
    </div>
  );
}
