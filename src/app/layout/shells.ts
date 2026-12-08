import { Component } from '@angular/core';
import { NavItem, Shell } from './shell';

const PLATFORM: NavItem[] = [
  { path: '/platform', label: 'Tableau de bord', icon: 'dashboard' },
  { path: '/platform/companies', group: 'Clients', label: 'Entreprises', icon: 'business' },
  { path: '/platform/plans', group: 'Clients', label: 'Forfaits', icon: 'sell' },
  { path: '/platform/subscriptions', group: 'Clients', label: 'Abonnements', icon: 'autorenew' },
  { path: '/platform/invoices', group: 'Clients', label: 'Factures', icon: 'receipt_long' },
  { path: '/platform/rules', group: 'Configuration', label: 'Règles de paie', icon: 'rule' },
  { path: '/platform/audit', group: 'Configuration', label: 'Journal d\'audit', icon: 'history' },
];
const COMPANY: NavItem[] = [
  { path: '/app', label: 'Tableau de bord', icon: 'dashboard', perms: ['reports.read'] },
  { path: '/app/employees', group: 'Personnel', label: 'Employés', icon: 'groups', anyPerms: ['employees.read', 'employees.read.limited'] },
  { path: '/app/contracts', group: 'Personnel', label: 'Contrats', icon: 'description', perms: ['contracts.read'] },
  { path: '/app/organization', group: 'Personnel', label: 'Organisation', icon: 'account_tree', anyPerms: ['employees.read', 'organization.manage'] },
  { path: '/app/corrections', group: 'Personnel', label: 'Corrections', icon: 'edit_note', perms: ['employees.update'] },
  { path: '/app/meetings', group: 'Personnel', label: 'Réunions', icon: 'event', perms: ['meetings.read'] },
  { path: '/app/payroll', group: 'Paie', label: 'Paie', icon: 'payments', perms: ['payroll.read'] },
  { path: '/app/payments', group: 'Paie', label: 'Paiements', icon: 'account_balance_wallet', perms: ['payments.read'] },
  { path: '/app/payslips', group: 'Paie', label: 'Bulletins', icon: 'receipt', perms: ['payslips.read'] },
  { path: '/app/users', group: 'Administration', label: 'Utilisateurs et rôles', icon: 'manage_accounts', perms: ['users.manage'] },
  { path: '/app/settings', group: 'Administration', label: 'Paramètres', icon: 'settings', perms: ['company.settings.manage'] },
  { path: '/app/audit', group: 'Administration', label: 'Journal d\'audit', icon: 'history', perms: ['audit.read'] },
];
const ME: NavItem[] = [
  { path: '/me', label: 'Accueil', icon: 'home' },
  { path: '/me/meeting', group: 'Mon dossier', label: 'Réunion', icon: 'event' },
  { path: '/me/payslips', group: 'Mon dossier', label: 'Mes bulletins', icon: 'receipt' },
  { path: '/me/payments', group: 'Mon dossier', label: 'Mes paiements', icon: 'account_balance_wallet' },
  { path: '/me/documents', group: 'Mon dossier', label: 'Mes documents', icon: 'folder' },
  { path: '/me/profile', group: 'Mon dossier', label: 'Mon profil', icon: 'person' },
  { path: '/me/notifications', group: 'Mon dossier', label: 'Notifications', icon: 'notifications' },
];

@Component({ selector: 'app-platform-shell', imports: [Shell], template: `<app-shell [items]="items" base="/platform" space="Plateforme" />` })
export class PlatformShell { readonly items = PLATFORM; }
@Component({ selector: 'app-company-shell', imports: [Shell], template: `<app-shell [items]="items" base="/app" space="Entreprise" />` })
export class CompanyShell { readonly items = COMPANY; }
@Component({ selector: 'app-me-shell', imports: [Shell], template: `<app-shell [items]="items" base="/me" space="Employé" />` })
export class MeShell { readonly items = ME; }
