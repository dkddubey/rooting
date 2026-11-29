import React, { useState } from 'react';
import { UserConnectionItem, RelationshipRequestItem } from '../types/index.js';
import { Users, UserPlus, GitMerge, Check, X, Clock, Heart, Trash2, Pencil, Search } from 'lucide-react';

interface DiscoverUser {
  id: string;
  name: string;
  email: string;
  bio: string;
  originPlaces?: string[];
  birthPlace?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
}

interface ConnectionsViewProps {
  connections: UserConnectionItem[];
  onRespond: (id: string, status: 'ACCEPTED' | 'REJECTED') => Promise<void>;
  onInspectKinship: (otherUserId: string, otherUserName: string) => Promise<void>;
  onSendRequest: (receiverId: string, connectionType: 'FAMILY' | 'FRIEND') => Promise<void>;
  onDeleteConnection?: (id: string) => Promise<void>;
  onToggleEditPermission?: (id: string, allowEdit: boolean) => Promise<void>;
  allUsers: DiscoverUser[];
  currentUserId?: string;
  relationshipRequests?: RelationshipRequestItem[];
  onRespondRelationship?: (id: string, status: 'ACCEPTED' | 'REJECTED') => Promise<void>;
}

export const ConnectionsView: React.FC<ConnectionsViewProps> = ({
  connections,
  onRespond,
  onInspectKinship,
  onSendRequest,
  onDeleteConnection,
  onToggleEditPermission,
  allUsers,
  currentUserId,
  relationshipRequests = [],
  onRespondRelationship
}) => {
  const [activeTab, setActiveTab] = useState<'relatives' | 'pending' | 'discover'>('relatives');
  const [selectedConnectionType, setSelectedConnectionType] = useState<'FAMILY' | 'FRIEND'>('FAMILY');
  const [searchQuery, setSearchQuery] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [birthPlaceFilter, setBirthPlaceFilter] = useState('');
  const [fatherFilter, setFatherFilter] = useState('');
  const [motherFilter, setMotherFilter] = useState('');
  const [sendingUserId, setSendingUserId] = useState<string | null>(null);

  const pendingRequests = connections.filter(c => c.status === 'PENDING' && !c.isRequester);
  const pendingRelRequests = relationshipRequests.filter(r => r.status === 'PENDING' && !r.isRequester);
  const totalPendingCount = pendingRequests.length + pendingRelRequests.length;
  const acceptedFamily = connections.filter(c => c.status === 'ACCEPTED' && c.connectionType !== 'FRIEND');
  const acceptedFriends = connections.filter(c => c.status === 'ACCEPTED' && c.connectionType === 'FRIEND');

  const handleSendToUser = async (userId: string) => {
    setSendingUserId(userId);
    try {
      await onSendRequest(userId, selectedConnectionType);
    } finally {
      setSendingUserId(null);
    }
  };

  // Discoverable users (excluding self), filtered by name, birthplace, father, and mother name
  const discoverUsers = allUsers
    .filter(u => u.id !== currentUserId)
    .filter(u => {
      const q = searchQuery.trim().toLowerCase();
      const nf = nameFilter.trim().toLowerCase();
      const bf = birthPlaceFilter.trim().toLowerCase();
      const ff = fatherFilter.trim().toLowerCase();
      const mf = motherFilter.trim().toLowerCase();

      const nameVal = `${u.name} ${u.email}`.toLowerCase();
      const placeVal = `${u.birthPlace || ''} ${(u.originPlaces || []).join(' ')}`.toLowerCase();
      const fatherVal = (u.fatherName || '').toLowerCase();
      const motherVal = (u.motherName || '').toLowerCase();

      if (q && !(nameVal.includes(q) || placeVal.includes(q) || fatherVal.includes(q) || motherVal.includes(q))) {
        return false;
      }
      if (nf && !nameVal.includes(nf)) return false;
      if (bf && !placeVal.includes(bf)) return false;
      if (ff && !fatherVal.includes(ff)) return false;
      if (mf && !motherVal.includes(mf)) return false;
      return true;
    });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="p-6 bg-white rounded-2xl border border-parchment-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heading text-2xl font-bold text-slate-900">
            Kinship & Relatives Network
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Connect with family branches, confirm common ancestors, and share genealogical records.
          </p>
        </div>

        {/* Tab buttons */}
        <div className="flex items-center space-x-1 bg-parchment-100 p-1 rounded-xl border border-parchment-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('relatives')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'relatives' ? 'bg-white text-forest-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Family & Friends ({acceptedFamily.length + acceptedFriends.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-3 py-1.5 rounded-lg transition relative ${
              activeTab === 'pending' ? 'bg-white text-forest-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Requests ({totalPendingCount})
            {totalPendingCount > 0 && (
              <span className="ml-1.5 px-1.5 py-0.2 bg-amber-500 text-white rounded-full text-[10px]">
                {totalPendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('discover')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'discover' ? 'bg-white text-forest-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Discover Researchers
          </button>
        </div>
      </div>

      {/* Family & Friends List */}
      {activeTab === 'relatives' && (
        <div className="space-y-6">
          {acceptedFamily.length === 0 && acceptedFriends.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-parchment-200">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-lg text-slate-800">
                No Connections Yet
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                Connect with family members or friends to collaborate and share family trees.
              </p>
              <button
                onClick={() => setActiveTab('discover')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition"
              >
                Find & Connect With Users
              </button>
            </div>
          ) : (
            <>
              {acceptedFamily.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Family ({acceptedFamily.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {acceptedFamily.map(conn => (
                      <div
                        key={conn.id}
                        className="p-5 bg-white rounded-xl border border-parchment-200 shadow-sm hover:border-blue-300 transition space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full bg-green-100 text-green-800 flex items-center justify-center font-bold text-sm">
                              {conn.otherUser.name.charAt(0)}
                            </div>
                            <div>
                              <h4 className="font-bold text-slate-900 text-sm">{conn.otherUser.name}</h4>
                              <p className="text-xs text-slate-500">{conn.otherUser.email}</p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-green-50 text-green-700 border border-green-200">
                            Family
                          </span>
                        </div>
                        {conn.kinshipTitle && (
                          <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-medium text-gray-800">
                            {conn.kinshipTitle}
                          </div>
                        )}
                        {conn.otherUser.bio && (
                          <p className="text-xs text-slate-600 italic line-clamp-2">"{conn.otherUser.bio}"</p>
                        )}
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          {conn.canEditOther && (
                            <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                              <Pencil className="w-3 h-3" />
                              <span>You can edit their non-private members</span>
                            </div>
                          )}
                          {onToggleEditPermission && (
                            <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer select-none">
                              <span>Allow editing my non-private members</span>
                              <input
                                type="checkbox"
                                checked={Boolean(conn.otherCanEditMe)}
                                onChange={e => onToggleEditPermission(conn.id, e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                              />
                            </label>
                          )}
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          {onDeleteConnection ? (
                            <button
                              onClick={() => onDeleteConnection(conn.id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 text-xs font-medium rounded-lg transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          ) : <span />}
                          <button
                            onClick={() => onInspectKinship(conn.otherUser.id, conn.otherUser.name)}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold rounded-lg transition"
                          >
                            <GitMerge className="w-3.5 h-3.5" />
                            <span>Explore Kinship</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {acceptedFriends.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Friends ({acceptedFriends.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {acceptedFriends.map(conn => (
                      <div
                        key={conn.id}
                        className="p-5 bg-white rounded-xl border border-parchment-200 shadow-sm hover:border-blue-300 transition space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-sm">
                              {conn.otherUser.name.charAt(0)}
                            </div>
                            <div>
                              <h4 className="font-bold text-slate-900 text-sm">{conn.otherUser.name}</h4>
                              <p className="text-xs text-slate-500">{conn.otherUser.email}</p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                            Friend
                          </span>
                        </div>
                        {conn.otherUser.bio && (
                          <p className="text-xs text-slate-600 italic line-clamp-2">"{conn.otherUser.bio}"</p>
                        )}
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          {conn.canEditOther && (
                            <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                              <Pencil className="w-3 h-3" />
                              <span>You can edit their non-private members</span>
                            </div>
                          )}
                          {onToggleEditPermission && (
                            <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer select-none">
                              <span>Allow editing my non-private members</span>
                              <input
                                type="checkbox"
                                checked={Boolean(conn.otherCanEditMe)}
                                onChange={e => onToggleEditPermission(conn.id, e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                              />
                            </label>
                          )}
                        </div>
                        {onDeleteConnection && (
                          <div className="pt-2 border-t border-slate-100 flex justify-end">
                            <button
                              onClick={() => onDeleteConnection(conn.id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 text-xs font-medium rounded-lg transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Pending Connection & Family Relationship Requests */}
      {activeTab === 'pending' && (
        <div className="space-y-3">
          {totalPendingCount === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-parchment-200">
              <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No Pending Requests</p>
              <p className="text-xs text-slate-500">You are all caught up!</p>
            </div>
          ) : (
            <>
              {pendingRelRequests.map(rel => (
                <div
                  key={rel.id}
                  className="p-4 bg-white rounded-xl border border-blue-200 shadow-sm flex items-center justify-between gap-4"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-sm">
                      <Heart className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        {rel.requester.name}
                      </h4>
                      <p className="text-xs text-slate-600">
                        Wants to link you in their family tree as their{' '}
                        <strong className="text-blue-700">{rel.role.toLowerCase()}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Accepting will add you both to each other&apos;s family trees.
                      </p>
                    </div>
                  </div>

                  {onRespondRelationship && (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => onRespondRelationship(rel.id, 'ACCEPTED')}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        onClick={() => onRespondRelationship(rel.id, 'REJECTED')}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Reject"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {pendingRequests.map(req => (
              <div
                key={req.id}
                className="p-4 bg-white rounded-xl border border-amber-200 shadow-sm flex items-center justify-between gap-4"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-sm">
                    {req.otherUser.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      {req.otherUser.name}
                    </h4>
                    <p className="text-xs text-slate-500">
                      Wants to connect as <strong className="text-slate-800">{(req.connectionType || 'FAMILY').toLowerCase()}</strong>
                    </p>
                    {req.kinshipTitle && (
                      <p className="text-xs text-forest-700 font-medium mt-0.5">
                        Predicted: {req.kinshipTitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => onRespond(req.id, 'ACCEPTED')}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 bg-forest-700 hover:bg-forest-800 text-white text-xs font-bold rounded-lg transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    onClick={() => onRespond(req.id, 'REJECTED')}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                    title="Reject"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            </>
          )}
        </div>
      )}

      {/* Discover & Search Users */}
      {activeTab === 'discover' && (
        <div className="bg-white p-6 rounded-2xl border border-parchment-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif-heading font-bold text-lg text-slate-900">
                Search &amp; Connect with Users
              </h3>
              <p className="text-xs text-slate-500">
                Search by name, birthplace, father&apos;s name, or mother&apos;s name.
              </p>
            </div>
            <div className="flex items-center space-x-3 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
              <span className="text-xs font-semibold text-slate-600">Connect as:</span>
              <label className="flex items-center space-x-1.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="connectionType"
                  value="FAMILY"
                  checked={selectedConnectionType === 'FAMILY'}
                  onChange={() => setSelectedConnectionType('FAMILY')}
                  className="text-blue-600"
                />
                <span>Family</span>
              </label>
              <label className="flex items-center space-x-1.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="connectionType"
                  value="FRIEND"
                  checked={selectedConnectionType === 'FRIEND'}
                  onChange={() => setSelectedConnectionType('FRIEND')}
                  className="text-blue-600"
                />
                <span>Friend</span>
              </label>
            </div>
          </div>

          {/* Search Bar & Specific Field Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Quick search by name, email, birthplace, father or mother name..."
                className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={nameFilter}
                onChange={e => setNameFilter(e.target.value)}
                placeholder="Filter by name..."
                className="text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
              <input
                type="text"
                value={birthPlaceFilter}
                onChange={e => setBirthPlaceFilter(e.target.value)}
                placeholder="Filter by birthplace..."
                className="text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
              <input
                type="text"
                value={fatherFilter}
                onChange={e => setFatherFilter(e.target.value)}
                placeholder="Filter by father's name..."
                className="text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
              <input
                type="text"
                value={motherFilter}
                onChange={e => setMotherFilter(e.target.value)}
                placeholder="Filter by mother's name..."
                className="text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Matching Users List */}
          {discoverUsers.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
              No matching users found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {discoverUsers.map(u => {
                const existing = connections.find(c => c.otherUser.id === u.id);
                return (
                  <div
                    key={u.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start space-x-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs shrink-0">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 text-sm truncate">{u.name}</h4>
                        <p className="text-xs text-slate-500 truncate">{u.email}</p>
                        {u.birthPlace && (
                          <p className="text-[11px] text-slate-600 mt-1 truncate">
                            Birthplace: {u.birthPlace}
                          </p>
                        )}
                        {(u.fatherName || u.motherName) && (
                          <p className="text-[11px] text-slate-600 truncate">
                            {u.fatherName ? `Father: ${u.fatherName}` : ''}
                            {u.fatherName && u.motherName ? ' · ' : ''}
                            {u.motherName ? `Mother: ${u.motherName}` : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {existing?.status === 'ACCEPTED' ? (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Connected
                        </span>
                      ) : existing?.status === 'PENDING' ? (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {existing.isRequester ? 'Sent' : 'Pending'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={sendingUserId === u.id}
                          onClick={() => handleSendToUser(u.id)}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{sendingUserId === u.id ? 'Sending...' : 'Connect'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

