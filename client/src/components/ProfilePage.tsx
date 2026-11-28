import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { Ancestor, UserConnectionItem, RelationshipRequestItem } from '../types/index.js';
import { Mail, MapPin, Edit2, X, Users, Clock, Heart } from 'lucide-react';

interface ProfilePageProps {
  ancestors: Ancestor[];
  connections: UserConnectionItem[];
  relationshipRequests: RelationshipRequestItem[];
  onDataUpdated: () => Promise<void>;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  ancestors,
  connections,
  relationshipRequests,
  onDataUpdated
}) => {
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [originInput, setOriginInput] = useState('');
  const [origins, setOrigins] = useState<string[]>(user?.originPlaces || []);
  const [fatherId, setFatherId] = useState<string>('');
  const [motherId, setMotherId] = useState<string>('');
  const [spouseId, setSpouseId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setBio(user?.bio || '');
    setOrigins(user?.originPlaces || []);
    setFatherId(user?.fatherId || '');
    setMotherId(user?.motherId || '');
    setSpouseId(user?.spouseId || '');
  }, [user]);

  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';

  const acceptedConnections = connections.filter(c => c.status === 'ACCEPTED');
  const potentialFathers = ancestors.filter(a => a.gender === 'male' || a.gender === 'other');
  const potentialMothers = ancestors.filter(a => a.gender === 'female' || a.gender === 'other');
  const potentialSpouses = ancestors;

  const currentFather = ancestors.find(a => a.id === user?.fatherId);
  const currentMother = ancestors.find(a => a.id === user?.motherId);
  const currentSpouse = ancestors.find(a => a.id === user?.spouseId);

  const pendingSentRequests = relationshipRequests.filter(r => r.isRequester && r.status === 'PENDING');

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const requestsSent: string[] = [];

      const resolveField = async (val: string, role: 'FATHER' | 'MOTHER' | 'SPOUSE'): Promise<string | null> => {
        if (val.startsWith('user:')) {
          const targetUserId = val.slice(5);
          await api.sendRelationshipRequest(targetUserId, role);
          const conn = acceptedConnections.find(c => c.otherUser.id === targetUserId);
          requestsSent.push(`${role.toLowerCase()} (${conn?.otherUser.name || 'user'})`);
          return role === 'FATHER'
            ? user?.fatherId || null
            : role === 'MOTHER'
            ? user?.motherId || null
            : user?.spouseId || null;
        }
        return val || null;
      };

      const nextFatherId = await resolveField(fatherId, 'FATHER');
      const nextMotherId = await resolveField(motherId, 'MOTHER');
      const nextSpouseId = await resolveField(spouseId, 'SPOUSE');

      await updateProfile({
        name,
        bio,
        originPlaces: origins,
        fatherId: nextFatherId,
        motherId: nextMotherId,
        spouseId: nextSpouseId
      });

      await onDataUpdated();
      setEditing(false);
      if (requestsSent.length > 0) {
        setNotice(`Confirmation request sent for ${requestsSent.join(', ')}. Once accepted, they will appear in your family tree.`);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setName(user?.name || '');
    setBio(user?.bio || '');
    setOrigins(user?.originPlaces || []);
    setFatherId(user?.fatherId || '');
    setMotherId(user?.motherId || '');
    setSpouseId(user?.spouseId || '');
    setEditing(false);
    setError('');
  };

  const addOrigin = () => {
    const t = originInput.trim();
    if (t && !origins.includes(t)) {
      setOrigins([...origins, t]);
      setOriginInput('');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-blue-500 to-blue-700" />

        <div className="px-6 pb-6">
          <div className="flex items-end justify-between -mt-10 mb-4">
            <div className="w-20 h-20 rounded-full bg-blue-600 text-white border-4 border-white shadow-md flex items-center justify-center text-2xl font-bold">
              {initials}
            </div>
            {!editing ? (
              <button
                onClick={() => { setEditing(true); setNotice(''); }}
                className="flex items-center space-x-1.5 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            )}
          </div>

          {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg mb-3">{error}</p>}
          {notice && <p className="text-sm text-blue-700 bg-blue-50 border border-blue-200 px-3 py-2 rounded-lg mb-3">{notice}</p>}

          {!editing ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{user?.name}</h2>
                <div className="flex items-center space-x-1.5 text-gray-500 text-sm mt-1">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{user?.email}</span>
                </div>
              </div>
              {user?.bio && <p className="text-gray-700 text-sm">{user.bio}</p>}

              {(currentFather || currentMother || currentSpouse) && (
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex items-center space-x-1.5 text-gray-500 text-xs mb-2">
                    <Users className="w-3.5 h-3.5" />
                    <span className="font-medium">Immediate Family</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentFather && (
                      <span className="px-3 py-1 bg-blue-50 text-blue-800 border border-blue-200 rounded-full text-xs font-medium">
                        Father: {currentFather.firstName} {currentFather.lastName}
                      </span>
                    )}
                    {currentMother && (
                      <span className="px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-full text-xs font-medium">
                        Mother: {currentMother.firstName} {currentMother.lastName}
                      </span>
                    )}
                    {currentSpouse && (
                      <span className="px-3 py-1 bg-green-50 text-green-800 border border-green-200 rounded-full text-xs font-medium inline-flex items-center gap-1">
                        <Heart className="w-3 h-3" />
                        Spouse: {currentSpouse.firstName} {currentSpouse.lastName}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {pendingSentRequests.length > 0 && (
                <div className="pt-3 border-t border-gray-100 space-y-1.5">
                  <div className="flex items-center space-x-1.5 text-amber-600 text-xs font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Pending Confirmation Requests</span>
                  </div>
                  {pendingSentRequests.map(req => (
                    <div key={req.id} className="text-xs text-gray-600 bg-amber-50 border border-amber-100 px-3 py-1.5 rounded-lg">
                      Waiting for <strong>{req.receiver.name}</strong> to accept being added as your <strong>{req.role.toLowerCase()}</strong>.
                    </div>
                  ))}
                </div>
              )}

              {user?.originPlaces && user.originPlaces.length > 0 && (
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex items-center space-x-1.5 text-gray-500 text-xs mb-2">
                    <MapPin className="w-3.5 h-3.5" />
                    <span className="font-medium">Ancestral Origins</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {user.originPlaces.map(p => (
                      <span key={p} className="px-3 py-1 bg-green-50 text-green-800 border border-green-200 rounded-full text-xs font-medium">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Parents & Spouse Selection (Ancestors + Connected Users) */}
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <p className="text-[11px] text-gray-500">
                  Select from your family members or connected users (connected users will receive an approval request).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Father</label>
                    <select
                      value={fatherId}
                      onChange={e => setFatherId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">None / Not set</option>
                      {potentialFathers.length > 0 && (
                        <optgroup label="Family Members">
                          {potentialFathers.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.firstName} {p.lastName} {p.birthYear ? `(${p.birthYear})` : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {acceptedConnections.length > 0 && (
                        <optgroup label="Connected Users (sends request)">
                          {acceptedConnections.map(c => (
                            <option key={`u-${c.otherUser.id}`} value={`user:${c.otherUser.id}`}>
                              {c.otherUser.name} (Connection)
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Mother</label>
                    <select
                      value={motherId}
                      onChange={e => setMotherId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">None / Not set</option>
                      {potentialMothers.length > 0 && (
                        <optgroup label="Family Members">
                          {potentialMothers.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.firstName} {p.lastName} {p.birthYear ? `(${p.birthYear})` : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {acceptedConnections.length > 0 && (
                        <optgroup label="Connected Users (sends request)">
                          {acceptedConnections.map(c => (
                            <option key={`u-${c.otherUser.id}`} value={`user:${c.otherUser.id}`}>
                              {c.otherUser.name} (Connection)
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Spouse</label>
                    <select
                      value={spouseId}
                      onChange={e => setSpouseId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">None / Not set</option>
                      {potentialSpouses.length > 0 && (
                        <optgroup label="Family Members">
                          {potentialSpouses.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.firstName} {p.lastName} {p.birthYear ? `(${p.birthYear})` : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {acceptedConnections.length > 0 && (
                        <optgroup label="Connected Users (sends request)">
                          {acceptedConnections.map(c => (
                            <option key={`u-${c.otherUser.id}`} value={`user:${c.otherUser.id}`}>
                              {c.otherUser.name} (Connection)
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Bio</label>
                <textarea
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  rows={3}
                  placeholder="Tell your family story..."
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Ancestral Origin Places</label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={originInput}
                    onChange={e => setOriginInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addOrigin(); } }}
                    placeholder="e.g. Punjab, India"
                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button type="button" onClick={addOrigin} className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-200 transition">
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {origins.map(o => (
                    <span key={o} className="inline-flex items-center px-3 py-1 bg-green-50 text-green-800 border border-green-200 rounded-full text-xs">
                      {o}
                      <button type="button" onClick={() => setOrigins(origins.filter(x => x !== o))} className="ml-1.5 hover:text-red-600">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
