export interface User {
  id: string;
  email: string;
  name: string;
  bio?: string;
  avatarUrl?: string;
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
  photoUrl?: string | null;
  visibility?: 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE';
  fatherId?: string | null;
  motherId?: string | null;
  spouseId?: string | null;
  father?: { id: string; firstName: string; lastName: string } | null;
  mother?: { id: string; firstName: string; lastName: string } | null;
  spouse?: { id: string; firstName: string; lastName: string } | null;
  generation?: number;
}

export interface MatchMetrics {
  nameSimilarity: number;
  phoneticMatch: boolean;
  soundexMatch: boolean;
  metaphoneMatch: boolean;
  soundex1: string;
  soundex2: string;
  metaphone1: string;
  metaphone2: string;
  birthPlaceMatch: number;
  yearDelta: number | null;
  yearScore: number;
  overallScore: number;
}

export interface MemberMatchItem {
  id: string;
  score: number;
  status: 'PENDING' | 'ACCEPTED' | 'DISMISSED';
  myMember: Member;
  matchedMember: Member;
  otherUser: { id: string; name: string; email: string; bio?: string };
  metrics: MatchMetrics;
  createdAt: string;
}

export interface UserConnectionItem {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'BLOCKED';
  connectionType: 'FAMILY' | 'FRIEND';
  kinshipTitle?: string | null;
  commonMemberId?: string | null;
  isRequester: boolean;
  canEditOther?: boolean;
  otherCanEditMe?: boolean;
  otherUser: { id: string; name: string; email: string; bio?: string };
  createdAt: string;
}

export interface KinshipPathItem {
  id: string;
  name: string;
  relation: string;
}

export interface KinshipDetails {
  commonMemberId: string | null;
  commonMemberName: string | null;
  commonMemberBirthYear: number | null;
  depthUser1: number;
  depthUser2: number;
  totalDistance: number;
  kinshipRelationship: string;
  pathUser1: KinshipPathItem[];
  pathUser2: KinshipPathItem[];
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
