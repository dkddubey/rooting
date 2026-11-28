export interface User {
  id: string;
  email: string;
  name: string;
  bio?: string;
  originPlaces?: string[];
  fatherId?: string | null;
  motherId?: string | null;
  spouseId?: string | null;
}

export interface Member {
  id: string;
  ownerUserId: string;
  linkedUserId?: string | null;
  linkedUser?: { id: string; name: string; email: string } | null;
  firstName: string;
  lastName: string;
  maidenName?: string | null;
  gender: string;
  birthYear?: number | null;
  deathYear?: number | null;
  birthPlace?: string | null;
  deathPlace?: string | null;
  bio?: string | null;
  visibility?: 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE';
  fatherId?: string | null;
  motherId?: string | null;
  spouseId?: string | null;
  father?: { id: string; firstName: string; lastName: string } | null;
  mother?: { id: string; firstName: string; lastName: string } | null;
  spouse?: { id: string; firstName: string; lastName: string } | null;
}

export interface UserConnectionItem {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'BLOCKED';
  connectionType: 'FAMILY' | 'FRIEND';
  kinshipTitle?: string | null;
  commonMemberId?: string | null;
  isRequester: boolean;
  otherUser: { id: string; name: string; email: string; bio?: string };
  createdAt: string;
}

export interface RelationshipRequestItem {
  id: string;
  requesterId: string;
  receiverId: string;
  role: 'SPOUSE' | 'FATHER' | 'MOTHER';
  targetMemberId?: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  isRequester: boolean;
  requester: { id: string; name: string; email: string };
  receiver: { id: string; name: string; email: string };
  createdAt: string;
}
