import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { firstValueFrom, tap } from 'rxjs';
import { temporaryPassword } from '../../core/password';
import { Api, errorMessage, Page } from '../../core/api';
import { AuthStore } from '../../core/auth';
import { actionLabel, dateFr, fcfa, label } from '../../core/format';
import { Col, DataTable, TableFilter, enumFilter } from '../../shared/data-table';
import { Dialogs } from '../../shared/dialog.service';
import { Field } from '../../shared/dialogs';
import { Notify } from '../../shared/notify';
import { BarChart, Donut, LineChart } from '../../shared/charts';
import { Badge, Kpi, PageHeader, State } from '../../shared/ui';

type Opt = { value: string; label: string };
const opts = async (api: Api, path: string, lbl: (r: any) => string): Promise<Opt[]> =>
  (await firstValueFrom(api.get<Page<any>>(path, { pageSize: 100, active: 'true' }))).items.map((r) => ({ value: r.id, label: lbl(r) }));

// ========== EN-01 : tableau de bord entreprise (cartes, courbe d'effectif, répartition, activités, échéances) ==========
type Dash = {
  headcount: Record<string, number>; contractsExpiringIn30Days: number; pendingApprovals: number; pendingCorrections: number;
  lastPeriod: { gross: string; net: string; paid: string; employerCost: string } | null;
  headcountEvolution: { year: number; month: number; count: number }[]; byDepartment: { name: string; count: number }[];
  recentActivity: { action: string; resourceType: string; result: string; createdAt: string }[];
  upcomingDeadlines: { date: string; label: string }[];
};
@Component({
  selector: 'app-company-dashboard',
  imports: [PageHeader, State, DataTable, RouterLink, MatCardModule, MatIconModule, LineChart, Donut, BarChart],
  template: `
    <app-page-header title="Tableau de bord" [subtitle]="auth.companyName()" />
    <app-state [loading]="loading()" [error]="error()">
      @if (d(); as d) {
        <div class="kpis">
          <div class="kpi"><span class="ic b"><mat-icon>groups</mat-icon></span><div><span class="v">{{ total(d) }}</span><span class="l">Effectif total</span></div></div>
          <div class="kpi"><span class="ic g"><mat-icon>how_to_reg</mat-icon></span><div><span class="v">{{ d.headcount['ACTIVE'] ?? 0 }}</span><span class="l">En poste</span></div></div>
          <div class="kpi"><span class="ic o"><mat-icon>event_busy</mat-icon></span><div><span class="v">{{ d.contractsExpiringIn30Days }}</span><span class="l">Contrats expirant sous 30 j</span></div></div>
          <div class="kpi"><span class="ic p"><mat-icon>payments</mat-icon></span><div><span class="v">{{ d.lastPeriod ? fcfa(d.lastPeriod.gross) : '—' }}</span><span class="l">Masse salariale brute</span></div></div>
        </div>
        <div class="grid2">
          <mat-card><h3>Évolution des effectifs <small>12 derniers mois</small></h3><app-line-chart [data]="evolution(d)" title="Évolution des effectifs" /></mat-card>
          <mat-card><h3>Répartition du personnel <small>par service</small></h3><app-donut [data]="d.byDepartment" title="Répartition par service" /></mat-card>
        </div>
        <div class="grid2">
          <mat-card><h3>Activités récentes</h3>
            @for (a of d.recentActivity; track $index) { <div class="row"><mat-icon>{{ a.result === 'SUCCESS' ? 'check_circle' : 'error' }}</mat-icon><span>{{ actionLabel(a.action) }}</span><small class="r">{{ dateFr(a.createdAt) }}</small></div> }
            @empty { <p class="muted">Aucune activité pour l'instant.</p> }
          </mat-card>
          <mat-card><h3>Prochaines échéances</h3>
            @for (x of d.upcomingDeadlines; track $index) { <div class="row"><mat-icon>event</mat-icon><span>{{ x.label }}</span><small class="r">{{ dateFr(x.date) }}</small></div> }
            @empty { <p class="muted">Aucune échéance dans les 90 prochains jours.</p> }
            @if (d.pendingApprovals || d.pendingCorrections) { <div class="row"><mat-icon>pending_actions</mat-icon><span>{{ d.pendingApprovals }} paie(s) à approuver · {{ d.pendingCorrections }} correction(s)</span></div> }
          </mat-card>
        </div>
        @if (!d.lastPeriod) { <p class="muted">Aucune période de paie pour l'instant. <a routerLink="/app/payroll">Créer une période</a></p> }
      }
    </app-state>
    @if (auth.can('payroll.read')) {
      @if (mass().length) { <mat-card class="mass"><h3>Masse salariale nette par période</h3><app-bar-chart [data]="mass()" title="Masse salariale" /></mat-card> }
      <h2>Masse salariale par période</h2>
      <app-data-table url="/reports/payroll-mass" [columns]="cols" [searchable]="false" emptyText="Aucune période." />
    }`,
  styles: `
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .kpi { background: #fff; border-radius: 16px; padding: 18px; display: flex; align-items: center; gap: 14px; box-shadow: 0 1px 3px rgba(15,29,58,.08); }
    .kpi div { display: flex; flex-direction: column; } .v { font-size: 24px; font-weight: 700; color: #0f1d3a; } .l { color: #64748b; font-size: 13px; }
    .ic { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; } .b { background: #eef0ff; color: #4f46e5; } .g { background: #dcfce7; color: #16a34a; } .o { background: #fff1d6; color: #d97706; } .p { background: #ede4ff; color: #7c3aed; }
    .grid2 { display: grid; grid-template-columns: 1.6fr 1fr; gap: 16px; margin-bottom: 16px; } @media (max-width: 900px) { .grid2 { grid-template-columns: 1fr; } }
    mat-card { padding: 18px; background: #fff; } h3 { margin: 0 0 12px; font-size: 16px; color: #0f1d3a; } h3 small { color: #64748b; font-weight: 400; margin-left: 6px; }
    .row { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid #eef2f9; font-size: 14px; } .row:last-child { border: 0; } .row mat-icon { color: #4f46e5; font-size: 20px; width: 20px; height: 20px; }
    .r { margin-left: auto; color: #64748b; white-space: nowrap; } .muted { color: #64748b; } .mass { margin-top: 8px; }
  `,
})
export class CompanyDashboard {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly actionLabel = actionLabel;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly d = signal<Dash | null>(null);
  readonly mass = signal<{ label: string; value: number }[]>([]);
  readonly cols: Col[] = [
    { key: 'p', label: 'Période', type: 'fn', fn: (r) => `${String(r.month).padStart(2, '0')}/${r.year}` }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'employees', label: 'Employés' }, { key: 'gross', label: 'Brut', type: 'money', align: 'right' }, { key: 'net', label: 'Net', type: 'money', align: 'right' }, { key: 'employerCost', label: 'Coût employeur', type: 'money', align: 'right' },
  ];
  private static readonly MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  total(d: Dash) { return Object.values(d.headcount).reduce((n, v) => n + v, 0); }
  evolution(d: Dash) { return d.headcountEvolution.map((e) => ({ label: CompanyDashboard.MOIS[e.month - 1], value: e.count })); }
  constructor() {
    this.api.get<Dash>('/reports/dashboard').subscribe({ next: (r) => { this.d.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } });
    if (this.auth.can('payroll.read')) this.api.get<any[]>('/reports/payroll-mass').subscribe({ next: (r) => this.mass.set([...r].reverse().filter((p) => Number(p.net) > 0).map((p) => ({ label: `${CompanyDashboard.MOIS[p.month - 1]} ${String(p.year).slice(2)}`, value: Number(p.net) }))), error: () => undefined });
  }
}

// ========== EN-02 : liste des employés + création ==========
@Component({
  selector: 'app-employees',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Employés" subtitle="Dossiers du personnel">
      @if (auth.can('reports.read', 'employees.read')) { <button mat-stroked-button (click)="export()">Exporter (CSV)</button> }
      @if (auth.can('employees.create') && !auth.isReadOnly()) { <button mat-flat-button (click)="create()">Nouvel employé</button> }
    </app-page-header>
    <app-data-table #t url="/employees" [filters]="filters()" [columns]="cols" [clickable]="true" (rowClick)="open($event)" emptyText="Aucun employé trouvé." />`,
})
export class Employees {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly router = inject(Router);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly label = label;
  readonly statuses = ['ACTIVE', 'SUSPENDED', 'NOTICE', 'EXITED'];
  // ========== Filtres : statut (fixe), service et site (chargés depuis l'organisation) ==========
  readonly filters = signal<TableFilter[]>([enumFilter('status', 'Statut', ['ACTIVE', 'SUSPENDED', 'NOTICE', 'EXITED'])]);
  readonly cols: Col[] = [
    { key: 'name', label: 'Employé', type: 'avatar', fn: (r) => `${r.firstName} ${r.lastName}`, sub: 'employeeNumber', sort: 'lastName' },
    { key: 'assignment.department.name', label: 'Département' }, { key: 'assignment.position.title', label: 'Fonction' },
    { key: 'hireDate', label: 'Embauche', type: 'date', sort: 'hireDate' }, { key: 'status', label: 'Statut', type: 'badge' },
  ];
  constructor() {
    void Promise.all([opts(this.api, '/departments', (r) => r.name), opts(this.api, '/establishments', (r) => r.name)]).then(([dep, est]) =>
      this.filters.update((f) => [...f, { param: 'departmentId', label: 'Service', options: dep }, { param: 'establishmentId', label: 'Site', options: est }])).catch(() => undefined);
  }
  open(r: { id: string }) { void this.router.navigate(['/app/employees', r.id]); }
  export() {
    this.api.csv('/reports/employees.csv').subscribe({ next: (b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'employes.csv'; a.click(); URL.revokeObjectURL(a.href); }, error: (e) => this.notify.fail(e) });
  }
  async create() {
    const [est, dep, pos] = await Promise.all([
      opts(this.api, '/establishments', (r) => r.name), opts(this.api, '/departments', (r) => r.name), opts(this.api, '/positions', (r) => r.title),
    ]);
    const canSalary = this.auth.can('compensation.manage');
    const fields: Field[] = [
      { name: 'firstName', label: 'Prénom', required: true }, { name: 'lastName', label: 'Nom', required: true },
      { name: 'hireDate', label: 'Date d\'embauche', type: 'date', required: true },
      { name: 'email', label: 'E-mail', type: 'email' }, { name: 'phone', label: 'Téléphone' },
      { name: 'establishmentId', label: 'Établissement', type: 'select', required: true, options: est },
      { name: 'departmentId', label: 'Département', type: 'select', required: true, options: dep },
      { name: 'positionId', label: 'Fonction', type: 'select', required: true, options: pos },
      { name: 'contractType', label: 'Type de contrat', type: 'select', options: [{ value: 'CDI', label: 'CDI' }, { value: 'CDD', label: 'CDD' }, { value: 'STAGE', label: 'Stage' }, { value: 'PRESTATION', label: 'Prestation' }] },
      { name: 'endDate', label: 'Fin de contrat (CDD)', type: 'date' },
      ...(canSalary ? [{ name: 'baseSalary', label: 'Salaire de base (FCFA)' } as Field] : []),
    ];
    const ok = await this.dialogs.form({
      title: 'Nouvel employé', submitLabel: 'Créer', fields,
      submit: (v) => this.api.post('/employees', {
        firstName: v['firstName'], lastName: v['lastName'], hireDate: v['hireDate'], email: v['email'], phone: v['phone'],
        assignment: { establishmentId: v['establishmentId'], departmentId: v['departmentId'], positionId: v['positionId'] },
        ...(v['contractType'] ? { contract: { contractType: v['contractType'], startDate: v['hireDate'], endDate: v['endDate'], status: 'ACTIVE' } } : {}),
        ...(v['baseSalary'] ? { initialSalary: { baseSalary: String(v['baseSalary']) } } : {}),
      }),
    });
    if (ok) { this.notify.ok('Employé créé'); this.table().reload(); }
  }
}

// ========== EN-03 : fiche employé (informations, contrats, documents, historique, rémunération) ==========
@Component({
  selector: 'app-employee-detail',
  imports: [PageHeader, State, Badge, DataTable, MatButtonModule, MatCardModule, MatTabsModule, RouterLink],
  template: `
    <app-state [loading]="loading()" [error]="error()">
      @if (e(); as e) {
        <app-page-header [title]="e.firstName + ' ' + e.lastName" [subtitle]="'Matricule ' + e.employeeNumber">
          <app-badge [value]="e.status" />
          @if (auth.can('employees.update') && !auth.isReadOnly()) {
            <button mat-stroked-button (click)="edit()">Modifier</button>
            <button mat-stroked-button (click)="changeStatus()">Changer le statut</button>
            @if (!e.hasPortalAccess && e.email && auth.can('employees.update')) { <button mat-stroked-button (click)="invite()">Créer l'accès employé</button> }
          }
          <a mat-button routerLink="/app/employees">Retour</a>
        </app-page-header>
        <mat-tab-group>
          <mat-tab label="Informations">
            <div class="grid">
              <mat-card><h3>Identité</h3><p>E-mail : {{ e.email ?? '—' }}</p><p>Téléphone : {{ e.phone ?? '—' }}</p><p>Adresse : {{ e.address ?? '—' }}</p><p>CNSS : {{ e.cnssNumber ?? '—' }}</p></mat-card>
              <mat-card><h3>Emploi</h3><p>Embauche : {{ dateFr(e.hireDate) }}</p><p>Département : {{ e.assignment?.department?.name ?? '—' }}</p><p>Fonction : {{ e.assignment?.position?.title ?? '—' }}</p><p>Établissement : {{ e.assignment?.establishment?.name ?? '—' }}</p><p>Accès employé : {{ e.hasPortalAccess ? 'Oui' : 'Non' }}</p>@if (e.exitDate) { <p>Sortie : {{ dateFr(e.exitDate) }}</p> }</mat-card>
            </div>
          </mat-tab>
          <mat-tab label="Contrats">
            <div class="pad">
              @if (auth.can('contracts.manage') && !auth.isReadOnly()) { <button mat-flat-button (click)="newContract()">Nouveau contrat</button> }
              <app-data-table #ct [url]="'/employees/' + id + '/contracts'" [columns]="contractCols" [searchable]="false" emptyText="Aucun contrat.">
                <ng-template #actions let-r>
                  @if (auth.can('contracts.manage') && r.status === 'ACTIVE' && !auth.isReadOnly()) {
                    <button mat-button (click)="terminate(r)">Terminer</button>
                  }
                </ng-template>
              </app-data-table>
            </div>
          </mat-tab>
          <mat-tab label="Documents">
            <div class="pad">
              @if (auth.can('documents.manage') && !auth.isReadOnly()) { <input #file type="file" hidden accept=".pdf,.png,.jpg,.jpeg" (change)="upload(file)" /><button mat-flat-button (click)="file.click()">Ajouter un document</button> }
              <app-data-table #dt [url]="'/employees/' + id + '/documents'" [columns]="docCols" emptyText="Aucun document.">
                <ng-template #actions let-r><button mat-button (click)="download(r)">Télécharger</button></ng-template>
              </app-data-table>
            </div>
          </mat-tab>
          @if (auth.can('employees.read')) {
            <mat-tab label="Historique"><div class="pad"><app-data-table [url]="'/employees/' + id + '/history'" [columns]="histCols" [searchable]="false" emptyText="Aucun événement." /></div></mat-tab>
          }
          @if (auth.can('compensation.read')) {
            <mat-tab label="Rémunération">
              <div class="pad">
                @if (auth.can('compensation.manage') && !auth.isReadOnly()) { <button mat-flat-button (click)="newSalary()">Nouvelle rémunération</button> }
                <app-data-table #st [url]="'/employees/' + id + '/salaries'" [columns]="salaryCols" [searchable]="false" emptyText="Aucune rémunération enregistrée." />
              </div>
            </mat-tab>
          }
        </mat-tab-group>
      }
    </app-state>`,
  styles: `.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; padding: 16px 0; } mat-card { padding: 16px; } h3 { margin-top: 0; } .pad { padding: 16px 0; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; } .pad app-data-table { width: 100%; }`,
})
export class EmployeeDetail {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly dateFr = dateFr;
  readonly e = signal<any>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  private readonly ct = viewChild<DataTable>('ct');
  private readonly dt = viewChild<DataTable>('dt');
  private readonly st = viewChild<DataTable>('st');
  readonly contractCols: Col[] = [
    { key: 'contractType', label: 'Type' }, { key: 'startDate', label: 'Début', type: 'date' }, { key: 'endDate', label: 'Fin', type: 'date' }, { key: 'effectiveStatus', label: 'Statut', type: 'badge' },
  ];
  readonly docCols: Col[] = [{ key: 'title', label: 'Titre' }, { key: 'category', label: 'Catégorie', type: 'label' }, { key: 'createdAt', label: 'Ajouté le', type: 'date' }, { key: 'isPublished', label: 'Visible employé', type: 'fn', fn: (r) => (r.isPublished ? 'Oui' : 'Non') }];
  readonly histCols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'eventType', label: 'Événement' }];
  readonly salaryCols: Col[] = [{ key: 'baseSalary', label: 'Salaire de base', type: 'money', align: 'right' }, { key: 'effectiveFrom', label: 'Depuis', type: 'date' }, { key: 'effectiveTo', label: 'Jusqu\'au', type: 'date' }, { key: 'reason', label: 'Motif' }];

  constructor() { this.load(); }
  load() { this.api.get<unknown>(`/employees/${this.id}`).subscribe({ next: (r) => { this.e.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }

  async edit() {
    const e = this.e();
    const ok = await this.dialogs.form({
      title: 'Modifier l\'employé',
      fields: [{ name: 'firstName', label: 'Prénom', value: e.firstName }, { name: 'lastName', label: 'Nom', value: e.lastName }, { name: 'email', label: 'E-mail', type: 'email', value: e.email }, { name: 'phone', label: 'Téléphone', value: e.phone }, { name: 'address', label: 'Adresse', value: e.address }, { name: 'cnssNumber', label: 'N° CNSS', value: e.cnssNumber }],
      submit: (v) => this.api.patch(`/employees/${this.id}`, v),
    });
    if (ok) { this.notify.ok('Dossier mis à jour'); this.load(); }
  }
  async changeStatus() {
    const ok = await this.dialogs.form({
      title: 'Changer le statut', intro: 'Une sortie clôture les contrats actifs et suspend l\'accès de l\'employé.',
      fields: [{ name: 'status', label: 'Nouveau statut', type: 'select', required: true, options: ['ACTIVE', 'SUSPENDED', 'NOTICE', 'EXITED'].map((s) => ({ value: s, label: label(s) })) }, { name: 'exitDate', label: 'Date de sortie (si sortie)', type: 'date' }, { name: 'reason', label: 'Motif', type: 'textarea' }],
      submit: (v) => this.api.post(`/employees/${this.id}/status`, v),
    });
    if (ok) { this.notify.ok('Statut mis à jour'); this.load(); }
  }
  async invite() {
    let result = { email: '', passwordCreated: true };
    let password = '';
    const ok = await this.dialogs.form({
      title: 'Accès à l\'espace employé', submitLabel: 'Créer l\'accès',
      intro: `Identifiant : ${this.e().email}. La personne devra changer ce mot de passe à sa première connexion.`,
      fields: [{ name: 'temporaryPassword', label: 'Mot de passe provisoire', required: true, value: temporaryPassword(), hint: '8 caractères minimum. Modifiable.' }],
      submit: (v) => { password = String(v['temporaryPassword']); return this.api.post<typeof result>(`/employees/${this.id}/account`, v).pipe(tap((r) => (result = r))); },
    });
    if (!ok) return;
    this.load();
    await this.dialogs.inform('Accès créé', result.passwordCreated
      ? `À transmettre — E-mail : ${result.email} · Mot de passe provisoire : ${password} (il ne sera plus affiché).`
      : `${result.email} avait déjà un compte dans l'entreprise : l'espace employé y est ajouté, son mot de passe ne change pas.`, 'J\'ai noté');
  }
  async newContract() {
    const ok = await this.dialogs.form({
      title: 'Nouveau contrat',
      fields: [{ name: 'contractType', label: 'Type', type: 'select', required: true, options: [{ value: 'CDI', label: 'CDI' }, { value: 'CDD', label: 'CDD' }, { value: 'STAGE', label: 'Stage' }, { value: 'PRESTATION', label: 'Prestation' }] }, { name: 'startDate', label: 'Début', type: 'date', required: true }, { name: 'endDate', label: 'Fin', type: 'date' }, { name: 'jobTitle', label: 'Intitulé du poste' }, { name: 'status', label: 'Activer immédiatement', type: 'checkbox' }],
      submit: (v) => this.api.post(`/employees/${this.id}/contracts`, { ...v, status: v['status'] ? 'ACTIVE' : 'DRAFT' }),
    });
    if (ok) { this.notify.ok('Contrat créé'); this.ct()?.reload(); }
  }
  async terminate(c: { id: string }) {
    const ok = await this.dialogs.form({ title: 'Terminer le contrat', fields: [{ name: 'endDate', label: 'Date de fin', type: 'date', required: true }, { name: 'reason', label: 'Motif', type: 'textarea' }], submit: (v) => this.api.post(`/contracts/${c.id}/terminate`, v) });
    if (ok) { this.notify.ok('Contrat terminé'); this.ct()?.reload(); }
  }
  async newSalary() {
    const ok = await this.dialogs.form({
      title: 'Nouvelle rémunération', intro: 'La nouvelle période d\'effet clôt la précédente ; l\'historique est conservé.',
      fields: [{ name: 'baseSalary', label: 'Salaire de base (FCFA)', required: true }, { name: 'effectiveFrom', label: 'Date d\'effet', type: 'date', required: true }, { name: 'reason', label: 'Motif' }],
      submit: (v) => this.api.post(`/employees/${this.id}/salaries`, { ...v, baseSalary: String(v['baseSalary']) }),
    });
    if (ok) { this.notify.ok('Rémunération enregistrée'); this.st()?.reload(); }
  }
  upload(input: HTMLInputElement) {
    const f = input.files?.[0]; if (!f) return;
    const form = new FormData(); form.append('file', f); form.append('category', 'OTHER'); form.append('title', f.name);
    this.api.upload(`/employees/${this.id}/documents`, form).subscribe({ next: () => { this.notify.ok('Document ajouté'); this.dt()?.reload(); input.value = ''; }, error: (e) => { this.notify.fail(e); input.value = ''; } });
  }
  download(d: { id: string }) { this.api.get<{ url: string }>(`/documents/${d.id}/download-url`).subscribe({ next: (r) => window.open(r.url, '_blank', 'noopener'), error: (e) => this.notify.fail(e) }); }
}

// ========== EN-04 : contrats (alertes d'expiration) ==========
@Component({
  selector: 'app-contracts',
  imports: [PageHeader, DataTable],
  template: `
    <app-page-header title="Contrats" subtitle="Suivi des contrats et des échéances" />
    <app-data-table url="/contracts" [filters]="filters" [columns]="cols" [searchable]="false" [clickable]="true" (rowClick)="open($event)" emptyText="Aucun contrat." />`,
})
export class Contracts {
  private readonly router = inject(Router);
  readonly filters: TableFilter[] = [
    enumFilter('status', 'Statut', ['DRAFT', 'ACTIVE', 'EXPIRED', 'TERMINATED']),
    { param: 'contractType', label: 'Type', options: ['CDI', 'CDD', 'STAGE', 'PRESTATION'].map((v) => ({ value: v, label: v })) },
    { param: 'expiringInDays', label: 'Échéance', options: [30, 60, 90].map((v) => ({ value: String(v), label: `Sous ${v} jours` })) },
  ];
  readonly cols: Col[] = [
    { key: 'emp', label: 'Employé', type: 'avatar', fn: (r) => `${r.employee.firstName} ${r.employee.lastName}`, sub: 'employee.employeeNumber' },
    { key: 'contractType', label: 'Type' }, { key: 'startDate', label: 'Début', type: 'date' }, { key: 'endDate', label: 'Fin', type: 'date' }, { key: 'effectiveStatus', label: 'Statut', type: 'badge' },
  ];
  open(r: { employeeId: string }) { void this.router.navigate(['/app/employees', r.employeeId]); }
}

// ========== EN-05 : organisation (établissements, départements, fonctions) ==========
@Component({
  selector: 'app-organization',
  imports: [PageHeader, DataTable, MatButtonModule, MatTabsModule],
  template: `
    <app-page-header title="Organisation" subtitle="Structure de l'entreprise" />
    <mat-tab-group>
      <mat-tab label="Établissements"><div class="pad">
        @if (canManage()) { <button mat-flat-button (click)="add('establishments')">Ajouter</button> }
        <app-data-table #e url="/establishments" [columns]="estCols">
          <ng-template #actions let-r>@if (canManage()) { <button mat-button (click)="toggle('establishments', r)">{{ r.isActive ? 'Désactiver' : 'Réactiver' }}</button> }</ng-template>
        </app-data-table></div></mat-tab>
      <mat-tab label="Départements"><div class="pad">
        @if (canManage()) { <button mat-flat-button (click)="add('departments')">Ajouter</button> }
        <app-data-table #d url="/departments" [columns]="depCols">
          <ng-template #actions let-r>@if (canManage()) { <button mat-button (click)="toggle('departments', r)">{{ r.isActive ? 'Désactiver' : 'Réactiver' }}</button> }</ng-template>
        </app-data-table></div></mat-tab>
      <mat-tab label="Fonctions"><div class="pad">
        @if (canManage()) { <button mat-flat-button (click)="add('positions')">Ajouter</button> }
        <app-data-table #p url="/positions" [columns]="posCols">
          <ng-template #actions let-r>@if (canManage()) { <button mat-button (click)="toggle('positions', r)">{{ r.isActive ? 'Désactiver' : 'Réactiver' }}</button> }</ng-template>
        </app-data-table></div></mat-tab>
    </mat-tab-group>`,
  styles: `.pad { padding: 16px 0; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; } .pad app-data-table { width: 100%; }`,
})
export class Organization {
  private readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly tEst = viewChild<DataTable>('e');
  private readonly tDep = viewChild<DataTable>('d');
  private readonly tPos = viewChild<DataTable>('p');
  private table(kind: string) { return kind === 'establishments' ? this.tEst() : kind === 'departments' ? this.tDep() : this.tPos(); }
  readonly canManage = () => this.auth.can('organization.manage') && !this.auth.isReadOnly();
  readonly active = (r: any) => (r.isActive ? 'Actif' : 'Inactif');
  readonly estCols: Col[] = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Nom' }, { key: 'address', label: 'Adresse' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: this.active }];
  readonly depCols: Col[] = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Nom' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: this.active }];
  readonly posCols: Col[] = [{ key: 'title', label: 'Intitulé' }, { key: 'category', label: 'Catégorie' }, { key: 'level', label: 'Niveau' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: this.active }];
  async add(kind: 'establishments' | 'departments' | 'positions') {
    const fields: Field[] = kind === 'positions'
      ? [{ name: 'title', label: 'Intitulé', required: true }, { name: 'category', label: 'Catégorie' }, { name: 'level', label: 'Niveau' }]
      : [{ name: 'name', label: 'Nom', required: true }, { name: 'code', label: 'Code (2-20 car.)', required: true }];
    const ok = await this.dialogs.form({ title: 'Ajouter', fields, submit: (v) => this.api.post(`/${kind}`, v) });
    if (ok) { this.notify.ok('Ajouté'); this.table(kind)?.reload(); }
  }
  async toggle(kind: 'establishments' | 'departments' | 'positions', r: { id: string; isActive: boolean }) {
    try { await firstValueFrom(this.api.patch(`/${kind}/${r.id}`, { isActive: !r.isActive })); this.notify.ok('Mis à jour'); this.table(kind)?.reload(); } catch (e) { this.notify.fail(e); }
  }
}

@Component({
  selector: 'app-corrections',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Demandes de correction" subtitle="Téléphone, e-mail, adresse et contact d'urgence uniquement" />
    <app-data-table #t url="/correction-requests" [columns]="cols" emptyText="Aucune demande en attente.">
      <ng-template #actions let-r>
        @if (r.status === 'PENDING' && !auth.isReadOnly()) { <button mat-button (click)="decide(r, true)">Approuver</button><button mat-button (click)="decide(r, false)">Refuser</button> }
      </ng-template>
    </app-data-table>`,
})
export class Corrections {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly fields: Record<string, string> = { phone: 'Téléphone', email: 'E-mail', address: 'Adresse', emergencyContact: 'Contact d\'urgence' };
  readonly cols: Col[] = [
    { key: 'emp', label: 'Employé', type: 'fn', fn: (r) => `${r.employee.firstName} ${r.employee.lastName}` },
    { key: 'field', label: 'Champ', type: 'fn', fn: (r) => this.fields[r.field] ?? r.field }, { key: 'proposedValue', label: 'Valeur proposée' },
    { key: 'status', label: 'Statut', type: 'badge' }, { key: 'createdAt', label: 'Demandée le', type: 'date' },
  ];
  async decide(r: { id: string }, approve: boolean) {
    const ok = await this.dialogs.form({
      title: approve ? 'Approuver la correction' : 'Refuser la correction', submitLabel: approve ? 'Approuver' : 'Refuser',
      fields: [{ name: 'note', label: approve ? 'Commentaire (facultatif)' : 'Motif (obligatoire)', type: 'textarea', required: !approve }],
      submit: (v) => this.api.post(`/correction-requests/${r.id}/${approve ? 'approve' : 'reject'}`, v),
    });
    if (ok) { this.notify.ok('Demande traitée'); this.table().reload(); }
  }
}
