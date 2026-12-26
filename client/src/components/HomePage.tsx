import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { Member, UserConnectionItem } from '../types/index.js';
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
  Lock,
  Link2,
  Info,
  X,
  Pencil
} from 'lucide-react';
import { PedigreeTree } from './PedigreeTree.js';

interface HomePageProps {
  members: Member[];
  connections: UserConnectionItem[];
  onOpenAddMember: () => void;
  onEditMember: (m: Member, treeMembers?: Member[]) => void;
  onDeleteMember: (id: string) => Promise<void>;
  onDeleteConnection: (id: string) => Promise<void>;
  onDataUpdated: () => Promise<void>;
}

export const HomePage: React.FC<HomePageProps> = ({
  members,
  connections,
  onOpenAddMember,
  onEditMember,
  onDeleteMember,
  onDeleteConnection,
  onDataUpdated
}) => {
  const { user } = useAuth();
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [showMemberList, setShowMemberList] = useState(false);
  const [linkingUser, setLinkingUser] = useState(false);
  const [linkEmail, setLinkEmail] = useState('');
  const [linkError, setLinkError] = useState('');
  const [showAboutModal, setShowAboutModal] = useState(false);

  const [viewingConnection, setViewingConnection] = useState<{
    id: string;
    name: string;
    members: Member[];
    canEditTree?: boolean;
  } | null>(null);
  const [loadingConnection, setLoadingConnection] = useState(false);
  const [connectionError, setConnectionError] = useState('');

  const isViewingOther = Boolean(viewingConnection);
  const activeMembers = viewingConnection ? viewingConnection.members : members;
  const memberMap = new Map(activeMembers.map(m => [m.id, m]));

  // Default to the logged-in user's own Member record in their tree
  const selfMember = !isViewingOther
    ? activeMembers.find(m => m.linkedUserId === user?.id)
    : undefined;

  const displayMember = selectedMember && memberMap.has(selectedMember.id)
    ? memberMap.get(selectedMember.id)!
    : selfMember || activeMembers[0] || null;

  const canEditDisplayMember = Boolean(
    displayMember &&
      !displayMember.isRedacted &&
      ((!isViewingOther && displayMember.ownerUserId === user?.id) ||
        (isViewingOther && viewingConnection?.canEditTree && displayMember.visibility !== 'PRIVATE'))
  );

  useEffect(() => {
    setShowAboutModal(false);
  }, [displayMember?.id]);

  const acceptedConnections = connections.filter(c => c.status === 'ACCEPTED');
  const familyConnections = acceptedConnections.filter(c => c.connectionType !== 'FRIEND');
  const friendConnections = acceptedConnections.filter(c => c.connectionType === 'FRIEND');

  const handleSelectFamilyConnection = async (conn: UserConnectionItem) => {
    setConnectionError('');
    setLoadingConnection(true);
    try {
      const graph = await api.getTreeGraph(conn.otherUser.id);
      const connMembers = (graph.nodes || []).map(n => n.data);
      setViewingConnection({
        id: conn.otherUser.id,
        name: conn.otherUser.name,
        members: connMembers,
        canEditTree: Boolean(graph.canEditTree)
      });
      const targetSelf =
        connMembers.find(m => m.linkedUserId === conn.otherUser.id) ||
        connMembers.find(m => !m.isRedacted);
      setSelectedMember(targetSelf || connMembers[0] || null);
    } catch (err: any) {
      setConnectionError(err.message || `Could not load ${conn.otherUser.name}'s family tree.`);
    } finally {
      setLoadingConnection(false);
    }
  };

  const handleBackToMyTree = () => {
    setViewingConnection(null);
    setSelectedMember(null);
    setConnectionError('');
  };

  useEffect(() => {
    if (!viewingConnection) return;
    let active = true;
    api.getTreeGraph(viewingConnection.id).then(graph => {
      if (!active) return;
      const connMembers = (graph.nodes || []).map(n => n.data);
      setViewingConnection(prev =>
        prev && prev.id === viewingConnection.id
          ? { ...prev, members: connMembers, canEditTree: Boolean(graph.canEditTree) }
          : prev
      );
    }).catch(() => {});
    return () => { active = false; };
  }, [members, connections]);

  const handleLinkUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayMember || !linkEmail.trim()) return;
    setLinkError('');
    try {
      const updated = await api.linkMemberUser(displayMember.id, { email: linkEmail.trim() });
      setSelectedMember(updated);
      setLinkingUser(false);
      setLinkEmail('');
      await onDataUpdated();
    } catch (err: any) {
      setLinkError(err.message || 'Could not link user.');
    }
  };

  function relationLabel(m: Member): string {
    if (!isViewingOther && m.linkedUserId === user?.id) return 'You';
    if (selfMember) {
      if (selfMember.fatherId === m.id) return 'Father';
      if (selfMember.motherId === m.id) return 'Mother';
      if (selfMember.spouseId === m.id) return 'Spouse';
      if (m.fatherId === selfMember.id || m.motherId === selfMember.id) {
        return m.gender === 'female' ? 'Daughter' : m.gender === 'male' ? 'Son' : 'Child';
      }
    }
    return 'Family Member';
  }

  const isMale = (m: Member) => m.gender === 'male';
  const isFemale = (m: Member) => m.gender === 'female';

  const genderColor = (m: Member) =>
    isMale(m) ? 'bg-blue-100 text-blue-800 border-blue-200' :
    isFemale(m) ? 'bg-rose-100 text-rose-800 border-rose-200' :
    'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <div className="max-w-6xl mx-auto px-3 md:px-4 py-3 md:py-6 h-[calc(100dvh-7.25rem)] md:h-auto overflow-hidden md:overflow-visible">
      <div className="flex flex-col md:flex-row gap-3 md:gap-5 h-full md:h-auto">
        {/* LEFT PANEL — Connections (Family & Friends) + Collapsible Members */}
        <aside className="hidden md:block w-72 shrink-0 space-y-4">
          {/* User profile card */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center shadow-sm">
            <div className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center text-xl font-bold mx-auto mb-2">
              {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div className="font-semibold text-gray-900 text-sm">{user?.name}</div>
            <div className="text-xs text-gray-500 truncate">{user?.email}</div>
            {user?.member?.details && <div className="text-xs text-gray-500 mt-1 line-clamp-2">{user.member.details}</div>}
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

          {/* Connections — Separated into Family & Friends */}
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
                No connections yet.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {/* Family Section */}
                {familyConnections.length > 0 && (
                  <div>
                    <div className="px-4 py-1.5 bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                      Family ({familyConnections.length})
                    </div>
                    <div className="divide-y divide-gray-50 max-h-48 overflow-y-auto">
                      {familyConnections.map(c => {
                        const isActive = viewingConnection?.id === c.otherUser.id;
                        return (
                          <div
                            key={c.id}
                            className={`w-full px-4 py-2.5 hover:bg-gray-50 transition flex items-center space-x-2 ${
                              isActive ? 'bg-blue-50' : ''
                            }`}
                          >
                            <button
                              onClick={() => handleSelectFamilyConnection(c)}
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
                  </div>
                )}

                {/* Friends Section */}
                {friendConnections.length > 0 && (
                  <div>
                    <div className="px-4 py-1.5 bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                      Friends ({friendConnections.length})
                    </div>
                    <div className="divide-y divide-gray-50 max-h-40 overflow-y-auto">
                      {friendConnections.map(c => {
                        const isActive = viewingConnection?.id === c.otherUser.id;
                        return (
                          <div
                            key={c.id}
                            className={`w-full px-4 py-2.5 hover:bg-gray-50 transition flex items-center space-x-2 ${
                              isActive ? 'bg-blue-50' : ''
                            }`}
                          >
                            <button
                              onClick={() => handleSelectFamilyConnection(c)}
                              disabled={loadingConnection}
                              className="flex items-center space-x-3 flex-1 min-w-0 text-left"
                            >
                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-xs font-bold shrink-0">
                                {c.otherUser.name[0]}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium text-gray-900 truncate">{c.otherUser.name}</div>
                                <div className="text-xs text-gray-400">View family tree</div>
                              </div>
                              <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-gray-300'}`} />
                            </button>
                            <button
                              onClick={async e => {
                                e.stopPropagation();
                                if (isActive) handleBackToMyTree();
                                await onDeleteConnection(c.id);
                              }}
                              title="Remove friend"
                              className="p-1 text-gray-300 hover:text-red-600 hover:bg-red-50 rounded transition shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Collapsible Family Members List (hidden by default) */}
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
                <span>{activeMembers.length}</span>
                {showMemberList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {showMemberList && (
              activeMembers.length === 0 ? (
                <div className="p-4 border-t border-gray-100 text-center text-xs text-gray-500">
                  No family members yet.
                </div>
              ) : (
                <div className="divide-y divide-gray-50 border-t border-gray-100 max-h-80 overflow-y-auto">
                  {activeMembers.map(m => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMember(m)}
                      className={`w-full text-left px-4 py-2.5 hover:bg-gray-50 transition flex items-center space-x-3 ${
                        displayMember?.id === m.id ? 'bg-blue-50' : ''
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${genderColor(m)}`}>
                        {m.firstName[0]}{m.lastName?.[0] || ''}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-gray-900 truncate">
                          {m.firstName} {m.lastName}
                        </div>
                        <div className="text-[11px] text-gray-400 truncate">
                          {m.details || m.gender}
                        </div>
                      </div>
                      {displayMember?.id === m.id && (
                        <ChevronRight className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )
            )}
          </div>
        </aside>

        {/* MIDDLE PANEL — Member Details + Branching Tree */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col gap-3 md:gap-5">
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

          {displayMember ? (
            <>
              {/* Member Profile Card */}
              <div className="shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className={`h-2 md:h-20 ${isMale(displayMember) ? 'bg-gradient-to-r from-blue-400 to-blue-600' : isFemale(displayMember) ? 'bg-gradient-to-r from-rose-400 to-rose-600' : 'bg-gradient-to-r from-green-500 to-green-700'}`} />
                <div className="px-4 pb-3.5 md:px-6 md:pb-5">
                  <div className="flex items-center md:items-end space-x-3 md:space-x-4 mt-3 md:-mt-8 mb-2.5 md:mb-4">
                    <div className={`w-11 h-11 md:w-16 md:h-16 rounded-full border-2 md:border-4 border-white shadow-md flex items-center justify-center text-sm md:text-xl font-bold shrink-0 ${
                      isMale(displayMember) ? 'bg-blue-600 text-white' :
                      isFemale(displayMember) ? 'bg-rose-500 text-white' :
                      'bg-green-700 text-white'
                    }`}>
                      {displayMember.isRedacted ? (
                        <Lock className="w-5 h-5 md:w-7 md:h-7" />
                      ) : (
                        <>
                          {displayMember.firstName[0]}{displayMember.lastName?.[0] || ''}
                        </>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 md:pb-1">
                      <h2 className="text-base md:text-xl font-bold text-gray-900 truncate">
                        {displayMember.isRedacted ? 'Locked' : `${displayMember.firstName} ${displayMember.lastName}`}
                      </h2>
                      <div className="flex items-center space-x-2">
                        <p className="text-xs md:text-sm text-gray-500">
                          {displayMember.isRedacted ? 'Details hidden by privacy settings' : relationLabel(displayMember)}
                        </p>
                        {!isViewingOther && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600">
                            {displayMember.visibility === 'PRIVATE' ? (
                              <>
                                <Lock className="w-2.5 h-2.5" />
                                <span>Private</span>
                              </>
                            ) : displayMember.visibility === 'PUBLIC' ? (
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
                    {!displayMember.isRedacted && (
                      <div className="ml-auto flex items-center space-x-3">
                        <button
                          type="button"
                          onClick={() => setShowAboutModal(true)}
                          className="inline-flex items-center space-x-1 text-xs text-slate-600 hover:text-blue-600 font-medium px-2 py-1 rounded-lg bg-gray-100 hover:bg-blue-50 transition"
                        >
                          <Info className="w-3.5 h-3.5" />
                          <span>About</span>
                        </button>
                        {canEditDisplayMember && (
                          <button
                            onClick={() => onEditMember(displayMember, activeMembers)}
                            className="text-xs text-blue-600 hover:underline font-medium"
                          >
                            Edit
                          </button>
                        )}
                        {!isViewingOther &&
                          displayMember.ownerUserId === user?.id &&
                          displayMember.linkedUserId !== user?.id && (
                            <button
                              onClick={async () => {
                                await onDeleteMember(displayMember.id);
                                if (selectedMember?.id === displayMember.id) {
                                  setSelectedMember(null);
                                }
                              }}
                              className="inline-flex items-center space-x-1 text-xs text-red-600 hover:underline font-medium"
                              title="Delete member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                      </div>
                    )}
                  </div>

                  {/* Linked User status (no internal IDs exposed) */}
                  <div className="mt-2.5 pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center space-x-1.5 text-gray-600">
                      <Link2 className="w-3.5 h-3.5 text-gray-400" />
                      <span>
                        Linked to application user:{' '}
                        {displayMember.linkedUser ? (
                          <strong className="text-blue-700">Yes ({displayMember.linkedUser.email})</strong>
                        ) : (
                          <span className="text-gray-400">No</span>
                        )}
                      </span>
                    </div>

                    {!isViewingOther && !displayMember.linkedUser && displayMember.ownerUserId === user?.id && (
                      <button
                        type="button"
                        onClick={() => { setLinkingUser(prev => !prev); setLinkError(''); }}
                        className="text-blue-600 hover:underline font-medium"
                      >
                        {linkingUser ? 'Cancel' : 'Link to User'}
                      </button>
                    )}
                  </div>

                  {linkingUser && (
                    <form onSubmit={handleLinkUser} className="mt-2 flex items-center gap-2">
                      <input
                        type="email"
                        required
                        value={linkEmail}
                        onChange={e => setLinkEmail(e.target.value)}
                        placeholder="Enter user's email to link..."
                        className="flex-1 text-xs px-3 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition"
                      >
                        Link
                      </button>
                      {linkError && <span className="text-xs text-red-600">{linkError}</span>}
                    </form>
                  )}

                  {/* Immediate Parents / Spouse + Single Add Member Button */}
                  <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="hidden md:flex flex-wrap items-center gap-2">
                      {displayMember.father && (
                        <button
                          onClick={() => setSelectedMember(memberMap.get(displayMember.fatherId!) || null)}
                          className="text-xs px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full hover:bg-blue-100 transition"
                        >
                          👤 Father: {displayMember.father.firstName}
                        </button>
                      )}
                      {displayMember.mother && (
                        <button
                          onClick={() => setSelectedMember(memberMap.get(displayMember.motherId!) || null)}
                          className="text-xs px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full hover:bg-rose-100 transition"
                        >
                          👤 Mother: {displayMember.mother.firstName}
                        </button>
                      )}
                      {displayMember.spouse && (
                        <button
                          onClick={() => setSelectedMember(memberMap.get(displayMember.spouseId!) || null)}
                          className="text-xs px-2.5 py-1 bg-green-50 text-green-700 rounded-full hover:bg-green-100 transition"
                        >
                          <Heart className="w-3 h-3 inline mr-1" />
                          Spouse: {displayMember.spouse.firstName}
                        </button>
                      )}
                      {!displayMember.father && !displayMember.mother && !displayMember.spouse && (
                        <span className="text-xs text-gray-400">No immediate parents or spouse linked</span>
                      )}
                    </div>

                    {!isViewingOther && (
                      <button
                        onClick={onOpenAddMember}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Member</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Branching Family Tree View */}
              <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm p-3.5 md:p-5">
                <div className="shrink-0 flex items-center justify-between mb-2 md:mb-3">
                  <h3 className="font-semibold text-gray-900 text-sm flex items-center space-x-2">
                    <TreePine className="w-4 h-4 text-green-600" />
                    <span>Family Tree</span>
                  </h3>
                  <span className="text-xs text-gray-400">
                    {isViewingOther ? 'Full family tree · Click any person' : '2 levels up & 2 levels down · Click any person'}
                  </span>
                </div>
                <PedigreeTree
                  members={activeMembers}
                  selectedNode={displayMember}
                  onSelect={setSelectedMember}
                  onEdit={!isViewingOther ? onEditMember : undefined}
                  showFullTree={isViewingOther}
                />
              </div>
            </>
          ) : (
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
                  : 'Add your parents, grandparents, or other family members to build your family history.'}
              </p>
              {!isViewingOther && (
                <button
                  onClick={onOpenAddMember}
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

      {showAboutModal && displayMember && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAboutModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-gray-200 shadow-xl w-full max-w-md overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-gray-900">
                  About {displayMember.firstName} {displayMember.lastName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAboutModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                {displayMember.details || 'No details provided yet.'}
              </p>
            </div>
            <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-end space-x-2">
              {canEditDisplayMember && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAboutModal(false);
                    onEditMember(displayMember, activeMembers);
                  }}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAboutModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
