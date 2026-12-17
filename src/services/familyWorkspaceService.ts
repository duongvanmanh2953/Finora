import { authenticatedApi } from './authenticatedApi';
import type { BillSplit, SharedFund } from '../types';
import type { FamilyWorkspace } from '../types/familyWorkspace';

export const listFamilyWorkspaces = () => authenticatedApi<FamilyWorkspace[]>('/api/family/workspaces');
export const suggestFamilyUsers = (email: string) => authenticatedApi<Array<{id: string; name: string; email: string}>>(`/api/family/users/suggestions?email=${encodeURIComponent(email)}`);
export const createFamilyWorkspace = (name: string) => authenticatedApi<FamilyWorkspace>('/api/family/workspaces', { method: 'POST', body: JSON.stringify({ name }) });
export const joinFamilyWorkspace = (code: string) => authenticatedApi<FamilyWorkspace>('/api/family/workspaces/join', { method: 'POST', body: JSON.stringify({ code }) });
export const inviteToFamilyWorkspace = (id: string, role: 'editor'|'viewer' = 'editor') => authenticatedApi<{code: string; expiresInDays: number; role: 'editor'|'viewer'}>(`/api/family/workspaces/${encodeURIComponent(id)}/invites`, { method: 'POST', body: JSON.stringify({ role }) });
export const inviteEmailToFamilyWorkspace = (id: string, email: string, role: 'editor'|'viewer' = 'editor') => authenticatedApi<{expiresInDays: number; role: 'editor'|'viewer'}>(`/api/family/workspaces/${encodeURIComponent(id)}/invites`, { method: 'POST', body: JSON.stringify({ email, role }) });
export const listPendingFamilyInvites = () => authenticatedApi<Array<{id: string; workspaceName: string; role: 'editor'|'viewer'; expiresAt: number}>>('/api/family/invites/pending');
export const acceptPendingFamilyInvite = (inviteId: string) => authenticatedApi<FamilyWorkspace>('/api/family/invites/accept', { method: 'POST', body: JSON.stringify({ inviteId }) });
export const acceptBillShare = (workspaceId: string, billId: string, shareId: string, transactionId: string) => authenticatedApi<FamilyWorkspace>(`/api/family/workspaces/${encodeURIComponent(workspaceId)}/bills/${encodeURIComponent(billId)}/shares/${encodeURIComponent(shareId)}/accept`, { method: 'POST', body: JSON.stringify({ transactionId }) });
export const acknowledgeBillShare = (workspaceId: string, billId: string, shareId: string) => authenticatedApi<FamilyWorkspace>(`/api/family/workspaces/${encodeURIComponent(workspaceId)}/bills/${encodeURIComponent(billId)}/shares/${encodeURIComponent(shareId)}/acknowledge`, { method: 'POST', body: JSON.stringify({}) });
export const acceptFundContribution = (workspaceId: string, fundId: string, contributionId: string, accountId: string, transactionId: string) => authenticatedApi<FamilyWorkspace>(`/api/family/workspaces/${encodeURIComponent(workspaceId)}/funds/${encodeURIComponent(fundId)}/contributions/${encodeURIComponent(contributionId)}/accept`, { method: 'POST', body: JSON.stringify({ accountId, transactionId }) });
export const updateFamilyWorkspace = (workspace: FamilyWorkspace, sharedFunds: SharedFund[], billSplits: BillSplit[]) => authenticatedApi<FamilyWorkspace>(`/api/family/workspaces/${encodeURIComponent(workspace.id)}`, { method: 'PUT', body: JSON.stringify({ expectedVersion: workspace.version, sharedFunds, billSplits }) });
