import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from './context/AuthContext.js';
import { useSocket } from './context/SocketContext.js';
import { api } from './services/api.js';
import { Member, MemberMatchItem, UserConnectionItem, KinshipDetails, RelationshipRequestItem } from './types/index.js';
import { Navbar } from './components/Navbar.js';
import { HomePage } from './components/HomePage.js';
import { ProfilePage } from './components/ProfilePage.js';
import { LoginPage } from './components/LoginPage.js';
import { FamilyTreeCanvas } from './components/FamilyTreeCanvas.js';
import { ConnectionsView } from './components/ConnectionsView.js';
import { AddMemberModal } from './components/AddMemberModal.js';
import { MatchDetailsModal } from './components/MatchDetailsModal.js';
import { KinshipViewerModal } from './components/KinshipViewerModal.js';

type Tab = 'home' | 'tree' | 'connections' | 'profile';

export default function App() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const { notifications } = useSocket();

  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [members, setMembers] = useState<Member[]>([]);
  const [matches, setMatches] = useState<MemberMatchItem[]>([]);
  const [connections, setConnections] = useState<UserConnectionItem[]>([]);
  const [relationshipRequests, setRelationshipRequests] = useState<RelationshipRequestItem[]>([]);
  const [allUsers, setAllUsers] = useState<
    Array<{
      id: string;
      name: string;
      email: string;
      bio: string;
      originPlaces?: string[];
      birthPlace?: string | null;
      fatherName?: string | null;
      motherName?: string | null;
    }>
  >([]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editingTreeMembers, setEditingTreeMembers] = useState<Member[] | null>(null);
  const [initialParent, setInitialParent] = useState<Member | null>(null);
  const [selectedMatch] = useState<MemberMatchItem | null>(null);
  const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
  const [kinshipData, setKinshipData] = useState<KinshipDetails | null>(null);
  const [kinshipOtherUserName, setKinshipOtherUserName] = useState('');
  const [isKinshipModalOpen, setIsKinshipModalOpen] = useState(false);
  const [highlightedMemberId, setHighlightedMemberId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [mems, mchs, conns, relReqs, usrs] = await Promise.all([
        api.getMyMembers().catch(() => []),
        api.getMatches().catch(() => []),
        api.getConnections().catch(() => []),
        api.getRelationshipRequests().catch(() => []),
        api.getDemoUsers().catch(() => [])
      ]);
      setMembers(mems);
      setMatches(mchs);
      setConnections(conns);
      setRelationshipRequests(relReqs);
      setAllUsers(usrs);
    } catch (err) {
      console.error('Failed to load data:', err);
    }
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { if (notifications.length > 0) loadData(); }, [notifications.length, loadData]);

  const handleSaveMember = async (data: Partial<Member>) => {
    if (editingMember) {
      await api.updateMember(editingMember.id, data);
    } else {
      await api.createMember(data);
    }
    await loadData();
    setEditingMember(null);
    setEditingTreeMembers(null);
    setInitialParent(null);
  };

  const handleDeleteMember = async (id: string) => {
    if (!confirm('Remove this family member?')) return;
    await api.deleteMember(id);
    await loadData();
  };

  const handleEditMember = (member: Member, treeMembers?: Member[]) => {
    setEditingMember(member);
    setEditingTreeMembers(treeMembers || null);
    setInitialParent(null);
    setIsAddModalOpen(true);
  };

  const handleAddRelative = (parent: Member) => {
    setEditingMember(null);
    setInitialParent(parent);
    setIsAddModalOpen(true);
  };

  const handleRespondConnection = async (id: string, status: 'ACCEPTED' | 'REJECTED') => {
    await api.respondConnection(id, status);
    await loadData();
  };

  const handleInspectKinship = async (otherUserId: string, otherUserName: string) => {
    try {
      const details = await api.getKinship(otherUserId);
      setKinshipData(details);
      setKinshipOtherUserName(otherUserName);
      setIsKinshipModalOpen(true);
      if (details.commonMemberId) setHighlightedMemberId(details.commonMemberId);
    } catch {
      alert('Could not compute kinship path.');
    }
  };

  const handleSendConnectionRequest = async (receiverId: string, connectionType: 'FAMILY' | 'FRIEND') => {
    await api.sendConnectionRequest(receiverId, connectionType);
    await loadData();
  };

  const handleRespondRelationship = async (id: string, status: 'ACCEPTED' | 'REJECTED') => {
    await api.respondRelationshipRequest(id, status);
    await refreshUser();
    await loadData();
  };

  const handleSendRelationshipRequest = async (
    receiverId: string,
    role: 'SPOUSE' | 'FATHER' | 'MOTHER',
    targetMemberId?: string
  ) => {
    await api.sendRelationshipRequest(receiverId, role, targetMemberId);
    await loadData();
  };

  const handleDeleteConnection = async (id: string) => {
    if (!confirm('Remove this connection?')) return;
    await api.deleteConnection(id);
    await loadData();
  };

  const handleToggleEditPermission = async (id: string, allowEdit: boolean) => {
    await api.updateConnectionEditPermission(id, allowEdit);
    await loadData();
  };

  const openAddModal = () => {
    setEditingMember(null);
    setInitialParent(null);
    setIsAddModalOpen(true);
  };

  const pendingCount =
    connections.filter(c => c.status === 'PENDING' && !c.isRequester).length +
    relationshipRequests.filter(r => r.status === 'PENDING' && !r.isRequester).length;
  const pendingMatchesCount = matches.filter(m => m.status === 'PENDING').length;

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (user.profileCompleted === false) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar activeTab="profile" setActiveTab={setActiveTab} pendingCount={0} />
        <ProfilePage
          isOnboarding
          members={members}
          connections={connections}
          relationshipRequests={relationshipRequests}
          onDataUpdated={loadData}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        pendingCount={pendingCount + pendingMatchesCount}
      />

      <div className="pb-20 md:pb-10">
        {activeTab === 'home' && (
          <HomePage
            members={members}
            connections={connections}
            onOpenAddMember={openAddModal}
            onEditMember={handleEditMember}
            onDeleteMember={handleDeleteMember}
            onDeleteConnection={handleDeleteConnection}
            onDataUpdated={loadData}
          />
        )}

        {activeTab === 'tree' && (
          <div className="max-w-6xl mx-auto px-4 py-6">
            <FamilyTreeCanvas
              members={members}
              onEdit={handleEditMember}
              onDelete={handleDeleteMember}
              onAddRelative={handleAddRelative}
              onOpenAddModal={openAddModal}
              highlightedMemberId={highlightedMemberId}
            />
          </div>
        )}

        {activeTab === 'connections' && (
          <div className="max-w-4xl mx-auto px-4 py-6">
            <ConnectionsView
              connections={connections}
              onRespond={handleRespondConnection}
              onInspectKinship={handleInspectKinship}
              onSendRequest={handleSendConnectionRequest}
              onDeleteConnection={handleDeleteConnection}
              onToggleEditPermission={handleToggleEditPermission}
              allUsers={allUsers}
              currentUserId={user?.id}
              relationshipRequests={relationshipRequests}
              onRespondRelationship={handleRespondRelationship}
            />
          </div>
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            members={members}
            connections={connections}
            relationshipRequests={relationshipRequests}
            onDataUpdated={loadData}
          />
        )}
      </div>

      <AddMemberModal
        isOpen={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); setEditingMember(null); setEditingTreeMembers(null); setInitialParent(null); }}
        onSave={handleSaveMember}
        existingMembers={editingTreeMembers || members}
        editingMember={editingMember}
        initialParent={initialParent}
        connections={connections}
        onSendRelationshipRequest={handleSendRelationshipRequest}
      />

      <MatchDetailsModal
        match={selectedMatch}
        isOpen={isMatchModalOpen}
        onClose={() => setIsMatchModalOpen(false)}
        onAccept={async (id) => { await api.acceptMatch(id); await loadData(); }}
        onDismiss={async (id) => { await api.dismissMatch(id); await loadData(); }}
      />

      <KinshipViewerModal
        isOpen={isKinshipModalOpen}
        onClose={() => setIsKinshipModalOpen(false)}
        kinship={kinshipData}
        otherUserName={kinshipOtherUserName}
      />
    </div>
  );
}
