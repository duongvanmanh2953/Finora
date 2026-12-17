import type { BillSplit, SharedFund, FinanceActivityEvent } from '../types';

export type FamilyWorkspaceRole = 'owner' | 'editor' | 'viewer';
export interface FamilyWorkspaceMember { userId: string; name: string; role: FamilyWorkspaceRole }
export interface FamilyWorkspace {
  id: string;
  name: string;
  ownerUserId: string;
  members: FamilyWorkspaceMember[];
  sharedFunds: SharedFund[];
  billSplits: BillSplit[];
  version: number;
  updatedAt: string;
  activityLog?: FinanceActivityEvent[];
  pendingInvite?: { id: string; name: string; role: 'editor' | 'viewer' };
}
