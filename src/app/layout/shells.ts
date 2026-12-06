import { Component } from '@angular/core';
import { NavItem, Shell } from './shell';

const PLATFORM: NavItem[] = [
  { path: '/platform', label: 'Tableau de bord', icon: 'dashboard' },
  { path: '/platform/companies', label: 'Entreprises', icon: 'business' },
  { path: '/platform/plans', label: 'Forfaits', icon: 'sell' },
  { path: '/platform/subscriptions', label: 'Abonnements', icon: 'autorenew' },
  { path: '/platform/invoices', label: 'Factures', icon: 'receipt_long' },
  { path: '/platform/rules', label: 'Règles de paie', icon: 'rule' },
  { path: '/platform/audit', label: 'Journal d\'audit', icon: 'history' },
];
const COMPANY: NavItem[] = [
  { path: '/app', label: 'Tableau de bord', icon: 'dashboard', perms: ['reports.read'] },
  { path: '/app/employees', label: 'Employés', icon: 'groups', anyPerms: ['employees.read', 'employees.read.limited'] },
  { path: '/app/contracts', label: 'Contrats', icon: 'description', perms: ['contracts.read'] },
  { path: '/app/organization', label: 'Organisation', icon: 'account_tree', anyPerms: ['employees.read', 'organization.manage'] },
  { path: '/app/payroll', label: 'Paie', icon: 'payments', perms: ['payroll.read'] },
  { path: '/app/payments', label: 'Paiements', icon: 'account_balance_wallet', perms: ['payments.read'] },
  { path: '/app/payslips', label: 'Bulletins', icon: 'receipt', perms: ['payslips.read'] },
  { path: '/app/corrections', label: 'Demandes de correction', icon: 'edit_note', perms: ['employees.update'] },
  { path: '/app/users', label: 'Utilisateurs et rôles', icon: 'manage_accounts', perms: ['users.manage'] },
  { path: '/app/settings', label: 'Paramètres', icon: 'settings', perms: ['company.settings.manage'] },
  { path: '/app/audit', label: 'Journal d\'audit', icon: 'history', perms: ['audit.read'] },
];
const ME: NavItem[] = [
  { path: '/me', label: 'Accueil', icon: 'home' },
  { path: '/me/payslips', label: 'Mes bulletins', icon: 'receipt' },
  { path: '/me/payments', label: 'Mes paiements', icon: 'account_balance_wallet' },
  { path: '/me/documents', label: 'Mes documents', icon: 'folder' },
  { path: '/me/profile', label: 'Mon profil', icon: 'person' },
  { path: '/me/notifications', label: 'Notifications', icon: 'notifications' },
];

@Component({ selector: 'app-platform-shell', imports: [Shell], template: `<app-shell [items]="items" base="/platform" space="Plateforme" />` })
export class PlatformShell { readonly items = PLATFORM; }
@Component({ selector: 'app-company-shell', imports: [Shell], template: `<app-shell [items]="items" base="/app" space="Entreprise" />` })
export class CompanyShell { readonly items = COMPANY; }
@Component({ selector: 'app-me-shell', imports: [Shell], template: `<app-shell [items]="items" base="/me" space="Employé" />` })
export class MeShell { readonly items = ME; }
