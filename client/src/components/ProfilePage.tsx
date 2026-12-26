import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { Member, UserConnectionItem, RelationshipRequestItem } from '../types/index.js';
import { Mail, MapPin, Edit2, Calendar, Users, Clock, Globe, Lock } from 'lucide-react';
import { RelationSelector } from './RelationSelector.js';

interface ProfilePageProps {
  members: Member[];
  connections: UserConnectionItem[];
  relationshipRequests: RelationshipRequestItem[];
  onDataUpdated: () => Promise<void>;
  isOnboarding?: boolean;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  members,
  connections,
  relationshipRequests,
  onDataUpdated,
  isOnboarding = false
}) => {
  const { user, updateProfile } = useAuth();
  const selfMember = user?.member || members.find(m => m.linkedUserId === user?.id) || null;

  const fallbackParts = (user?.name || '').trim().split(/\s+/);

  const [editing, setEditing] = useState(isOnboarding);
  const [firstName, setFirstName] = useState(selfMember?.firstName || fallbackParts[0] || '');
  const [lastName, setLastName] = useState(selfMember?.lastName ?? fallbackParts.slice(1).join(' '));
  const [gender, setGender] = useState(selfMember?.gender || 'male');
  const [details, setDetails] = useState(selfMember?.details || '');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'CONNECTIONS' | 'PRIVATE'>(
    selfMember?.visibility || 'CONNECTIONS'
  );
  const [fatherId, setFatherId] = useState<string>(selfMember?.fatherId || '');
  const [motherId, setMotherId] = useState<string>(selfMember?.motherId || '');
  const [spouseId, setSpouseId] = useState<string>(selfMember?.spouseId || '');
  const [childrenIds, setChildrenIds] = useState<string[]>(
    selfMember
      ? members.filter(x => x.fatherId === selfMember.id || x.motherId === selfMember.id).map(x => x.id)
      : []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const syncFormFromUser = () => {
    const parts = (user?.name || '').trim().split(/\s+/);
    const m = user?.member || members.find(x => x.linkedUserId === user?.id) || null;
    setFirstName(m?.firstName || parts[0] || '');
    setLastName(m?.lastName ?? parts.slice(1).join(' '));
    setGender(m?.gender || 'male');
    setDetails(m?.details || '');
    setVisibility(m?.visibility || 'CONNECTIONS');
    setFatherId(m?.fatherId || '');
    setMotherId(m?.motherId || '');
    setSpouseId(m?.spouseId || '');
    setChildrenIds(
      m ? members.filter(x => x.fatherId === m.id || x.motherId === m.id).map(x => x.id) : []
    );
  };

  useEffect(() => {
    syncFormFromUser();
    if (isOnboarding) setEditing(true);
  }, [user, members, isOnboarding]);

  const initials =
    `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() ||
    user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) ||
    '?';

  const acceptedConnections = connections.filter(c => c.status === 'ACCEPTED');

  const currentFather = members.find(a => a.id === selfMember?.fatherId);
  const currentMother = members.find(a => a.id === selfMember?.motherId);
  const currentSpouse = members.find(a => a.id === selfMember?.spouseId);

  const pendingSentRequests = relationshipRequests.filter(r => r.isRequester && r.status === 'PENDING');

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      setError('First Name and Last Name are required.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const requestsSent: string[] = [];

      const resolveField = async (val: string, role: 'FATHER' | 'MOTHER' | 'SPOUSE'): Promise<string | null> => {
        if (val.startsWith('user:')) {
          const targetUserId = val.slice(5);
          await api.sendRelationshipRequest(targetUserId, role, selfMember?.id);
          const conn = acceptedConnections.find(c => c.otherUser.id === targetUserId);
          requestsSent.push(`${role.toLowerCase()} (${conn?.otherUser.name || 'user'})`);
          return role === 'FATHER'
            ? selfMember?.fatherId || null
            : role === 'MOTHER'
            ? selfMember?.motherId || null
            : selfMember?.spouseId || null;
        }
        return val || null;
      };

      const nextFatherId = await resolveField(fatherId, 'FATHER');
      const nextMotherId = await resolveField(motherId, 'MOTHER');
      const nextSpouseId = await resolveField(spouseId, 'SPOUSE');

      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        details: details.trim() || null,
        visibility,
        fatherId: nextFatherId,
        motherId: nextMotherId,
        spouseId: nextSpouseId,
        childrenIds
      });

      await onDataUpdated();
      if (!isOnboarding) setEditing(false);
      if (requestsSent.length > 0) {
        setNotice(
          `Confirmation request sent for ${requestsSent.join(', ')}. Once accepted, they will appear in your family tree.`
        );
      }
    } catch (e: any) {
      setError(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    syncFormFromUser();
    setEditing(false);
    setError('');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      {isOnboarding && (
        <div className="mb-4 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900">
          <h2 className="text-sm font-bold">Complete Your Profile</h2>
          <p className="text-xs text-blue-800 mt-0.5">
            Fill in your mandatory member details (First Name, Last Name, Gender) to create your profile in the family tree. You can add optional details now or update them anytime later.
          </p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-blue-500 to-blue-700" />
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-12 mb-5 gap-4">
            <div className="flex items-end space-x-4">
              <div className="w-24 h-24 rounded-full bg-blue-600 text-white border-4 border-white shadow-md flex items-center justify-center text-3xl font-bold shrink-0">
                {initials}
              </div>
              <div className="pb-1">
                <h1 className="text-2xl font-bold text-gray-900">
                  {selfMember ? `${selfMember.firstName} ${selfMember.lastName}` : user?.name}
                </h1>
                <p className="text-sm text-gray-500 flex items-center space-x-1">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{user?.email}</span>
                </p>
              </div>
            </div>

            {!editing && !isOnboarding && (
              <button
                onClick={() => setEditing(true)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-lg transition self-start sm:self-auto"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>

          {notice && (
            <div className="mb-4 p-3 text-xs bg-blue-50 border border-blue-200 text-blue-800 rounded-lg">
              {notice}
            </div>
          )}

          {!editing ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                  <span className="text-gray-400 block mb-0.5">Gender</span>
                  <span className="font-semibold text-gray-800 capitalize">{selfMember?.gender || '—'}</span>
                </div>
                {selfMember?.details && (
                  <div className="p-3 rounded-lg bg-gray-50 border border-gray-100 sm:col-span-2 flex items-start space-x-2">
                    <MapPin className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-gray-400 block mb-0.5">Details</span>
                      <span className="font-semibold text-gray-800">{selfMember.details}</span>
                    </div>
                  </div>
                )}
                <div className="p-3 rounded-lg bg-gray-50 border border-gray-100 flex items-center space-x-2">
                  {selfMember?.visibility === 'PRIVATE' ? (
                    <Lock className="w-4 h-4 text-gray-400" />
                  ) : selfMember?.visibility === 'PUBLIC' ? (
                    <Globe className="w-4 h-4 text-gray-400" />
                  ) : (
                    <Users className="w-4 h-4 text-gray-400" />
                  )}
                  <div>
                    <span className="text-gray-400 block">Visibility</span>
                    <span className="font-semibold text-gray-800">{selfMember?.visibility || 'CONNECTIONS'}</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Immediate Family
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                    <span className="text-gray-400 block mb-0.5">Father</span>
                    <span className="font-semibold text-gray-800">
                      {currentFather ? `${currentFather.firstName} ${currentFather.lastName}` : 'Not set'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                    <span className="text-gray-400 block mb-0.5">Mother</span>
                    <span className="font-semibold text-gray-800">
                      {currentMother ? `${currentMother.firstName} ${currentMother.lastName}` : 'Not set'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                    <span className="text-gray-400 block mb-0.5">Spouse</span>
                    <span className="font-semibold text-gray-800">
                      {currentSpouse ? `${currentSpouse.firstName} ${currentSpouse.lastName}` : 'Not set'}
                    </span>
                  </div>
                </div>

                {pendingSentRequests.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {pendingSentRequests.map(req => (
                      <div
                        key={req.id}
                        className="flex items-center space-x-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg"
                      >
                        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          Waiting for <strong>{req.receiver.name}</strong> to accept your{' '}
                          <strong>{req.role.toLowerCase()}</strong> request.
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {error && (
                <div className="p-3 text-xs bg-red-50 border border-red-200 text-red-700 rounded-lg">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    placeholder="e.g. Raj"
                    className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    placeholder="e.g. Kumar"
                    className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Gender *</label>
                <select
                  value={gender}
                  onChange={e => setGender(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  About
                </label>
                <textarea
                  rows={2}
                  value={details}
                  onChange={e => setDetails(e.target.value)}
                  placeholder="e.g. Born in 1990 in Delhi, India."
                  className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Visibility</label>
                <select
                  value={visibility}
                  onChange={e => setVisibility(e.target.value as 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE')}
                  className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="CONNECTIONS">Connections Only</option>
                  <option value="PUBLIC">Public</option>
                  <option value="PRIVATE">Private</option>
                </select>
              </div>

              {!isOnboarding && (
                <RelationSelector
                  currentMemberId={selfMember?.id}
                  members={members}
                  connections={connections}
                  value={{ fatherId, motherId, spouseId, childrenIds }}
                  onChange={next => {
                    setFatherId(next.fatherId);
                    setMotherId(next.motherId);
                    setSpouseId(next.spouseId);
                    setChildrenIds(next.childrenIds);
                  }}
                />
              )}

              <div className="flex justify-end space-x-2 pt-2">
                {!isOnboarding && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-lg"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
                >
                  {saving ? 'Saving...' : isOnboarding ? 'Create My Member Profile' : 'Save Profile'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
