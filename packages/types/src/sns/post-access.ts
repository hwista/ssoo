export interface SnsPostAccessRequest {
  id: string;
  postId: string;
  requesterUserId: string;
  requester?: { name: string; department: string | null };
  effectiveStatus?: 'pending' | 'approved' | 'expired' | 'rejected' | 'cancelled' | 'revoked';
  requestedRole: 'read' | 'write';
  statusCode: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'revoked';
  requestMessage: string;
  decisionMessage: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface SnsPostAccessState {
  postId: string;
  canRead: boolean;
  canManage: boolean;
  canEdit: boolean;
  requests: SnsPostAccessRequest[];
}
