import { Component } from '@angular/core';
import { NavItem } from '../shell.shared';
import { Shell } from '../shell/shell';

const PLATFORM: NavItem[] = [
  { path: '/platform', label: 'Tableau de bord', icon: 'dashboard' },
  { path: '/platform/companies', group: 'Clients', label: 'Entreprises', icon: 'business' },
  { path: '/platform/plans', group: 'Clients', label: 'Forfaits', icon: 'sell' },
  { path: '/platform/subscriptions', group: 'Clients', label: 'Abonnements', icon: 'autorenew' },
  { path: '/platform/invoices', group: 'Clients', label: 'Factures', icon: 'receipt_long' },
  { path: '/platform/rules', group: 'Configuration', label: 'Règles de paie', icon: 'rule' },
  { path: '/platform/audit', group: 'Configuration', label: 'Journal d\'audit', icon: 'history' },
];

@Component({ selector: 'app-platform-shell', imports: [Shell], templateUrl: './platform-shell.html' })
export class PlatformShell { readonly items = PLATFORM; }
