import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { fcfa } from '../../../core/format';
import { longDay } from '../../../core/week';
import { State } from '../../../shared/state/state';
import { Page, initials, resource } from '../me.resource';
import { Profile, Payslip, period, downloader } from '../me.shared';

interface Home { firstName: string; unreadNotifications: number; pendingCorrections: number }

interface Meetings { items: { meeting: { date: string; time: string | null; isToday: boolean }; participation: { submittedAt: string | null; draftSavedAt: string | null } | null }[] }

// ========== EM-01 : accueil — identité, prochaine réunion, dernier bulletin et raccourcis ==========
@Component({
  selector: 'app-me-home',
  imports: [State, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './me-home.html',
  styleUrl: './me-home.scss',
})
export class MeHome {
  readonly home = resource<Home>('/me/home');
  readonly profile = resource<Profile>('/me');
  readonly meetings = resource<Meetings>('/me/meeting');
  readonly payslips = resource<Page<Payslip>>('/me/payslips');
  readonly download = downloader('/me/payslips');
  readonly fcfa = fcfa; readonly longDay = longDay; readonly period = period; readonly initials = initials;
  readonly today = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full' }).format(new Date()).replace(/^./, (c) => c.toUpperCase());
  readonly meeting = computed(() => this.meetings.data()?.items[0] ?? null);
  readonly report = computed(() => {
    const p = this.meeting()?.participation;
    if (p?.draftSavedAt) return 'brouillon en cours';
    return p?.submittedAt ? 'point envoyé' : 'point à préparer';
  });
  readonly shortcuts = [
    { path: '/me/payslips', title: 'Mes bulletins', text: 'Télécharger mes fiches de paie', icon: 'receipt', tone: 'green' },
    { path: '/me/payments', title: 'Mes paiements', text: 'Suivre mes versements', icon: 'account_balance_wallet', tone: 'amber' },
    { path: '/me/documents', title: 'Mes documents', text: 'Documents partagés par les RH', icon: 'folder', tone: 'pink' },
    { path: '/me/profile', title: 'Mon profil', text: 'Mes informations', icon: 'person', tone: '' },
    { path: '/me/notifications', title: 'Notifications', text: 'Les nouvelles me concernant', icon: 'notifications', tone: '' },
  ];
}
