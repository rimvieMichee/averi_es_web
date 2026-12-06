import { Component, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { AuthStore } from '../../core/auth';
import { dateFr } from '../../core/format';
import { Col, DataTable } from '../../shared/data-table';
import { Dialogs } from '../../shared/dialog.service';
import { Notify } from '../../shared/notify';
import { Kpi, PageHeader, State } from '../../shared/ui';
import { Notifications } from '../company/admin';

// ========== EM-01 : accueil de l'espace employé ==========
@Component({
  selector: 'app-me-home',
  imports: [PageHeader, State, Kpi, MatCardModule, MatButtonModule, RouterLink],
  template: `
    <app-state [loading]="loading()" [error]="error()">
      @if (d(); as d) {
        <app-page-header [title]="'Bonjour ' + d.firstName" subtitle="Votre espace employé" />
        <div class="kpis">
          <app-kpi [value]="d.unreadNotifications" label="Notifications non lues" icon="notifications" />
          <app-kpi [value]="d.pendingCorrections" label="Corrections en attente" icon="edit_note" />
        </div>
        <mat-card class="card">
          <h3>Dernier bulletin</h3>
          @if (d.latestPayslip) { <p>{{ d.latestPayslip.number }} — publié le {{ dateFr(d.latestPayslip.publishedAt) }}</p><a mat-flat-button routerLink="/me/payslips">Voir mes bulletins</a> }
          @else { <p>Aucun bulletin publié pour le moment.</p> }
        </mat-card>
      }
    </app-state>`,
  styles: `.kpis { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; } .card { padding: 16px; max-width: 520px; }`,
})
export class MeHome {
  private readonly api = inject(Api);
  readonly dateFr = dateFr;
  readonly d = signal<any>(null); readonly loading = signal(true); readonly error = signal<string | null>(null);
  constructor() { this.api.get<unknown>('/me/home').subscribe({ next: (r) => { this.d.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
}

// ========== EM-02 : mes bulletins ==========
@Component({
  selector: 'app-me-payslips',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Mes bulletins" subtitle="Bulletins publiés par votre entreprise" />
    <app-data-table url="/me/payslips" [columns]="cols" [searchable]="false" emptyText="Aucun bulletin publié.">
      <ng-template #actions let-r><button mat-flat-button (click)="download(r)">Télécharger (PDF)</button></ng-template>
    </app-data-table>`,
})
export class MePayslips {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  readonly cols: Col[] = [{ key: 'p', label: 'Période', type: 'fn', fn: (r) => `${String(r.payroll.period.month).padStart(2, '0')}/${r.payroll.period.year}` }, { key: 'number', label: 'Numéro' }, { key: 'payroll.netAmount', label: 'Net', type: 'money', align: 'right' }, { key: 'publishedAt', label: 'Publié le', type: 'date' }];
  download(r: { id: string }) { this.api.get<{ url: string }>(`/me/payslips/${r.id}/download-url`).subscribe({ next: (x) => window.open(x.url, '_blank', 'noopener'), error: (e) => this.notify.fail(e) }); }
}

@Component({
  selector: 'app-me-payments',
  imports: [PageHeader, DataTable],
  template: `<app-page-header title="Mes paiements" subtitle="Historique de vos versements" /><app-data-table url="/me/payments" [columns]="cols" [searchable]="false" emptyText="Aucun paiement." />`,
})
export class MePayments {
  readonly cols: Col[] = [{ key: 'payment.paidAt', label: 'Date', type: 'date' }, { key: 'p', label: 'Période', type: 'fn', fn: (r) => `${String(r.payroll.period.month).padStart(2, '0')}/${r.payroll.period.year}` }, { key: 'amount', label: 'Montant', type: 'money', align: 'right' }, { key: 'payment.method', label: 'Mode', type: 'label' }, { key: 'payment.reference', label: 'Référence' }];
}

@Component({
  selector: 'app-me-documents',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Mes documents" subtitle="Documents partagés par les RH" />
    <app-data-table url="/me/documents" [columns]="cols" [searchable]="false" emptyText="Aucun document partagé.">
      <ng-template #actions let-r><button mat-button (click)="download(r)">Télécharger</button></ng-template>
    </app-data-table>`,
})
export class MeDocuments {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  readonly cols: Col[] = [{ key: 'title', label: 'Titre' }, { key: 'category', label: 'Catégorie', type: 'label' }, { key: 'createdAt', label: 'Ajouté le', type: 'date' }];
  download(r: { id: string }) { this.api.get<{ url: string }>(`/me/documents/${r.id}/download-url`).subscribe({ next: (x) => window.open(x.url, '_blank', 'noopener'), error: (e) => this.notify.fail(e) }); }
}

// ========== EM-03 : mon profil et demandes de correction ==========
@Component({
  selector: 'app-me-profile',
  imports: [PageHeader, State, DataTable, MatCardModule, MatButtonModule],
  template: `
    <app-state [loading]="loading()" [error]="error()">
      @if (p(); as p) {
        <app-page-header title="Mon profil" subtitle="Vos informations personnelles"><button mat-flat-button (click)="request()">Demander une correction</button></app-page-header>
        <mat-card class="card">
          <p><strong>{{ p.firstName }} {{ p.lastName }}</strong> — matricule {{ p.employeeNumber }}</p>
          <p>Fonction : {{ p.position ?? '—' }} · Département : {{ p.department ?? '—' }}</p>
          <p>Embauche : {{ dateFr(p.hireDate) }}</p>
          <p>E-mail : {{ p.email ?? '—' }} · Téléphone : {{ p.phone ?? '—' }}</p>
          <p>Adresse : {{ p.address ?? '—' }}</p>
          <p class="muted">Vous ne pouvez demander la correction que du téléphone, de l'e-mail, de l'adresse et du contact d'urgence. Votre RH validera la demande.</p>
        </mat-card>
        <h2>Mes demandes</h2>
        <app-data-table #t url="/me/correction-requests" [columns]="cols" [searchable]="false" emptyText="Aucune demande." />
      }
    </app-state>`,
  styles: `.card { padding: 16px; max-width: 640px; margin-bottom: 16px; } .muted { color: var(--mat-sys-on-surface-variant); }`,
})
export class MeProfile {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly dateFr = dateFr;
  readonly p = signal<any>(null); readonly loading = signal(true); readonly error = signal<string | null>(null);
  private readonly table = viewChild<DataTable>('t');
  readonly cols: Col[] = [{ key: 'field', label: 'Champ' }, { key: 'proposedValue', label: 'Valeur proposée' }, { key: 'status', label: 'Statut', type: 'badge' }, { key: 'decisionNote', label: 'Réponse RH' }, { key: 'createdAt', label: 'Date', type: 'date' }];
  constructor() { this.api.get<unknown>('/me').subscribe({ next: (r) => { this.p.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
  async request() {
    const ok = await this.dialogs.form({
      title: 'Demande de correction', submitLabel: 'Envoyer',
      fields: [{ name: 'field', label: 'Information à corriger', type: 'select', required: true, options: [{ value: 'phone', label: 'Téléphone' }, { value: 'email', label: 'E-mail' }, { value: 'address', label: 'Adresse' }, { value: 'emergencyContact', label: 'Contact d\'urgence' }] }, { name: 'proposedValue', label: 'Nouvelle valeur', required: true }, { name: 'reason', label: 'Motif', type: 'textarea' }],
      submit: (v) => this.api.post('/me/correction-requests', v),
    });
    if (ok) { this.notify.ok('Demande envoyée à votre RH'); this.table()?.reload(); }
  }
}
export { Notifications as MeNotifications };
