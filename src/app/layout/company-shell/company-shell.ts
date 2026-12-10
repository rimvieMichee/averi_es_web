import { Component } from '@angular/core';
import { NavItem } from '../shell.shared';
import { Shell } from '../shell/shell';

const COMPANY: NavItem[] = [
  { path: '/app', label: 'Tableau de bord', icon: 'dashboard', perms: ['reports.read'] },
  { path: '/app/employees', group: 'Personnel', label: 'Employés', icon: 'groups', anyPerms: ['employees.read', 'employees.read.limited'] },
  { path: '/app/contracts', group: 'Personnel', label: 'Contrats', icon: 'description', perms: ['contracts.read'] },
  { path: '/app/organization', group: 'Personnel', label: 'Organisation', icon: 'account_tree', anyPerms: ['employees.read', 'organization.manage'] },
  { path: '/app/corrections', group: 'Personnel', label: 'Corrections', icon: 'edit_note', perms: ['employees.update'] },
  { path: '/app/meetings', group: 'Personnel', label: 'Réunions', icon: 'event', perms: ['meetings.read'] },
  { path: '/app/payroll', group: 'Paie', label: 'Paie', icon: 'payments', perms: ['payroll.read'] },
  { path: '/app/payouts', group: 'Paie', label: 'Liste de paiement', icon: 'fact_check', perms: ['payouts.read'], badge: 'payouts' },
  { path: '/app/payments', group: 'Paie', label: 'Paiements', icon: 'account_balance_wallet', perms: ['payments.read'] },
  { path: '/app/payslips', group: 'Paie', label: 'Bulletins', icon: 'receipt', perms: ['payslips.read'] },
  { path: '/app/notifications', group: 'Administration', label: 'Notifications', icon: 'notifications', badge: 'notifications' },
  { path: '/app/users', group: 'Administration', label: 'Utilisateurs et rôles', icon: 'manage_accounts', perms: ['users.manage'] },
  { path: '/app/settings', group: 'Administration', label: 'Paramètres', icon: 'settings', perms: ['company.settings.manage'] },
  { path: '/app/audit', group: 'Administration', label: 'Journal d\'audit', icon: 'history', perms: ['audit.read'] },
];

@Component({ selector: 'app-company-shell', imports: [Shell], templateUrl: './company-shell.html' })
export class CompanyShell { readonly items = COMPANY; }
