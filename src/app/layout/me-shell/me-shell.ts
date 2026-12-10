import { Component } from '@angular/core';
import { NavItem } from '../shell.shared';
import { Shell } from '../shell/shell';

const ME: NavItem[] = [
  { path: '/me', label: 'Accueil', icon: 'home' },
  { path: '/me/meeting', group: 'Mon dossier', label: 'Réunion', icon: 'event' },
  { path: '/me/payslips', group: 'Mon dossier', label: 'Mes bulletins', icon: 'receipt' },
  { path: '/me/payments', group: 'Mon dossier', label: 'Mes paiements', icon: 'account_balance_wallet' },
  { path: '/me/documents', group: 'Mon dossier', label: 'Mes documents', icon: 'folder' },
  { path: '/me/profile', group: 'Mon dossier', label: 'Mon profil', icon: 'person' },
  { path: '/me/notifications', group: 'Mon dossier', label: 'Notifications', icon: 'notifications', badge: 'notifications' },
];

@Component({ selector: 'app-me-shell', imports: [Shell], templateUrl: './me-shell.html' })
export class MeShell { readonly items = ME; }
