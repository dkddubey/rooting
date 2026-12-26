import React, { useState, useEffect } from 'react';
import { Member, UserConnectionItem } from '../types/index.js';
import { X, Sparkles, UserPlus } from 'lucide-react';
import { RelationSelector } from './RelationSelector.js';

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
  const [gender, setGender] = useState('male');
  const [details, setDetails] = useState('');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'CONNECTIONS' | 'PRIVATE'>('CONNECTIONS');
  const [linkedUserId, setLinkedUserId] = useState('');
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');
  const [spouseId, setSpouseId] = useState('');
  const [childrenIds, setChildrenIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingMember) {
      setFirstName(editingMember.firstName);
      setLastName(editingMember.lastName);
      setGender(editingMember.gender || 'male');
      setDetails(editingMember.details || '');
      setVisibility(editingMember.visibility || 'CONNECTIONS');
      setLinkedUserId(editingMember.linkedUserId || '');
      setFatherId(editingMember.fatherId || '');
      setMotherId(editingMember.motherId || '');
      setSpouseId(editingMember.spouseId || '');
      setChildrenIds(
        existingMembers
          .filter(m => m.fatherId === editingMember.id || m.motherId === editingMember.id)
          .map(m => m.id)
      );
    } else if (initialParent) {
      setFirstName('');
      setLastName(initialParent.lastName);
      setGender('male');
      setDetails('');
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
      setChildrenIds([]);
    } else {
      setFirstName('');
      setLastName('');
      setGender('male');
      setDetails('');
      setVisibility('CONNECTIONS');
      setLinkedUserId('');
      setFatherId('');
      setMotherId('');
      setSpouseId('');
      setChildrenIds([]);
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
        gender,
        details: details.trim() || null,
        visibility,
        linkedUserId: linkedUserId || null,
        fatherId: isUserFather ? editingMember?.fatherId || null : fatherId || null,
        motherId: isUserMother ? editingMember?.motherId || null : motherId || null,
        spouseId: isUserSpouse ? editingMember?.spouseId || null : spouseId || null,
        childrenIds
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              About
            </label>
            <textarea
              rows={2}
              value={details}
              onChange={e => setDetails(e.target.value)}
              placeholder="e.g. Née Sharma. Born in 1965 in Lucknow, India. Passed away in 2020."
              className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <RelationSelector
            currentMemberId={editingMember?.id}
            members={existingMembers}
            connections={connections}
            value={{ fatherId, motherId, spouseId, childrenIds }}
            onChange={next => {
              setFatherId(next.fatherId);
              setMotherId(next.motherId);
              setSpouseId(next.spouseId);
              setChildrenIds(next.childrenIds);
            }}
          />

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
