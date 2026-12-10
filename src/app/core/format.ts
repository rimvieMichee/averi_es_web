import { Pipe, PipeTransform } from '@angular/core';

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const df = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const dtf = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export const fcfa = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : `${nf.format(Number(v)).replace(/[  ]/g, ' ')} FCFA`);
export const dateFr = (v: unknown) => (v ? df.format(new Date(String(v))) : '—');
export const dateTimeFr = (v: unknown) => (v ? dtf.format(new Date(String(v))) : '—');
export const monthLabel = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

@Pipe({ name: 'fcfa' }) export class FcfaPipe implements PipeTransform { transform(v: unknown) { return fcfa(v); } }
@Pipe({ name: 'dateFr' }) export class DateFrPipe implements PipeTransform { transform(v: unknown) { return dateFr(v); } }

// ========== Libellés français des statuts et énumérations ==========
export const LABELS: Record<string, string> = {
  ACTIVE: 'Actif', SUSPENDED: 'Suspendu', NOTICE: 'Préavis', EXITED: 'Sorti', DRAFT: 'Brouillon', ARCHIVED: 'Archivé',
  PENDING: 'En attente', GRACE: 'Période de grâce', EXPIRED: 'Expiré', CANCELLED: 'Annulé', TRIALING: 'Essai',
  CALCULATING: 'Calcul en cours', NEEDS_REVIEW: 'À vérifier', SUBMITTED: 'Soumise', REJECTED: 'Rejetée', APPROVED: 'Approuvée',
  PAYMENT_IN_PROGRESS: 'Paiement en cours', CLOSED: 'Clôturée', CALCULATED: 'Calculée', PARTIALLY_PAID: 'Partiellement payée', PAID: 'Payée',
  PENDING_VALIDATION: 'À valider', VALIDATED: 'Validée', CONFIRMED: 'Confirmé', REVERSED: 'Annulé (contre-passé)', FAILED: 'Échec', TERMINATED: 'Terminé',
  CASH: 'Espèces', BANK_TRANSFER: 'Virement', MOBILE_MONEY: 'Mobile money', CHEQUE: 'Chèque',
  MONTHLY: 'Mensuel', YEARLY: 'Annuel', SUCCESS: 'Succès', DENIED: 'Refusé', ISSUED: 'Émise', OVERDUE: 'En retard',
  ADMIN: 'Administrateur', HR: 'Ressources humaines', PAYROLL_MANAGER: 'Gestionnaire de paie', DIRECTOR: 'Direction', ACCOUNTANT: 'Comptable', MANAGER: 'Manager', EMPLOYEE: 'Employé',
  CONTRACT: 'Contrat', IDENTITY: 'Pièce d\'identité', CERTIFICATE: 'Attestation', PAYSLIP: 'Bulletin', OTHER: 'Autre',
};
export const label = (v: unknown) => (v ? (LABELS[String(v)] ?? String(v)) : '—');

export function badgeTone(status: string): 'ok' | 'warn' | 'bad' | 'info' | 'muted' {
  if (['ACTIVE', 'APPROVED', 'VALIDATED', 'PAID', 'CONFIRMED', 'CLOSED', 'SUCCESS', 'ISSUED'].includes(status)) return 'ok';
  if (['GRACE', 'PENDING', 'PENDING_VALIDATION', 'NEEDS_REVIEW', 'SUBMITTED', 'PARTIALLY_PAID', 'PAYMENT_IN_PROGRESS', 'CALCULATING', 'NOTICE', 'SUSPENDED'].includes(status)) return 'warn';
  if (['REJECTED', 'FAILED', 'EXPIRED', 'REVERSED', 'DENIED', 'OVERDUE', 'EXITED'].includes(status)) return 'bad';
  if (['CALCULATED', 'DRAFT'].includes(status)) return 'info';
  return 'muted';
}

// ========== Journal d'audit : code technique « ressource.action » rendu lisible ==========
const RESOURCES: Record<string, string> = { meeting: 'Réunion', auth: 'Session', employee: 'Employé', employees: 'Employé', contract: 'Contrat', payroll: 'Paie', payment: 'Paiement', payslip: 'Bulletin', document: 'Document', user: 'Utilisateur', users: 'Utilisateur', company: 'Entreprise', settings: 'Paramètres', subscription: 'Abonnement', invoice: 'Facture', salary: 'Rémunération', department: 'Service', establishment: 'Établissement', position: 'Fonction', correction: 'Correction' };
const VERBS: Record<string, string> = { login: 'connexion', logout: 'déconnexion', create: 'création', update: 'modification', delete: 'suppression', submit: 'soumission', approve: 'approbation', reject: 'rejet', calculate: 'calcul', publish: 'publication', reverse: 'annulation', record: 'enregistrement', upload: 'envoi', download: 'téléchargement', close: 'clôture', suspend: 'suspension', invite: 'invitation', 'password change': 'changement de mot de passe', 'account create': 'accès créé', settings: 'jour choisi', report: 'point envoyé', 'password reset': 'réinitialisation du mot de passe', 'password forgot': 'mot de passe oublié' };
export function actionLabel(code: string): string {
  const [res = '', ...rest] = code.split('.');
  const verb = rest.join(' ');
  return `${RESOURCES[res] ?? res} · ${VERBS[verb] ?? verb.replace(/[_-]/g, ' ')}`;
}
