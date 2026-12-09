import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Api } from '../../core/api';
import { dateFr, dateTimeFr, fcfa, label, monthLabel } from '../../core/format';
import { longDay } from '../../core/week';
import { Dialogs } from '../../shared/dialog.service';
import { Notify } from '../../shared/notify';
import { Badge, PageHeader, State } from '../../shared/ui';
import { ME_STYLES, Page, initials, resource } from './shared';

interface Profile { firstName: string; lastName: string; employeeNumber: string; email: string | null; phone: string | null; address: string | null; hireDate: string; status: string; department: string | null; position: string | null; establishment: string | null }
interface Period { year: number; month: number }
interface Payslip { id: string; number: string; publishedAt: string; payroll: { netAmount: string; period: Period } }
interface Payment { amount: string; payment: { paidAt: string; method: string; reference: string | null }; payroll: { period: Period } }
interface Doc { id: string; title: string; category: string; createdAt: string }
interface Correction { id: string; field: string; proposedValue: string; status: string; decisionNote: string | null; createdAt: string }
interface Notice { id: string; title: string; body: string; createdAt: string; readAt: string | null }
interface Home { firstName: string; unreadNotifications: number; pendingCorrections: number }
interface Meetings { items: { meeting: { date: string; time: string | null; isToday: boolean }; participation: { submittedAt: string | null; draftSavedAt: string | null } | null }[] }

const FIELDS: Record<string, string> = { phone: 'Téléphone', email: 'E-mail', address: 'Adresse', emergencyContact: 'Contact d\'urgence' };
const period = (p: Period) => monthLabel(p.year, p.month);

// ========== Ouvre le lien temporaire d'un fichier privé ==========
function downloader(base: string) {
  const api = inject(Api);
  const notify = inject(Notify);
  return (id: string) => api.get<{ url: string }>(`${base}/${id}/download-url`).subscribe({ next: (x) => window.open(x.url, '_blank', 'noopener'), error: (e) => notify.fail(e) });
}

// ========== EM-01 : accueil — identité, prochaine réunion, dernier bulletin et raccourcis ==========
@Component({
  selector: 'app-me-home',
  imports: [State, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <app-state [loading]="home.loading()" [error]="home.error()">
      @if (home.data(); as h) {
        <section class="banner">
          <span class="avatar">{{ initials(profile.data()?.firstName, profile.data()?.lastName) }}</span>
          <div>
            <h1>Bonjour {{ h.firstName }}</h1>
            <p>{{ today }}</p>
            @if (profile.data(); as p) {
              <div class="chips">
                <span class="chip"><mat-icon>badge</mat-icon>{{ p.employeeNumber }}</span>
                @if (p.position) { <span class="chip"><mat-icon>work</mat-icon>{{ p.position }}</span> }
                @if (p.establishment) { <span class="chip"><mat-icon>location_on</mat-icon>{{ p.establishment }}</span> }
              </div>
            }
          </div>
        </section>

        <div class="two">
          <article class="card">
            <h3><span class="tile"><mat-icon>event</mat-icon></span> Prochaine réunion</h3>
            @if (meeting(); as m) {
              <p class="amount cap">{{ longDay(m.meeting.date) }}</p>
              <p class="muted">{{ m.meeting.time ? 'À ' + m.meeting.time : 'Heure non précisée' }} · {{ report() }}</p>
              <a mat-flat-button routerLink="/me/meeting">{{ m.meeting.isToday ? 'Marquer ma présence' : 'Préparer mon point' }}</a>
            } @else { <p class="muted">Aucun jour de réunion n'est encore fixé.</p> }
          </article>

          <article class="card">
            <h3><span class="tile green"><mat-icon>receipt_long</mat-icon></span> Dernier bulletin</h3>
            @if (payslips.data()?.items?.[0]; as b) {
              <p class="amount">{{ fcfa(b.payroll.netAmount) }}</p>
              <p class="muted">Net à payer · <span class="cap">{{ period(b.payroll.period) }}</span></p>
              <button mat-flat-button (click)="download(b.id)"><mat-icon>download</mat-icon> Télécharger le PDF</button>
            } @else { <p class="muted">Aucun bulletin publié pour le moment.</p> }
          </article>
        </div>

        <h2>Accès rapide</h2>
        <nav class="grid">
          @for (s of shortcuts; track s.path) {
            <a class="card short" [routerLink]="s.path">
              <span class="tile" [class]="'tile ' + s.tone"><mat-icon>{{ s.icon }}</mat-icon></span>
              <span><b>{{ s.title }}</b><small>{{ s.text }}</small></span>
              @if (s.path === '/me/notifications' && h.unreadNotifications) { <em>{{ h.unreadNotifications }}</em> }
              @if (s.path === '/me/profile' && h.pendingCorrections) { <em>{{ h.pendingCorrections }}</em> }
              <mat-icon class="go">chevron_right</mat-icon>
            </a>
          }
        </nav>
      }
    </app-state>`,
  styles: [ME_STYLES, `
    .two { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); }
    .two .card { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; } .two a, .two button { margin-top: 10px; }
    .two p.amount { margin: 0; } .cap::first-letter { text-transform: uppercase; }
    h2 { margin: 26px 0 12px; font-size: 16px; color: #0f172a; }
    .short { display: flex; align-items: center; gap: 14px; padding: 16px 18px; text-decoration: none; color: inherit; transition: transform .18s, box-shadow .18s, border-color .18s; }
    .short:hover { transform: translateY(-3px); border-color: #c7ccf5; box-shadow: 0 14px 30px rgba(79, 70, 229, .13); }
    .short span:nth-child(2) { flex: 1; display: flex; flex-direction: column; min-width: 0; } .short b { color: #0f172a; font-size: 14px; } .short small { color: #94a3b8; font-size: 12.5px; }
    .short em { font-style: normal; font-size: 11.5px; font-weight: 700; background: #ef4444; color: #fff; border-radius: 99px; padding: 1px 7px; } .go { color: #cbd5e1; }
  `],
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

// ========== EM-02 : mes bulletins en cartes mensuelles ==========
@Component({
  selector: 'app-me-payslips',
  imports: [PageHeader, State, MatButtonModule, MatIconModule, MatPaginatorModule],
  template: `
    <app-page-header title="Mes bulletins" subtitle="Bulletins publiés par votre entreprise" />
    <app-state [loading]="list.loading()" [error]="list.error()">
      <div class="grid">
        @for (b of list.data()?.items; track b.id) {
          <article class="card">
            <h3><span class="tile green"><mat-icon>receipt_long</mat-icon></span><span class="cap">{{ period(b.payroll.period) }}</span></h3>
            <p class="muted">Net à payer</p>
            <p class="amount">{{ fcfa(b.payroll.netAmount) }}</p>
            <p class="muted">N° {{ b.number }} · publié le {{ dateFr(b.publishedAt) }}</p>
            <button mat-stroked-button (click)="download(b.id)"><mat-icon>download</mat-icon> Télécharger le PDF</button>
          </article>
        } @empty { <div class="empty"><mat-icon>receipt_long</mat-icon><b>Aucun bulletin pour le moment</b>Vos fiches de paie apparaîtront ici dès leur publication.</div> }
      </div>
      @if (list.data(); as d) { @if (d.total > d.pageSize) { <mat-paginator [length]="d.total" [pageSize]="d.pageSize" [pageIndex]="d.page - 1" [hidePageSize]="true" (page)="go($event)" /> } }
    </app-state>`,
  styles: [ME_STYLES, `.amount { margin: 2px 0 8px; } .cap::first-letter { text-transform: uppercase; } button { width: 100%; margin-top: 14px; }`],
})
export class MePayslips {
  readonly list = resource<Page<Payslip>>('/me/payslips');
  readonly download = downloader('/me/payslips');
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly period = period;
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}

// ========== Mes paiements : dernier versement mis en avant puis historique ==========
@Component({
  selector: 'app-me-payments',
  imports: [PageHeader, State, MatIconModule, MatPaginatorModule],
  template: `
    <app-page-header title="Mes paiements" subtitle="Historique de vos versements" />
    <app-state [loading]="list.loading()" [error]="list.error()">
      @if (list.data(); as d) {
        @if (d.page === 1 && d.items[0]; as last) {
          <section class="banner">
            <span class="avatar"><mat-icon>account_balance_wallet</mat-icon></span>
            <div><p>Dernier versement · {{ dateFr(last.payment.paidAt) }}</p><h1>{{ fcfa(last.amount) }}</h1><p>{{ label(last.payment.method) }} · {{ period(last.payroll.period) }}</p></div>
          </section>
        }
        @if (d.items.length) {
          <section class="card rows">
            @for (p of d.items; track $index) {
              <div class="row">
                <span class="tile amber"><mat-icon>south_west</mat-icon></span>
                <div class="what"><b class="cap">Salaire de {{ period(p.payroll.period) }}</b><small>{{ label(p.payment.method) }}{{ p.payment.reference ? ' · Réf. ' + p.payment.reference : '' }}</small></div>
                <div class="value"><b>{{ fcfa(p.amount) }}</b><small>{{ dateFr(p.payment.paidAt) }}</small></div>
              </div>
            }
          </section>
          @if (d.total > d.pageSize) { <mat-paginator [length]="d.total" [pageSize]="d.pageSize" [pageIndex]="d.page - 1" [hidePageSize]="true" (page)="go($event)" /> }
        } @else { <div class="empty"><mat-icon>account_balance_wallet</mat-icon><b>Aucun paiement enregistré</b>Vos versements confirmés apparaîtront ici.</div> }
      }
    </app-state>`,
  styles: [ME_STYLES, `
    .rows { padding: 6px 22px; } .row { display: flex; align-items: center; gap: 14px; padding: 14px 0; } .row + .row { border-top: 1px solid #f0f2f7; }
    .what { flex: 1; min-width: 0; display: flex; flex-direction: column; } .value { display: flex; flex-direction: column; text-align: right; }
    b { color: #0f172a; font-size: 14px; } small { color: #94a3b8; font-size: 12.5px; }
  `],
})
export class MePayments {
  readonly list = resource<Page<Payment>>('/me/payments');
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly label = label; readonly period = period;
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}

// ========== Mes documents en cartes ==========
@Component({
  selector: 'app-me-documents',
  imports: [PageHeader, State, MatButtonModule, MatIconModule, MatPaginatorModule],
  template: `
    <app-page-header title="Mes documents" subtitle="Documents partagés par les RH" />
    <app-state [loading]="list.loading()" [error]="list.error()">
      <div class="grid">
        @for (d of list.data()?.items; track d.id) {
          <article class="card doc">
            <span class="tile pink"><mat-icon>description</mat-icon></span>
            <div><b>{{ d.title }}</b><small>{{ label(d.category) }} · {{ dateFr(d.createdAt) }}</small></div>
            <button mat-icon-button (click)="download(d.id)" [attr.aria-label]="'Télécharger ' + d.title"><mat-icon>download</mat-icon></button>
          </article>
        } @empty { <div class="empty"><mat-icon>folder_open</mat-icon><b>Aucun document partagé</b>Les contrats et attestations partagés par les RH seront rangés ici.</div> }
      </div>
      @if (list.data(); as d) { @if (d.total > d.pageSize) { <mat-paginator [length]="d.total" [pageSize]="d.pageSize" [pageIndex]="d.page - 1" [hidePageSize]="true" (page)="go($event)" /> } }
    </app-state>`,
  styles: [ME_STYLES, `.doc { display: flex; align-items: center; gap: 14px; } .doc div { flex: 1; min-width: 0; display: flex; flex-direction: column; } b { color: #0f172a; font-size: 14px; } small { color: #94a3b8; font-size: 12.5px; }`],
})
export class MeDocuments {
  readonly list = resource<Page<Doc>>('/me/documents');
  readonly download = downloader('/me/documents');
  readonly dateFr = dateFr; readonly label = label;
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}

// ========== EM-03 : mon profil et demandes de correction ==========
@Component({
  selector: 'app-me-profile',
  imports: [State, Badge, MatButtonModule, MatIconModule],
  template: `
    <app-state [loading]="profile.loading()" [error]="profile.error()">
      @if (profile.data(); as p) {
        <section class="banner">
          <span class="avatar">{{ initials(p.firstName, p.lastName) }}</span>
          <div class="who"><h1>{{ p.firstName }} {{ p.lastName }}</h1><p>{{ p.position ?? 'Fonction non renseignée' }} · Matricule {{ p.employeeNumber }}</p></div>
          <button mat-flat-button class="white" (click)="request()"><mat-icon>edit</mat-icon> Demander une correction</button>
        </section>

        <div class="two">
          <article class="card">
            <h3><span class="tile"><mat-icon>work</mat-icon></span> Mon poste</h3>
            <dl>
              <div><dt>Département</dt><dd>{{ p.department ?? '—' }}</dd></div>
              <div><dt>Fonction</dt><dd>{{ p.position ?? '—' }}</dd></div>
              <div><dt>Établissement</dt><dd>{{ p.establishment ?? '—' }}</dd></div>
              <div><dt>Date d'embauche</dt><dd>{{ dateFr(p.hireDate) }}</dd></div>
              <div><dt>Statut</dt><dd><app-badge [value]="p.status" /></dd></div>
            </dl>
          </article>
          <article class="card">
            <h3><span class="tile green"><mat-icon>contact_phone</mat-icon></span> Mes coordonnées</h3>
            <dl>
              <div><dt>E-mail</dt><dd>{{ p.email ?? '—' }}</dd></div>
              <div><dt>Téléphone</dt><dd>{{ p.phone ?? '—' }}</dd></div>
              <div><dt>Adresse</dt><dd>{{ p.address ?? '—' }}</dd></div>
            </dl>
            <p class="muted note">Seuls le téléphone, l'e-mail, l'adresse et le contact d'urgence peuvent faire l'objet d'une demande. Les RH la valident.</p>
          </article>
        </div>

        <article class="card requests">
          <h3><span class="tile amber"><mat-icon>history</mat-icon></span> Mes demandes</h3>
          @for (r of corrections.data(); track r.id) {
            <div class="row">
              <div><b>{{ fields[r.field] ?? r.field }} → {{ r.proposedValue }}</b><small>Envoyée le {{ dateFr(r.createdAt) }}{{ r.decisionNote ? ' · Réponse RH : ' + r.decisionNote : '' }}</small></div>
              <app-badge [value]="r.status" />
            </div>
          } @empty { <p class="muted">Aucune demande pour le moment.</p> }
        </article>
      }
    </app-state>`,
  styles: [ME_STYLES, `
    .who { flex: 1; min-width: 200px; } .white { --mat-button-filled-container-color: #fff; --mat-button-filled-label-text-color: #4338ca; background: #fff !important; color: #4338ca !important; }
    .two { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); margin-bottom: 16px; }
    dl { margin: 0; } dl div { display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; } dl div + div { border-top: 1px solid #f0f2f7; }
    dt { color: #64748b; font-size: 13px; } dd { margin: 0; text-align: right; font-weight: 600; font-size: 13.5px; color: #0f172a; overflow-wrap: anywhere; }
    .note { margin-top: 12px; padding: 10px 12px; border-radius: 12px; background: #f8f9fd; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 0; } .row + .row { border-top: 1px solid #f0f2f7; }
    .row div { display: flex; flex-direction: column; min-width: 0; } .row b { font-size: 13.5px; color: #0f172a; overflow-wrap: anywhere; } .row small { color: #94a3b8; font-size: 12.5px; }
  `],
})
export class MeProfile {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly profile = resource<Profile>('/me');
  readonly corrections = resource<Correction[]>('/me/correction-requests');
  readonly dateFr = dateFr; readonly initials = initials; readonly fields = FIELDS;
  async request() {
    const ok = await this.dialogs.form({
      title: 'Demande de correction', submitLabel: 'Envoyer',
      fields: [{ name: 'field', label: 'Information à corriger', type: 'select', required: true, options: Object.entries(FIELDS).map(([value, text]) => ({ value, label: text })) }, { name: 'proposedValue', label: 'Nouvelle valeur', required: true }, { name: 'reason', label: 'Motif', type: 'textarea' }],
      submit: (v) => this.api.post('/me/correction-requests', v),
    });
    if (ok) { this.notify.ok('Demande envoyée à votre RH'); this.corrections.load(); }
  }
}

// ========== Notifications de l'employé : fil de lecture ==========
@Component({
  selector: 'app-me-notifications',
  imports: [PageHeader, State, MatButtonModule, MatIconModule, MatPaginatorModule],
  template: `
    <app-page-header title="Notifications" subtitle="Les nouvelles qui vous concernent" />
    <app-state [loading]="list.loading()" [error]="list.error()">
      <div class="feed">
        @for (n of list.data()?.items; track n.id) {
          <article class="card item" [class.new]="!n.readAt">
            <span class="tile"><mat-icon>{{ n.readAt ? 'notifications_none' : 'notifications_active' }}</mat-icon></span>
            <div><b>{{ n.title }}</b><p class="muted">{{ n.body }}</p><small>{{ dateTimeFr(n.createdAt) }}</small></div>
            @if (!n.readAt) { <button mat-button (click)="read(n.id)">Marquer comme lue</button> }
          </article>
        } @empty { <div class="empty"><mat-icon>notifications_none</mat-icon><b>Aucune notification</b>Vous êtes à jour.</div> }
      </div>
      @if (list.data(); as d) { @if (d.total > d.pageSize) { <mat-paginator [length]="d.total" [pageSize]="d.pageSize" [pageIndex]="d.page - 1" [hidePageSize]="true" (page)="go($event)" /> } }
    </app-state>`,
  styles: [ME_STYLES, `
    .feed { display: grid; gap: 12px; } .item { display: flex; align-items: flex-start; gap: 14px; } .item.new { border-left: 4px solid #4f46e5; }
    .item div { flex: 1; min-width: 0; } b { color: #0f172a; font-size: 14px; } small { color: #94a3b8; font-size: 12px; } .item p { margin: 3px 0 6px; }
  `],
})
export class MeNotifications {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  readonly list = resource<Page<Notice>>('/notifications');
  readonly dateTimeFr = dateTimeFr;
  read(id: string) { this.api.post(`/notifications/${id}/read`).subscribe({ next: () => this.list.load({ page: this.list.data()!.page }), error: (e) => this.notify.fail(e) }); }
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}
