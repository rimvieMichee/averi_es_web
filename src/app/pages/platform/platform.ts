import { Component, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { firstValueFrom, throwError } from 'rxjs';
import { Api, errorMessage, newKey } from '../../core/api';
import { dateFr, fcfa, label } from '../../core/format';
import { Col, DataTable, TableFilter, enumFilter } from '../../shared/data-table';
import { Dialogs } from '../../shared/dialog.service';
import { BarChart, Donut } from '../../shared/charts';
import { temporaryPassword } from '../../core/password';
import { Notify } from '../../shared/notify';
import { Badge, Kpi, PageHeader, State } from '../../shared/ui';

const METHODS = [{ value: 'BANK_TRANSFER', label: 'Virement' }, { value: 'MOBILE_MONEY', label: 'Mobile money' }, { value: 'CASH', label: 'Espèces' }, { value: 'CHEQUE', label: 'Chèque' }];

// ========== SA-01 : tableau de bord plateforme ==========
@Component({
  selector: 'app-platform-dashboard',
  imports: [PageHeader, State, Kpi, MatCardModule, MatButtonModule, RouterLink, Donut, BarChart],
  template: `
    <app-page-header title="Tableau de bord plateforme" subtitle="Vue d'ensemble des entreprises clientes et des abonnements">
      <button mat-stroked-button (click)="sweep()">Exécuter le cycle des abonnements</button>
    </app-page-header>
    <app-state [loading]="loading()" [error]="error()">
      @if (d(); as d) {
        <div class="kpis">
          <app-kpi [value]="d.companiesByStatus['ACTIVE'] ?? 0" label="Entreprises actives" icon="domain" />
          <app-kpi [value]="d.companiesByStatus['SUSPENDED'] ?? 0" label="Entreprises suspendues" icon="pause_circle" />
          <app-kpi [value]="d.subscriptionsByStatus['GRACE'] ?? 0" label="Abonnements en grâce" icon="hourglass_top" />
          <app-kpi [value]="d.subscriptionsByStatus['EXPIRED'] ?? 0" label="Abonnements expirés" icon="event_busy" />
          <app-kpi [value]="fcfa(d.invoicedAmount)" label="Facturé" icon="receipt_long" />
          <app-kpi [value]="fcfa(d.collectedAmount)" label="Encaissé" icon="account_balance_wallet" />
        </div>
        <div class="g2">
          <mat-card><h3>Abonnements par statut</h3><app-donut [data]="subs(d)" centerLabel="abonnements" title="Abonnements par statut" /></mat-card>
          <mat-card><h3>Facturé et encaissé</h3><app-bar-chart [data]="money(d)" title="Facturé et encaissé" /></mat-card>
        </div>
        <h2>Échéances proches</h2>
        @if (d.expiringSoon.length === 0) { <p class="muted">Aucune échéance dans les 30 prochains jours.</p> }
        @for (s of d.expiringSoon; track s.id) {
          <mat-card class="row"><a [routerLink]="['/platform/companies', s.company.id]">{{ s.company.name }}</a><span>échéance {{ dateFr(s.endsAt) }}</span></mat-card>
        }
      }
    </app-state>`,
  styles: `.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-bottom: 24px; } .row { display: flex; justify-content: space-between; padding: 12px 16px; margin-bottom: 8px; } .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 8px; } @media (max-width: 900px) { .g2 { grid-template-columns: 1fr; } } mat-card { padding: 18px; } h3 { margin: 0 0 8px; font-size: 16px; } .muted { color: var(--mat-sys-on-surface-variant); }`,
})
export class PlatformDashboard {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  readonly fcfa = fcfa; readonly dateFr = dateFr;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly d = signal<{ companiesByStatus: Record<string, number>; subscriptionsByStatus: Record<string, number>; invoicedAmount: string; collectedAmount: string; expiringSoon: { id: string; endsAt: string; company: { id: string; name: string } }[] } | null>(null);
  constructor() { this.load(); }
  subs(d: { subscriptionsByStatus: Record<string, number> }) { return Object.entries(d.subscriptionsByStatus).map(([k, v]) => ({ name: label(k), count: v })); }
  money(d: { invoicedAmount: string; collectedAmount: string }) { return [{ label: 'Facturé', value: Number(d.invoicedAmount) }, { label: 'Encaissé', value: Number(d.collectedAmount) }]; }
  load() { this.api.get<ReturnType<typeof this.d>>('/platform/dashboard').subscribe({ next: (r) => { this.d.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
  async sweep() {
    try { const r = await firstValueFrom(this.api.post<Record<string, number>>('/platform/subscriptions/sweep')); this.notify.ok(`Cycle exécuté : ${JSON.stringify(r)}`); this.load(); } catch (e) { this.notify.fail(e); }
  }
}

// ========== SA-02 : liste des entreprises + création ==========
@Component({
  selector: 'app-companies',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Entreprises" subtitle="Comptes clients de la plateforme">
      <button mat-flat-button (click)="create()">Nouvelle entreprise</button>
    </app-page-header>
    <app-data-table #t [url]="'/platform/companies'" [filters]="filters" [columns]="cols" [clickable]="true" (rowClick)="open($event)" emptyText="Aucune entreprise pour le moment." />`,
})
export class Companies {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly router = inject(Router);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['DRAFT', 'ACTIVE', 'SUSPENDED', 'ARCHIVED'])];
  readonly cols: Col[] = [
    { key: 'name', label: 'Entreprise' }, { key: 'ifu', label: 'IFU' }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'subscription.plan.name', label: 'Forfait' }, { key: 'subscription.endsAt', label: 'Échéance', type: 'date' }, { key: 'createdAt', label: 'Créée le', type: 'date' },
  ];
  open(r: { id: string }) { void this.router.navigate(['/platform/companies', r.id]); }
  async create() {
    const plans = await firstValueFrom(this.api.get<{ id: string; name: string; isActive: boolean }[]>('/platform/plans'));
    const ok = await this.dialogs.form({
      title: 'Nouvelle entreprise', submitLabel: 'Créer',
      intro: 'Un abonnement, une facture et le compte administrateur seront créés. Notez l\'e-mail et le mot de passe provisoire avant de valider.',
      fields: [
        { name: 'name', label: 'Nom commercial', required: true }, { name: 'legalName', label: 'Raison sociale', required: true },
        { name: 'ifu', label: 'IFU' }, { name: 'contactEmail', label: 'E-mail de contact', type: 'email' },
        { name: 'planId', label: 'Forfait', type: 'select', required: true, options: plans.filter((p) => p.isActive).map((p) => ({ value: p.id, label: p.name })) },
        { name: 'adminFirstName', label: 'Administrateur : prénom', required: true }, { name: 'adminLastName', label: 'Administrateur : nom', required: true },
        { name: 'adminEmail', label: 'Administrateur : e-mail', type: 'email', required: true },
        { name: 'adminPassword', label: 'Mot de passe provisoire', required: true, value: temporaryPassword(), hint: 'Notez-le : l\'administrateur devra le changer à sa première connexion.' },
      ],
      submit: (v) => this.api.post('/platform/companies', { name: v['name'], legalName: v['legalName'], ifu: v['ifu'], contactEmail: v['contactEmail'], planId: v['planId'], admin: { firstName: v['adminFirstName'], lastName: v['adminLastName'], email: v['adminEmail'], temporaryPassword: v['adminPassword'] } }),
    });
    if (ok) { this.notify.ok('Entreprise créée'); this.table().reload(); }
  }
}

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
  template: `
    <app-state [loading]="loading()" [error]="error()">
      @if (c(); as c) {
        <app-page-header [title]="c.name" [subtitle]="c.legalName">
          <app-badge [value]="c.status" />
          @if (c.status === 'ACTIVE') { <button mat-stroked-button (click)="status('SUSPENDED')">Suspendre</button> }
          @if (c.status === 'SUSPENDED') { <button mat-stroked-button (click)="status('ACTIVE')">Réactiver</button> }
          @if (c.status !== 'ARCHIVED') { <button mat-stroked-button (click)="status('ARCHIVED')">Archiver</button> }
          <button mat-flat-button (click)="changePlan()">Changer de forfait</button>
        </app-page-header>
        <div class="grid">
          <mat-card><h3>Informations</h3><p>IFU : {{ c.ifu ?? '—' }}</p><p>Contact : {{ c.contactEmail ?? '—' }}</p><p>{{ c._count.employees }} employé(s) · {{ c._count.memberships }} utilisateur(s)</p></mat-card>
          <mat-card><h3>Abonnements</h3>
            @for (s of c.subscriptions; track s.id) { <p><app-badge [value]="s.status" /> {{ s.plan.name }} · {{ dateFr(s.startsAt) }} → {{ dateFr(s.endsAt) }} · {{ fcfa(s.priceSnapshot) }}</p> }
          </mat-card>
          <mat-card><h3>Administrateurs <button mat-button (click)="invite()">Inviter</button></h3>
            @for (a of c.admins; track a.user.email) { <p>{{ a.user.firstName }} {{ a.user.lastName }} · {{ a.user.email }} <app-badge [value]="a.status" /></p> }
            @for (i of c.pendingInvites; track i.id) { <p class="muted">Invitation en attente : {{ i.email }} (expire le {{ dateFr(i.expiresAt) }})</p> }
          </mat-card>
          <mat-card><h3>Factures récentes</h3>
            @for (i of c.invoices; track i.id) { <p>{{ i.number }} · {{ fcfa(i.amount) }} <app-badge [value]="i.status" /></p> }
            <a routerLink="/platform/invoices">Voir toutes les factures</a>
          </mat-card>
        </div>
      }
    </app-state>`,
  styles: `.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; } mat-card { padding: 16px; } h3 { margin-top: 0; } .muted { color: var(--mat-sys-on-surface-variant); }`,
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

// ========== SA-04 : forfaits ==========
@Component({
  selector: 'app-plans',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Forfaits" subtitle="Le prix modifié n'affecte pas les abonnements existants">
      <button mat-flat-button (click)="edit()">Nouveau forfait</button>
    </app-page-header>
    <app-data-table #t url="/platform/plans" [columns]="cols" [searchable]="false">
      <ng-template #actions let-r><button mat-button (click)="edit(r)">Modifier</button></ng-template>
    </app-data-table>`,
})
export class Plans {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'code', label: 'Code' }, { key: 'name', label: 'Nom' }, { key: 'billingPeriod', label: 'Période', type: 'label' },
    { key: 'price', label: 'Prix', type: 'money', align: 'right' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: (r) => (r.isActive ? 'Actif' : 'Inactif') },
  ];
  async edit(p?: { id: string; name: string; price: string; description?: string; isActive: boolean }) {
    const ok = await this.dialogs.form({
      title: p ? `Modifier ${p.name}` : 'Nouveau forfait',
      fields: [
        ...(p ? [] : [{ name: 'code', label: 'Code (MAJUSCULES-CHIFFRES)', required: true }, { name: 'billingPeriod', label: 'Période', type: 'select' as const, required: true, options: [{ value: 'MONTHLY', label: 'Mensuel' }, { value: 'YEARLY', label: 'Annuel' }] }]),
        { name: 'name', label: 'Nom', required: true, value: p?.name }, { name: 'price', label: 'Prix (FCFA)', required: true, value: p?.price, hint: 'Montant entier ou à 2 décimales' },
        { name: 'description', label: 'Description', type: 'textarea', value: p?.description },
        ...(p ? [{ name: 'isActive', label: 'Forfait actif', type: 'checkbox' as const, value: p.isActive }] : []),
      ],
      submit: (v) => (p ? this.api.patch(`/platform/plans/${p.id}`, { ...v, price: String(v['price']) }) : this.api.post('/platform/plans', { ...v, price: String(v['price']) })),
    });
    if (ok) { this.notify.ok('Forfait enregistré'); this.table().reload(); }
  }
}

// ========== SA-05 : abonnements ==========
@Component({
  selector: 'app-subscriptions',
  imports: [PageHeader, DataTable],
  template: `<app-page-header title="Abonnements" subtitle="Cycle : actif, grâce, expiré" /><app-data-table url="/platform/subscriptions" [filters]="filters" [columns]="cols" />`,
})
export class Subscriptions {
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['PENDING', 'ACTIVE', 'GRACE', 'EXPIRED', 'SUSPENDED', 'CANCELLED'])];
  readonly cols: Col[] = [
    { key: 'company.name', label: 'Entreprise' }, { key: 'plan.name', label: 'Forfait' }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'startsAt', label: 'Début', type: 'date' }, { key: 'endsAt', label: 'Échéance', type: 'date' }, { key: 'priceSnapshot', label: 'Prix', type: 'money', align: 'right' },
  ];
}

// ========== SA-06 : factures et règlements ==========
@Component({
  selector: 'app-invoices',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Factures" subtitle="Règlements partiels possibles, plafonnés au solde" />
    <app-data-table #t url="/platform/invoices" [filters]="filters" [columns]="cols">
      <ng-template #actions let-r>
        @if (r.status === 'ISSUED') { <button mat-button (click)="pay(r)">Enregistrer un règlement</button> }
      </ng-template>
    </app-data-table>`,
})
export class Invoices {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['DRAFT', 'ISSUED', 'PAID', 'VOID'])];
  readonly cols: Col[] = [
    { key: 'number', label: 'N°' }, { key: 'company.name', label: 'Entreprise' }, { key: 'amount', label: 'Montant', type: 'money', align: 'right' },
    { key: 'paidAmount', label: 'Réglé', type: 'money', align: 'right' }, { key: 'status', label: 'Statut', type: 'badge' }, { key: 'dueAt', label: 'Échéance', type: 'date' },
  ];
  async pay(inv: { id: string; number: string; amount: string; paidAmount: string }) {
    const key = newKey();
    const rest = Number(inv.amount) - Number(inv.paidAmount);
    const ok = await this.dialogs.form({
      title: `Règlement de ${inv.number}`, intro: `Solde restant : ${fcfa(rest)}`,
      fields: [{ name: 'amount', label: 'Montant', required: true, value: String(rest) }, { name: 'method', label: 'Mode', type: 'select', required: true, options: METHODS, value: 'BANK_TRANSFER' }, { name: 'reference', label: 'Référence' }, { name: 'paidAt', label: 'Date', type: 'date' }],
      submit: (v) => this.api.post(`/platform/invoices/${inv.id}/payments`, { ...v, amount: String(v['amount']) }, { 'Idempotency-Key': key }),
    });
    if (ok) { this.notify.ok('Règlement enregistré'); this.table().reload(); }
  }
}

// ========== Règles de paie (jeux versionnés ; démonstration clairement signalée) ==========
@Component({
  selector: 'app-rules',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Règles de paie" subtitle="Jeux de règles versionnés. Les règles « démonstration » sont FICTIVES et ne doivent pas servir en production.">
      <button mat-flat-button (click)="create()">Nouvelle version</button>
    </app-page-header>
    <app-data-table #t url="/platform/payroll-rules" [columns]="cols" [searchable]="false">
      <ng-template #actions let-r>
        @if (r.isDemo) { <button mat-button (click)="validate(r)">Valider</button> }
      </ng-template>
    </app-data-table>`,
})
export class Rules {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'code', label: 'Code' }, { key: 'version', label: 'Version' }, { key: 'country', label: 'Pays' },
    { key: 'effectiveFrom', label: 'Effet', type: 'date' }, { key: 'isDemo', label: 'Nature', type: 'fn', fn: (r) => (r.isDemo ? 'DÉMONSTRATION (fictif)' : 'Validé') }, { key: 'validatedBy', label: 'Validé par' },
  ];
  async create() {
    const ok = await this.dialogs.form({
      title: 'Nouvelle version de règles', intro: 'Collez les paramètres JSON (arrondi, prorata, règles). Aucun taux officiel n\'est fourni par Averi.',
      fields: [{ name: 'code', label: 'Code', required: true }, { name: 'effectiveFrom', label: 'Date d\'effet', type: 'date', required: true }, { name: 'parameters', label: 'Paramètres (JSON)', type: 'textarea', required: true }],
      submit: (v) => { let parameters: unknown; try { parameters = JSON.parse(String(v['parameters'])); } catch { return throwError(() => ({ error: { message: 'JSON invalide' } })); } return this.api.post('/platform/payroll-rules', { code: v['code'], effectiveFrom: v['effectiveFrom'], parameters }); },
    });
    if (ok) { this.notify.ok('Version créée'); this.table().reload(); }
  }
  async validate(r: { id: string; code: string; version: number }) {
    const ok = await this.dialogs.form({
      title: `Valider ${r.code} v${r.version}`, intro: 'À réserver à un professionnel de la paie : la version ne sera plus marquée « démonstration ».',
      fields: [{ name: 'validatedBy', label: 'Validé par (nom, fonction)', required: true }],
      submit: (v) => this.api.post(`/platform/payroll-rules/${r.id}/validate`, { ...v, confirm: 'CONFIRM' }),
    });
    if (ok) { this.notify.ok('Règles validées'); this.table().reload(); }
  }
}

@Component({
  selector: 'app-platform-audit',
  imports: [PageHeader, DataTable],
  template: `<app-page-header title="Journal d'audit plateforme" subtitle="Actions sensibles, en lecture seule (journal append-only)" /><app-data-table url="/platform/audit" [columns]="cols" />`,
})
export class PlatformAudit {
  readonly cols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'action', label: 'Action' }, { key: 'resourceType', label: 'Ressource' }, { key: 'result', label: 'Résultat', type: 'badge' }, { key: 'ip', label: 'IP' }];
}
