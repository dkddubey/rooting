import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { Ancestor, UserConnectionItem } from '../types/index.js';
import {
  Users,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  TreePine,
  Heart,
  Plus,
  MapPin,
  Calendar,
  ArrowLeft,
  Trash2,
  Globe,
  Lock
} from 'lucide-react';
import { PedigreeTree } from './PedigreeTree.js';

interface HomePageProps {
  ancestors: Ancestor[];
  connections: UserConnectionItem[];
  onOpenAddAncestor: () => void;
  onEditAncestor: (a: Ancestor) => void;
  onDeleteAncestor: (id: string) => Promise<void>;
  onDeleteConnection: (id: string) => Promise<void>;
}

export const HomePage: React.FC<HomePageProps> = ({
  ancestors,
  connections,
  onOpenAddAncestor,
  onEditAncestor,
  onDeleteAncestor,
  onDeleteConnection,
}) => {
  const { user } = useAuth();
  const [selectedAncestor, setSelectedAncestor] = useState<Ancestor | null>(null);
  const [showMemberList, setShowMemberList] = useState(false);

  // Viewing a connected user's family tree
  const [viewingConnection, setViewingConnection] = useState<{
    id: string;
    name: string;
    ancestors: Ancestor[];
  } | null>(null);
  const [loadingConnection, setLoadingConnection] = useState(false);
  const [connectionError, setConnectionError] = useState('');

  const isViewingOther = Boolean(viewingConnection);
  const activeAncestors = viewingConnection ? viewingConnection.ancestors : ancestors;

  // Build ancestor map for quick lookup
  const ancestorMap = new Map(activeAncestors.map(a => [a.id, a]));

  // Virtual node for logged-in user when they have set parents/spouse on their own profile
  const userNameParts = (user?.name || '').trim().split(/\s+/);
  const meVirtualNode: Ancestor | undefined =
    !isViewingOther && user && (user.fatherId || user.motherId || user.spouseId)
      ? {
          id: '__me__',
          userId: user.id,
          firstName: userNameParts[0] || 'Me',
          lastName: userNameParts.slice(1).join(' ') || '',
          gender: 'other',
          bio: user.bio || null,
          fatherId: user.fatherId || null,
          motherId: user.motherId || null,
          spouseId: user.spouseId || null,
          father: user.fatherId && ancestorMap.get(user.fatherId)
            ? { id: user.fatherId, firstName: ancestorMap.get(user.fatherId)!.firstName, lastName: ancestorMap.get(user.fatherId)!.lastName }
            : null,
          mother: user.motherId && ancestorMap.get(user.motherId)
            ? { id: user.motherId, firstName: ancestorMap.get(user.motherId)!.firstName, lastName: ancestorMap.get(user.motherId)!.lastName }
            : null,
          spouse: user.spouseId && ancestorMap.get(user.spouseId)
            ? { id: user.spouseId, firstName: ancestorMap.get(user.spouseId)!.firstName, lastName: ancestorMap.get(user.spouseId)!.lastName }
            : null
        }
      : undefined;

  const displayAncestor = selectedAncestor && ancestorMap.has(selectedAncestor.id)
    ? ancestorMap.get(selectedAncestor.id)!
    : meVirtualNode || activeAncestors[0] || null;

  const acceptedConnections = connections.filter(c => c.status === 'ACCEPTED');

  const handleSelectConnection = async (conn: UserConnectionItem) => {
    setConnectionError('');
    setLoadingConnection(true);
    try {
      const graph = await api.getTreeGraph(conn.otherUser.id);
      const connAncestors = (graph.nodes || []).map(n => n.data);
      setViewingConnection({
        id: conn.otherUser.id,
        name: conn.otherUser.name,
        ancestors: connAncestors
      });
      setSelectedAncestor(connAncestors[0] || null);
    } catch (err: any) {
      setConnectionError(err.message || `Could not load ${conn.otherUser.name}'s family tree.`);
    } finally {
      setLoadingConnection(false);
    }
  };

  const handleBackToMyTree = () => {
    setViewingConnection(null);
    setSelectedAncestor(null);
    setConnectionError('');
  };

  function relationLabel(a: Ancestor): string {
    if (!a.fatherId && !a.motherId) return 'Ancestor';
    return 'Family Member';
  }

  const isMale = (a: Ancestor) => a.gender === 'male';
  const isFemale = (a: Ancestor) => a.gender === 'female';

  const genderColor = (a: Ancestor) =>
    isMale(a) ? 'bg-blue-100 text-blue-800 border-blue-200' :
    isFemale(a) ? 'bg-rose-100 text-rose-800 border-rose-200' :
    'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="flex flex-col md:flex-row gap-5">
        {/* LEFT PANEL — Connections & Collapsible Family Member List */}
        <aside className="w-full md:w-72 shrink-0 space-y-4">
          {/* User profile card */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center shadow-sm">
            <div className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center text-xl font-bold mx-auto mb-2">
              {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div className="font-semibold text-gray-900 text-sm">{user?.name}</div>
            <div className="text-xs text-gray-500 truncate">{user?.email}</div>
            {user?.bio && <div className="text-xs text-gray-500 mt-1 line-clamp-2">{user.bio}</div>}
            {isViewingOther && (
              <button
                onClick={handleBackToMyTree}
                className="mt-3 w-full inline-flex items-center justify-center space-x-1.5 py-1.5 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to My Tree</span>
              </button>
            )}
          </div>

          {/* Connections List */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 text-sm flex items-center space-x-1.5">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Connections</span>
              </h3>
              <span className="text-xs text-gray-400">{acceptedConnections.length}</span>
            </div>

            {connectionError && (
              <div className="px-4 py-2 text-xs text-red-600 bg-red-50 border-b border-red-100">
                {connectionError}
              </div>
            )}

            {acceptedConnections.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-500">
                No connected relatives yet.
              </div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-60 overflow-y-auto">
                {acceptedConnections.map(c => {
                  const isActive = viewingConnection?.id === c.otherUser.id;
                  return (
                    <div
                      key={c.id}
                      className={`w-full px-4 py-2.5 hover:bg-gray-50 transition flex items-center space-x-2 ${
                        isActive ? 'bg-blue-50' : ''
                      }`}
                    >
                      <button
                        onClick={() => handleSelectConnection(c)}
                        disabled={loadingConnection}
                        className="flex items-center space-x-3 flex-1 min-w-0 text-left"
                      >
                        <div className="w-8 h-8 rounded-full bg-green-100 text-green-800 flex items-center justify-center text-xs font-bold shrink-0">
                          {c.otherUser.name[0]}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-gray-900 truncate">{c.otherUser.name}</div>
                          <div className="text-xs text-gray-400 truncate">
                            {c.kinshipTitle || 'View family tree'}
                          </div>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-gray-300'}`} />
                      </button>
                      <button
                        onClick={async e => {
                          e.stopPropagation();
                          if (isActive) handleBackToMyTree();
                          await onDeleteConnection(c.id);
                        }}
                        title="Remove connection"
                        className="p-1 text-gray-300 hover:text-red-600 hover:bg-red-50 rounded transition shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Collapsible Family Tree Member List (hidden by default) */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <button
              onClick={() => setShowMemberList(prev => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition"
            >
              <span className="font-semibold text-gray-900 text-sm flex items-center space-x-1.5">
                <TreePine className="w-4 h-4 text-green-600" />
                <span>{isViewingOther ? `${viewingConnection?.name.split(' ')[0]}'s Members` : 'Family Members'}</span>
              </span>
              <span className="flex items-center space-x-1.5 text-xs text-gray-400">
                <span>{activeAncestors.length}</span>
                {showMemberList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {showMemberList && (
              activeAncestors.length === 0 ? (
                <div className="p-4 border-t border-gray-100 text-center text-xs text-gray-500">
                  No family members yet.
                </div>
              ) : (
                <div className="divide-y divide-gray-50 border-t border-gray-100 max-h-80 overflow-y-auto">
                  {activeAncestors.map(a => (
                    <button
                      key={a.id}
                      onClick={() => setSelectedAncestor(a)}
                      className={`w-full text-left px-4 py-2.5 hover:bg-gray-50 transition flex items-center space-x-3 ${
                        displayAncestor?.id === a.id ? 'bg-blue-50' : ''
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${genderColor(a)}`}>
                        {a.firstName[0]}{a.lastName[0]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-gray-900 truncate">
                          {a.firstName} {a.lastName}
                        </div>
                        <div className="text-[11px] text-gray-400 truncate">
                          {a.birthYear ? a.birthYear : 'Year unknown'}
                          {a.birthPlace ? ` · ${a.birthPlace.split(',')[0]}` : ''}
                        </div>
                      </div>
                      {displayAncestor?.id === a.id && (
                        <ChevronRight className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )
            )}
          </div>
        </aside>

        {/* MIDDLE PANEL — Profile + Branching Tree */}
        <main className="flex-1 min-w-0 space-y-5">
          {isViewingOther && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-blue-900">
                Viewing <strong>{viewingConnection?.name}</strong>'s family tree
              </span>
              <button
                onClick={handleBackToMyTree}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                ← Return to my tree
              </button>
            </div>
          )}

          {displayAncestor ? (
            <>
              {/* Person Profile Card */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className={`h-20 ${isMale(displayAncestor) ? 'bg-gradient-to-r from-blue-400 to-blue-600' : isFemale(displayAncestor) ? 'bg-gradient-to-r from-rose-400 to-rose-600' : 'bg-gradient-to-r from-green-500 to-green-700'}`} />
                <div className="px-6 pb-5">
                  <div className="flex items-end space-x-4 -mt-8 mb-4">
                    <div className={`w-16 h-16 rounded-full border-4 border-white shadow-md flex items-center justify-center text-xl font-bold ${
                      isMale(displayAncestor) ? 'bg-blue-600 text-white' :
                      isFemale(displayAncestor) ? 'bg-rose-500 text-white' :
                      'bg-green-700 text-white'
                    }`}>
                      {displayAncestor.firstName[0]}{displayAncestor.lastName[0]}
                    </div>
                    <div className="pb-1">
                      <h2 className="text-xl font-bold text-gray-900">
                        {displayAncestor.firstName} {displayAncestor.lastName}
                        {displayAncestor.maidenName && <span className="text-sm font-normal text-gray-500 ml-1">(née {displayAncestor.maidenName})</span>}
                      </h2>
                      <div className="flex items-center space-x-2">
                        <p className="text-sm text-gray-500">{relationLabel(displayAncestor)}</p>
                        {!isViewingOther && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600">
                            {displayAncestor.visibility === 'PRIVATE' ? (
                              <>
                                <Lock className="w-2.5 h-2.5" />
                                <span>Private</span>
                              </>
                            ) : displayAncestor.visibility === 'PUBLIC' ? (
                              <>
                                <Globe className="w-2.5 h-2.5" />
                                <span>Public</span>
                              </>
                            ) : (
                              <>
                                <Users className="w-2.5 h-2.5" />
                                <span>Connections</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    {!isViewingOther && displayAncestor.userId === user?.id && displayAncestor.id !== '__me__' && (
                      <div className="ml-auto flex items-center space-x-3">
                        <button
                          onClick={() => onEditAncestor(displayAncestor)}
                          className="text-xs text-blue-600 hover:underline font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            await onDeleteAncestor(displayAncestor.id);
                            if (selectedAncestor?.id === displayAncestor.id) {
                              setSelectedAncestor(null);
                            }
                          }}
                          className="inline-flex items-center space-x-1 text-xs text-red-600 hover:underline font-medium"
                          title="Delete member"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    {(displayAncestor.birthYear || displayAncestor.deathYear) && (
                      <div className="flex items-center space-x-2 text-gray-600">
                        <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                        <span>
                          {displayAncestor.birthYear || '?'} – {displayAncestor.deathYear || 'Present'}
                        </span>
                      </div>
                    )}
                    {displayAncestor.birthPlace && (
                      <div className="flex items-center space-x-2 text-gray-600">
                        <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="truncate">{displayAncestor.birthPlace}</span>
                      </div>
                    )}
                  </div>

                  {displayAncestor.bio && (
                    <p className="text-sm text-gray-600 mt-3 pt-3 border-t border-gray-100">{displayAncestor.bio}</p>
                  )}

                  {/* Immediate Parents / Spouse + Single Add Member Button */}
                  <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {displayAncestor.father && (
                        <button
                          onClick={() => setSelectedAncestor(ancestorMap.get(displayAncestor.fatherId!) || null)}
                          className="text-xs px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full hover:bg-blue-100 transition"
                        >
                          👤 Father: {displayAncestor.father.firstName}
                        </button>
                      )}
                      {displayAncestor.mother && (
                        <button
                          onClick={() => setSelectedAncestor(ancestorMap.get(displayAncestor.motherId!) || null)}
                          className="text-xs px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full hover:bg-rose-100 transition"
                        >
                          👤 Mother: {displayAncestor.mother.firstName}
                        </button>
                      )}
                      {displayAncestor.spouse && (
                        <button
                          onClick={() => setSelectedAncestor(ancestorMap.get(displayAncestor.spouseId!) || null)}
                          className="text-xs px-2.5 py-1 bg-green-50 text-green-700 rounded-full hover:bg-green-100 transition"
                        >
                          <Heart className="w-3 h-3 inline mr-1" />
                          Spouse: {displayAncestor.spouse.firstName}
                        </button>
                      )}
                      {!displayAncestor.father && !displayAncestor.mother && !displayAncestor.spouse && (
                        <span className="text-xs text-gray-400">No immediate parents or spouse linked</span>
                      )}
                    </div>

                    {!isViewingOther && (
                      <button
                        onClick={onOpenAddAncestor}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Member</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Branching Ancestor & Family Tree View (2 levels up & 2 levels below) */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-900 text-sm flex items-center space-x-2">
                    <TreePine className="w-4 h-4 text-green-600" />
                    <span>Family Tree</span>
                  </h3>
                  <span className="text-xs text-gray-400">2 levels up & 2 levels down · Click any person</span>
                </div>
                <PedigreeTree
                  ancestors={activeAncestors}
                  selectedNode={displayAncestor}
                  onSelect={setSelectedAncestor}
                  onEdit={!isViewingOther ? onEditAncestor : undefined}
                />
              </div>
            </>
          ) : (
            /* Empty state */
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
                <TreePine className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                {isViewingOther ? `${viewingConnection?.name} hasn't added family members yet` : 'Start your family tree'}
              </h3>
              <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">
                {isViewingOther
                  ? 'Once they add members to their tree, you will be able to explore them here.'
                  : 'Add your parents, grandparents, or other family members to build your ancestral history.'}
              </p>
              {!isViewingOther && (
                <button
                  onClick={onOpenAddAncestor}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Member</span>
                </button>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
