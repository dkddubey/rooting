import React, { useState, useEffect } from 'react';
import { Member, UserConnectionItem } from '../types/index.js';
import { X, Sparkles, UserPlus } from 'lucide-react';

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<Member>) => Promise<void>;
  existingMembers: Member[];
  editingMember?: Member | null;
  initialParent?: Member | null;
  connections?: UserConnectionItem[];
  onSendRelationshipRequest?: (receiverId: string, role: 'SPOUSE' | 'FATHER' | 'MOTHER', targetMemberId?: string) => Promise<void>;
}

export const AddMemberModal: React.FC<AddMemberModalProps> = ({
  isOpen,
  onClose,
  onSave,
  existingMembers,
  editingMember,
  initialParent,
  connections = [],
  onSendRelationshipRequest
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [maidenName, setMaidenName] = useState('');
  const [gender, setGender] = useState('male');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [deathPlace, setDeathPlace] = useState('');
  const [bio, setBio] = useState('');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'CONNECTIONS' | 'PRIVATE'>('CONNECTIONS');
  const [linkedUserId, setLinkedUserId] = useState('');
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');
  const [spouseId, setSpouseId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingMember) {
      setFirstName(editingMember.firstName);
      setLastName(editingMember.lastName);
      setMaidenName(editingMember.maidenName || '');
      setGender(editingMember.gender || 'male');
      setBirthYear(editingMember.birthYear ? String(editingMember.birthYear) : '');
      setDeathYear(editingMember.deathYear ? String(editingMember.deathYear) : '');
      setBirthPlace(editingMember.birthPlace || '');
      setDeathPlace(editingMember.deathPlace || '');
      setBio(editingMember.bio || '');
      setVisibility(editingMember.visibility || 'CONNECTIONS');
      setLinkedUserId(editingMember.linkedUserId || '');
      setFatherId(editingMember.fatherId || '');
      setMotherId(editingMember.motherId || '');
      setSpouseId(editingMember.spouseId || '');
    } else if (initialParent) {
      setFirstName('');
      setLastName(initialParent.lastName);
      setMaidenName('');
      setGender('male');
      setBirthYear('');
      setDeathYear('');
      setBirthPlace(initialParent.birthPlace || '');
      setDeathPlace('');
      setBio('');
      setVisibility('CONNECTIONS');
      setLinkedUserId('');
      if (initialParent.gender === 'male') {
        setFatherId(initialParent.id);
        setMotherId('');
      } else {
        setMotherId(initialParent.id);
        setFatherId('');
      }
      setSpouseId('');
    } else {
      setFirstName('');
      setLastName('');
      setMaidenName('');
      setGender('male');
      setBirthYear('');
      setDeathYear('');
      setBirthPlace('');
      setDeathPlace('');
      setBio('');
      setVisibility('CONNECTIONS');
      setLinkedUserId('');
      setFatherId('');
      setMotherId('');
      setSpouseId('');
    }
    setError('');
  }, [editingMember, initialParent, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!firstName.trim() || !lastName.trim()) {
      setError('First and Last Name are required.');
      return;
    }

    setSubmitting(true);
    try {
      const isUserFather = fatherId.startsWith('user:');
      const isUserMother = motherId.startsWith('user:');
      const isUserSpouse = spouseId.startsWith('user:');

      await onSave({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        maidenName: maidenName.trim() || null,
        gender,
        birthYear: birthYear ? parseInt(birthYear, 10) : null,
        deathYear: deathYear ? parseInt(deathYear, 10) : null,
        birthPlace: birthPlace.trim() || null,
        deathPlace: deathPlace.trim() || null,
        bio: bio.trim() || null,
        visibility,
        linkedUserId: linkedUserId || null,
        fatherId: isUserFather ? editingMember?.fatherId || null : fatherId || null,
        motherId: isUserMother ? editingMember?.motherId || null : motherId || null,
        spouseId: isUserSpouse ? editingMember?.spouseId || null : spouseId || null
      });

      if (onSendRelationshipRequest) {
        if (isUserFather) await onSendRelationshipRequest(fatherId.slice(5), 'FATHER', editingMember?.id);
        if (isUserMother) await onSendRelationshipRequest(motherId.slice(5), 'MOTHER', editingMember?.id);
        if (isUserSpouse) await onSendRelationshipRequest(spouseId.slice(5), 'SPOUSE', editingMember?.id);
      }

      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save member');
    } finally {
      setSubmitting(false);
    }
  };

  const acceptedConnections = connections.filter(c => c.status === 'ACCEPTED');

  const potentialFathers = existingMembers.filter(
    m => (!editingMember || m.id !== editingMember.id) && (m.gender === 'male' || m.gender === 'other')
  );

  const potentialMothers = existingMembers.filter(
    m => (!editingMember || m.id !== editingMember.id) && (m.gender === 'female' || m.gender === 'other')
  );

  const potentialSpouses = existingMembers.filter(
    m => !editingMember || m.id !== editingMember.id
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-slate-900 leading-tight">
                {editingMember ? 'Edit Family Member' : 'Add Family Member'}
              </h3>
              <p className="text-xs text-slate-500 leading-tight">
                Add a member to your family tree
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder="e.g. Raj"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                placeholder="e.g. Kumar"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Maiden Name (Optional)</label>
              <input
                type="text"
                value={maidenName}
                onChange={e => setMaidenName(e.target.value)}
                placeholder="e.g. Sharma"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
              <select
                value={gender}
                onChange={e => setGender(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Birth Year</label>
              <input
                type="number"
                min="1000"
                max="2030"
                value={birthYear}
                onChange={e => setBirthYear(e.target.value)}
                placeholder="e.g. 1965"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Death Year (Leave blank if living)</label>
              <input
                type="number"
                min="1000"
                max="2030"
                value={deathYear}
                onChange={e => setDeathYear(e.target.value)}
                placeholder="Optional"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Birthplace</label>
              <input
                type="text"
                value={birthPlace}
                onChange={e => setBirthPlace(e.target.value)}
                placeholder="e.g. Lucknow, India"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Death Place</label>
              <input
                type="text"
                value={deathPlace}
                onChange={e => setDeathPlace(e.target.value)}
                placeholder="Optional"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Family Relationships */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
              Family Links
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Father</label>
                <select
                  value={fatherId}
                  onChange={e => setFatherId(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">None / Unknown</option>
                  {potentialFathers.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.firstName} {p.lastName} ({p.birthYear || '?'})
                    </option>
                  ))}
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
                <label className="block text-xs font-medium text-slate-600 mb-1">Mother</label>
                <select
                  value={motherId}
                  onChange={e => setMotherId(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">None / Unknown</option>
                  {potentialMothers.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.firstName} {p.lastName} ({p.birthYear || '?'})
                    </option>
                  ))}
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

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Spouse</label>
              <select
                value={spouseId}
                onChange={e => setSpouseId(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              >
                <option value="">None / Not in tree</option>
                {potentialSpouses.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.birthYear || '?'})
                  </option>
                ))}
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

            {/* Optional Linked Application User */}
            {acceptedConnections.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Link to Application User (Optional)
                </label>
                <select
                  value={linkedUserId}
                  onChange={e => setLinkedUserId(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">Not linked to an application user</option>
                  {acceptedConnections.map(c => (
                    <option key={c.otherUser.id} value={c.otherUser.id}>
                      {c.otherUser.name} ({c.otherUser.email})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes & Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={e => setBio(e.target.value)}
              placeholder="Optional notes about this family member..."
              className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Who can see this member?</label>
            <select
              value={visibility}
              onChange={e => setVisibility(e.target.value as 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE')}
              className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
            >
              <option value="CONNECTIONS">Connections Only (visible to connected relatives)</option>
              <option value="PUBLIC">Public (visible to everyone)</option>
              <option value="PRIVATE">Private (hidden from connections — only visible to me)</option>
            </select>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-1 text-[11px] text-blue-700">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Smart matching runs automatically</span>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editingMember ? 'Save Changes' : 'Add Member'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
