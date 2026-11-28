import React from 'react';
import { Ancestor } from '../types/index.js';
import { TreePine } from 'lucide-react';

interface PedigreeTreeProps {
  ancestors: Ancestor[];
  selectedNode: Ancestor;
  onSelect: (ancestor: Ancestor) => void;
  onEdit?: (ancestor: Ancestor) => void;
  highlightedAncestorId?: string | null;
}

export const PedigreeTree: React.FC<PedigreeTreeProps> = ({
  ancestors,
  selectedNode,
  onSelect,
  onEdit,
  highlightedAncestorId
}) => {
  const ancestorMap = new Map(ancestors.map(a => [a.id, a]));
  const getChildrenOf = (id: string) =>
    ancestors.filter(a => a.fatherId === id || a.motherId === id);

  // 1 level up: Parents
  const father = selectedNode.fatherId ? ancestorMap.get(selectedNode.fatherId) : undefined;
  const mother = selectedNode.motherId ? ancestorMap.get(selectedNode.motherId) : undefined;

  // 2 levels up: Grandparents
  const paternalGF = father?.fatherId ? ancestorMap.get(father.fatherId) : undefined;
  const paternalGM = father?.motherId ? ancestorMap.get(father.motherId) : undefined;
  const maternalGF = mother?.fatherId ? ancestorMap.get(mother.fatherId) : undefined;
  const maternalGM = mother?.motherId ? ancestorMap.get(mother.motherId) : undefined;

  // Spouse of selected node
  const spouse = selectedNode.spouseId ? ancestorMap.get(selectedNode.spouseId) : undefined;

  // 1 level below: Children
  const children = getChildrenOf(selectedNode.id);

  const hasPaternalGP = Boolean(paternalGF || paternalGM);
  const hasMaternalGP = Boolean(maternalGF || maternalGM);
  const hasGrandparents = hasPaternalGP || hasMaternalGP;
  const hasParents = Boolean(father || mother);
  const hasAnyRelations = hasGrandparents || hasParents || Boolean(spouse) || children.length > 0;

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
    <div className="overflow-x-auto py-3">
      <div className="min-w-max mx-auto flex flex-col items-center px-4">
        {/* LEVEL -2 & LEVEL -1: Grandparents -> Parents */}
        {(hasGrandparents || hasParents) && (
          <div className="flex flex-col items-center">
            <div className="flex items-end justify-center gap-8">
              {/* Paternal Branch (Grandparents -> Father) */}
              {(hasPaternalGP || father) && (
                <div className="flex flex-col items-center">
                  {hasPaternalGP && (
                    <>
                      <div className="flex items-center">
                        {paternalGF && (
                          <TreeNode
                            person={paternalGF}
                            role="Grandfather"
                            isSelected={paternalGF.id === selectedNode.id}
                            isHighlighted={paternalGF.id === highlightedAncestorId}
                            onSelect={onSelect}
                          />
                        )}
                        {paternalGF && paternalGM && <div className="w-4 h-0.5 bg-gray-300" />}
                        {paternalGM && (
                          <TreeNode
                            person={paternalGM}
                            role="Grandmother"
                            isSelected={paternalGM.id === selectedNode.id}
                            isHighlighted={paternalGM.id === highlightedAncestorId}
                            onSelect={onSelect}
                          />
                        )}
                      </div>
                      <div className="w-0.5 h-6 bg-gray-300" />
                    </>
                  )}
                  {father && (
                    <TreeNode
                      person={father}
                      role="Father"
                      isSelected={father.id === selectedNode.id}
                      isHighlighted={father.id === highlightedAncestorId}
                      onSelect={onSelect}
                    />
                  )}
                </div>
              )}

              {/* Connector between Father and Mother */}
              {father && mother && (
                <div className="self-end mb-7 w-8 h-0.5 bg-gray-300 -mx-8 z-0" />
              )}

              {/* Maternal Branch (Grandparents -> Mother) */}
              {(hasMaternalGP || mother) && (
                <div className="flex flex-col items-center">
                  {hasMaternalGP && (
                    <>
                      <div className="flex items-center">
                        {maternalGF && (
                          <TreeNode
                            person={maternalGF}
                            role="Grandfather"
                            isSelected={maternalGF.id === selectedNode.id}
                            isHighlighted={maternalGF.id === highlightedAncestorId}
                            onSelect={onSelect}
                          />
                        )}
                        {maternalGF && maternalGM && <div className="w-4 h-0.5 bg-gray-300" />}
                        {maternalGM && (
                          <TreeNode
                            person={maternalGM}
                            role="Grandmother"
                            isSelected={maternalGM.id === selectedNode.id}
                            isHighlighted={maternalGM.id === highlightedAncestorId}
                            onSelect={onSelect}
                          />
                        )}
                      </div>
                      <div className="w-0.5 h-6 bg-gray-300" />
                    </>
                  )}
                  {mother && (
                    <TreeNode
                      person={mother}
                      role="Mother"
                      isSelected={mother.id === selectedNode.id}
                      isHighlighted={mother.id === highlightedAncestorId}
                      onSelect={onSelect}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Stem down from Parents to Selected Node */}
            <div className="w-0.5 h-7 bg-gray-300" />
          </div>
        )}

        {/* LEVEL 0: Selected Node (+ Spouse) */}
        <div className="flex items-center">
          <TreeNode
            person={selectedNode}
            role="Selected"
            isSelected={true}
            isHighlighted={selectedNode.id === highlightedAncestorId}
            onSelect={onSelect}
          />
          {spouse && (
            <>
              <div className="w-6 border-t-2 border-dashed border-rose-300" />
              <TreeNode
                person={spouse}
                role="Spouse"
                isSelected={false}
                isHighlighted={spouse.id === highlightedAncestorId}
                onSelect={onSelect}
              />
            </>
          )}
        </div>

        {/* LEVEL +1 & LEVEL +2: Children -> Grandchildren */}
        {children.length > 0 && (
          <div className="flex flex-col items-center">
            <div className="w-0.5 h-6 bg-gray-300" />
            <div className="flex items-start justify-center">
              {children.map((child, idx) => {
                const grandchildren = getChildrenOf(child.id);
                const isFirst = idx === 0;
                const isLast = idx === children.length - 1;
                const isOnly = children.length === 1;

                return (
                  <div key={child.id} className="relative flex flex-col items-center px-3">
                    {/* Horizontal sibling connector segments */}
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
                      role={child.gender === 'female' ? 'Daughter' : child.gender === 'male' ? 'Son' : 'Child'}
                      isSelected={false}
                      isHighlighted={child.id === highlightedAncestorId}
                      onSelect={onSelect}
                    />

                    {/* LEVEL +2: Grandchildren */}
                    {grandchildren.length > 0 && (
                      <div className="flex flex-col items-center">
                        <div className="w-0.5 h-5 bg-gray-300" />
                        <div className="flex items-start justify-center">
                          {grandchildren.map((gc, gcIdx) => {
                            const gcFirst = gcIdx === 0;
                            const gcLast = gcIdx === grandchildren.length - 1;
                            const gcOnly = grandchildren.length === 1;
                            return (
                              <div key={gc.id} className="relative flex flex-col items-center px-2">
                                {!gcOnly && (
                                  <div
                                    className="absolute top-0 h-0.5 bg-gray-300"
                                    style={{
                                      left: gcFirst ? '50%' : 0,
                                      right: gcLast ? '50%' : 0
                                    }}
                                  />
                                )}
                                <div className="w-0.5 h-5 bg-gray-300" />
                                <TreeNode
                                  person={gc}
                                  role={gc.gender === 'female' ? 'Granddaughter' : gc.gender === 'male' ? 'Grandson' : 'Grandchild'}
                                  isSelected={false}
                                  isHighlighted={gc.id === highlightedAncestorId}
                                  onSelect={onSelect}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function TreeNode({
  person,
  role,
  isSelected,
  isHighlighted,
  onSelect
}: {
  person: Ancestor;
  role: string;
  isSelected: boolean;
  isHighlighted?: boolean;
  onSelect: (a: Ancestor) => void;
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
      className={`relative z-10 flex items-center space-x-2.5 px-3 py-2 rounded-xl border transition text-left min-w-[150px] max-w-[195px] ${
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
        {person.firstName[0]}{person.lastName[0]}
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

export function PedigreeEmpty({ onOpenAddModal }: { onOpenAddModal: () => void }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
      <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
        <TreePine className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-2">Start your family tree</h3>
      <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">
        Add your parents, grandparents, or other family members to build your ancestral history.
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
