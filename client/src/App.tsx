import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from './context/AuthContext.js';
import { useSocket } from './context/SocketContext.js';
import { api } from './services/api.js';
import { Ancestor, AncestorMatchItem, UserConnectionItem, KinshipDetails, RelationshipRequestItem } from './types/index.js';
import { Navbar } from './components/Navbar.js';
import { HomePage } from './components/HomePage.js';
import { ProfilePage } from './components/ProfilePage.js';
import { LoginPage } from './components/LoginPage.js';
import { FamilyTreeCanvas } from './components/FamilyTreeCanvas.js';
import { ConnectionsView } from './components/ConnectionsView.js';
import { AddAncestorModal } from './components/AddAncestorModal.js';
import { MatchDetailsModal } from './components/MatchDetailsModal.js';
import { KinshipViewerModal } from './components/KinshipViewerModal.js';

type Tab = 'home' | 'tree' | 'connections' | 'profile';

export default function App() {
  const { user, loading: authLoading } = useAuth();
  const { notifications } = useSocket();

  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [ancestors, setAncestors] = useState<Ancestor[]>([]);
  const [matches, setMatches] = useState<AncestorMatchItem[]>([]);
  const [connections, setConnections] = useState<UserConnectionItem[]>([]);
  const [relationshipRequests, setRelationshipRequests] = useState<RelationshipRequestItem[]>([]);
  const [allUsers, setAllUsers] = useState<Array<{ id: string; name: string; email: string; bio: string }>>([]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingAncestor, setEditingAncestor] = useState<Ancestor | null>(null);
  const [initialParent, setInitialParent] = useState<Ancestor | null>(null);
  const [selectedMatch] = useState<AncestorMatchItem | null>(null);
  const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
  const [kinshipData, setKinshipData] = useState<KinshipDetails | null>(null);
  const [kinshipOtherUserName, setKinshipOtherUserName] = useState('');
  const [isKinshipModalOpen, setIsKinshipModalOpen] = useState(false);
  const [highlightedAncestorId, setHighlightedAncestorId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [ancs, mchs, conns, relReqs, usrs] = await Promise.all([
        api.getMyAncestors().catch(() => []),
        api.getMatches().catch(() => []),
        api.getConnections().catch(() => []),
        api.getRelationshipRequests().catch(() => []),
        api.getDemoUsers().catch(() => [])
      ]);
      setAncestors(ancs);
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

  const handleSaveAncestor = async (data: Partial<Ancestor>) => {
    if (editingAncestor) {
      await api.updateAncestor(editingAncestor.id, data);
    } else {
      await api.createAncestor(data);
    }
    await loadData();
    setEditingAncestor(null);
    setInitialParent(null);
  };

  const handleDeleteAncestor = async (id: string) => {
    if (!confirm('Remove this family member?')) return;
    await api.deleteAncestor(id);
    await loadData();
  };

  const handleEditAncestor = (ancestor: Ancestor) => {
    setEditingAncestor(ancestor);
    setInitialParent(null);
    setIsAddModalOpen(true);
  };

  const handleAddRelative = (parent: Ancestor) => {
    setEditingAncestor(null);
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
      if (details.commonAncestorId) setHighlightedAncestorId(details.commonAncestorId);
    } catch {
      alert('Could not compute kinship path.');
    }
  };

  const handleSendConnectionRequest = async (receiverId: string, relationType: 'RELATIVE' | 'FRIEND') => {
    await api.sendConnectionRequest(receiverId, relationType);
    await loadData();
  };

  const handleRespondRelationship = async (id: string, status: 'ACCEPTED' | 'REJECTED') => {
    await api.respondRelationshipRequest(id, status);
    await loadData();
  };

  const handleSendRelationshipRequest = async (
    receiverId: string,
    role: 'SPOUSE' | 'FATHER' | 'MOTHER',
    targetNodeId?: string
  ) => {
    await api.sendRelationshipRequest(receiverId, role, targetNodeId);
    await loadData();
  };

  const handleDeleteConnection = async (id: string) => {
    if (!confirm('Remove this connection?')) return;
    await api.deleteConnection(id);
    await loadData();
  };

  const openAddModal = () => {
    setEditingAncestor(null);
    setInitialParent(null);
    setIsAddModalOpen(true);
  };

  const pendingCount =
    connections.filter(c => c.status === 'PENDING' && !c.isRequester).length +
    relationshipRequests.filter(r => r.status === 'PENDING' && !r.isRequester).length;
  const pendingMatchesCount = matches.filter(m => m.status === 'PENDING').length;

  // Show full-screen loading spinner while checking auth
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

  // Not logged in -> show Login page
  if (!user) {
    return <LoginPage />;
  }

  // Logged in -> show main app
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        pendingCount={pendingCount + pendingMatchesCount}
      />

      <div className="pb-10">
        {activeTab === 'home' && (
          <HomePage
            ancestors={ancestors}
            connections={connections}
            onOpenAddAncestor={openAddModal}
            onEditAncestor={handleEditAncestor}
            onDeleteAncestor={handleDeleteAncestor}
            onDeleteConnection={handleDeleteConnection}
          />
        )}

        {activeTab === 'tree' && (
          <div className="max-w-6xl mx-auto px-4 py-6">
            <FamilyTreeCanvas
              ancestors={ancestors}
              onEdit={handleEditAncestor}
              onDelete={handleDeleteAncestor}
              onAddRelative={handleAddRelative}
              onOpenAddModal={openAddModal}
              highlightedAncestorId={highlightedAncestorId}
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
              allUsers={allUsers}
              currentUserId={user?.id}
              relationshipRequests={relationshipRequests}
              onRespondRelationship={handleRespondRelationship}
            />
          </div>
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            ancestors={ancestors}
            connections={connections}
            relationshipRequests={relationshipRequests}
            onDataUpdated={loadData}
          />
        )}
      </div>

      <AddAncestorModal
        isOpen={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); setEditingAncestor(null); setInitialParent(null); }}
        onSave={handleSaveAncestor}
        existingAncestors={ancestors}
        editingAncestor={editingAncestor}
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
