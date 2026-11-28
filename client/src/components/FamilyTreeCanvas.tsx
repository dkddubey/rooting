import React, { useState, useMemo, useEffect } from 'react';
import { Ancestor } from '../types/index.js';
import { PedigreeTree, PedigreeEmpty } from './PedigreeTree.js';
import { ZoomIn, ZoomOut, Maximize2, Search, Plus, Edit3, Trash2, UserPlus, TreePine } from 'lucide-react';

interface FamilyTreeCanvasProps {
  ancestors: Ancestor[];
  onEdit: (ancestor: Ancestor) => void;
  onDelete: (id: string) => void;
  onAddRelative: (parent: Ancestor) => void;
  onOpenAddModal: () => void;
  highlightedAncestorId?: string | null;
}

export const FamilyTreeCanvas: React.FC<FamilyTreeCanvasProps> = ({
  ancestors,
  onEdit,
  onDelete,
  onAddRelative,
  onOpenAddModal,
  highlightedAncestorId
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showMembers, setShowMembers] = useState<boolean>(false);

  useEffect(() => {
    if (highlightedAncestorId && ancestors.some(a => a.id === highlightedAncestorId)) {
      setSelectedId(highlightedAncestorId);
    }
  }, [highlightedAncestorId, ancestors]);

  const filteredAncestors = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return ancestors;
    return ancestors.filter(a => {
      const fullName = `${a.firstName} ${a.lastName} ${a.maidenName || ''}`.toLowerCase();
      const place = `${a.birthPlace || ''} ${a.deathPlace || ''}`.toLowerCase();
      return fullName.includes(q) || place.includes(q);
    });
  }, [ancestors, searchQuery]);

  const selectedNode = useMemo(() => {
    if (selectedId) {
      const found = ancestors.find(a => a.id === selectedId);
      if (found) return found;
    }
    return filteredAncestors[0] || ancestors[0] || null;
  }, [ancestors, filteredAncestors, selectedId]);

  if (ancestors.length === 0 || !selectedNode) {
    return <PedigreeEmpty onOpenAddModal={onOpenAddModal} />;
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
      {/* Top Control Bar */}
      <div className="p-3.5 bg-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2 flex-1 min-w-[220px] max-w-md">
          <button
            onClick={() => setShowMembers(prev => !prev)}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition shrink-0 ${
              showMembers
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
            }`}
          >
            <TreePine className="w-3.5 h-3.5 text-green-600" />
            <span>{showMembers ? 'Hide Members' : `Members (${filteredAncestors.length})`}</span>
          </button>

          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search member by name or place..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2.5">
          <div className="flex items-center space-x-1 bg-gray-100 p-1 rounded-lg border border-gray-200">
            <button
              onClick={() => setZoom(prev => Math.max(prev - 0.1, 0.7))}
              className="p-1 hover:bg-white rounded text-gray-600 hover:text-gray-900 transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-1.5 text-gray-600">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(prev => Math.min(prev + 0.1, 1.4))}
              className="p-1 hover:bg-white rounded text-gray-600 hover:text-gray-900 transition"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1)}
              className="p-1 hover:bg-white rounded text-gray-600 hover:text-gray-900 transition"
              title="Reset Zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={onOpenAddModal}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      {/* Main Split Body: Collapsible Member List + 2-Up/2-Down Tree */}
      <div className="flex flex-col md:flex-row min-h-[540px]">
        {/* Left Member Selector (hidden by default) */}
        {showMembers && (
          <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-gray-200 bg-gray-50/50 flex flex-col">
            <div className="px-4 py-2.5 border-b border-gray-200 flex items-center justify-between text-xs font-semibold text-gray-700">
              <span className="flex items-center space-x-1.5">
                <TreePine className="w-3.5 h-3.5 text-green-600" />
                <span>Members ({filteredAncestors.length})</span>
              </span>
            </div>
            <div className="divide-y divide-gray-100 max-h-56 md:max-h-[520px] overflow-y-auto">
              {filteredAncestors.map(a => {
                const active = a.id === selectedNode.id;
                return (
                  <button
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className={`w-full text-left px-4 py-2.5 transition flex items-center justify-between ${
                      active ? 'bg-blue-50 text-blue-800 font-semibold' : 'hover:bg-white text-gray-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs truncate">{a.firstName} {a.lastName}</div>
                      <div className="text-[11px] text-gray-400">
                        {a.birthYear || 'Year unknown'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Right Tree Surface */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Selected Node Action Bar */}
          <div className="px-5 py-3 border-b border-gray-100 bg-white flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-gray-900">
                {selectedNode.firstName} {selectedNode.lastName}
              </div>
              <div className="text-xs text-gray-400">
                Showing 2 levels up & 2 levels below · Click any node to focus
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => onAddRelative(selectedNode)}
                className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Child / Link</span>
              </button>
              <button
                onClick={() => onEdit(selectedNode)}
                className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                onClick={() => onDelete(selectedNode.id)}
                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                title="Delete Member"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tree Canvas */}
          <div className="flex-1 overflow-auto p-6 bg-gray-50/40">
            <div
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'top center',
                transition: 'transform 0.15s ease-out'
              }}
            >
              <PedigreeTree
                ancestors={ancestors}
                selectedNode={selectedNode}
                onSelect={a => setSelectedId(a.id)}
                onEdit={onEdit}
                highlightedAncestorId={highlightedAncestorId}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
