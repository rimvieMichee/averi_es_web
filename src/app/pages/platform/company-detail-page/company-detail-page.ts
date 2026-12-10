import { Component, inject, signal } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../../core/api';
import { dateFr, fcfa, label } from '../../../core/format';
import { Dialogs } from '../../../shared/dialog.service';
import { temporaryPassword } from '../../../core/password';
import { Notify } from '../../../shared/notify';
import { Badge } from '../../../shared/badge/badge';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';

// ========== SA-03 : fiche entreprise (statut, abonnement, administrateurs) ==========
interface CompanyDetail {
  id: string; name: string; legalName: string; ifu: string | null; status: string; contactEmail: string | null;
  subscriptions: { id: string; status: string; startsAt: string; endsAt: string; priceSnapshot: string; plan: { name: string } }[];
  invoices: { id: string; number: string; amount: string; status: string; dueAt: string | null }[];
  admins: { status: string; user: { email: string; firstName: string; lastName: string; lastLoginAt: string | null } }[];
  pendingInvites: { id: string; email: string; expiresAt: string }[];
  _count: { employees: number; memberships: number };
}

@Component({
  selector: 'app-company-detail',
  imports: [PageHeader, State, Badge, MatButtonModule, MatCardModule, RouterLink],
  templateUrl: './company-detail-page.html',
  styleUrl: './company-detail-page.scss',
})
export class CompanyDetailPage {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly fcfa = fcfa; readonly dateFr = dateFr;
  readonly c = signal<CompanyDetail | null>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  constructor() { this.load(); }
  load() { this.api.get<CompanyDetail>(`/platform/companies/${this.id}`).subscribe({ next: (r) => { this.c.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
  async status(s: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED') {
    const needReason = s !== 'ACTIVE';
    const ok = await this.dialogs.form({
      title: `${label(s)} l'entreprise`, submitLabel: 'Confirmer',
      intro: s === 'ARCHIVED' ? 'L\'archivage est définitif : l\'accès sera refusé (les données sont conservées).' : s === 'SUSPENDED' ? 'L\'entreprise passera en lecture seule.' : undefined,
      fields: needReason ? [{ name: 'reason', label: 'Motif (obligatoire)', type: 'textarea', required: true }] : [],
      submit: (v) => this.api.patch(`/platform/companies/${this.id}/status`, { status: s, reason: v['reason'] }),
    });
    if (ok) { this.notify.ok('Statut mis à jour'); this.load(); }
  }
  async invite() {
    const ok = await this.dialogs.form({ title: 'Nouvel administrateur', submitLabel: 'Créer l\'accès', intro: 'Notez l\'e-mail et le mot de passe provisoire avant de valider.', fields: [{ name: 'firstName', label: 'Prénom', required: true }, { name: 'lastName', label: 'Nom', required: true }, { name: 'email', label: 'E-mail', type: 'email', required: true }, { name: 'temporaryPassword', label: 'Mot de passe provisoire', required: true, value: temporaryPassword() }], submit: (v) => this.api.post(`/platform/companies/${this.id}/admin`, v) });
    if (ok) { this.notify.ok('Accès administrateur créé'); this.load(); }
  }
  async changePlan() {
    const plans = await firstValueFrom(this.api.get<{ id: string; name: string; isActive: boolean }[]>('/platform/plans'));
    const ok = await this.dialogs.form({
      title: 'Changer de forfait', intro: 'Sans date d\'effet, le changement s\'applique à l\'échéance de l\'abonnement courant.',
      fields: [{ name: 'planId', label: 'Forfait', type: 'select', required: true, options: plans.filter((p) => p.isActive).map((p) => ({ value: p.id, label: p.name })) }, { name: 'startsAt', label: 'Date d\'effet', type: 'date' }],
      submit: (v) => this.api.post(`/platform/companies/${this.id}/subscriptions`, v),
    });
    if (ok) { this.notify.ok('Forfait planifié'); this.load(); }
  }
}
