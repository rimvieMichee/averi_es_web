// ========== Types partagés des listes de paiement ==========
export interface PayoutCandidate { employeeId: string; employeeNumber: string; name: string; baseSalary: string | null; alreadyListed: boolean }
export interface PayoutLineView { id: string; employeeId: string; employeeNumber: string; name: string; baseSalary: string; amount: string; paidAt: string | null; paidBy: string | null }
export interface PayoutView {
  id: string; month: string; status: 'PENDING_VALIDATION' | 'VALIDATED' | 'REJECTED'; note: string | null;
  submittedBy: string; submittedAt: string; decidedBy: string | null; decidedAt: string | null; decisionNote: string | null;
  lines: PayoutLineView[];
  approvals: { capacity: string; label: string; by: string | null; at: string | null }[];
  canValidate: boolean; canReject: boolean;
}
// ========== « 2026-12 » → « décembre 2026 » ==========
export const monthName = (m: string) => { const [y, n] = m.split('-').map(Number); return new Date(Date.UTC(y!, n! - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }); };
