import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { AuthStore } from '../../core/auth';
import { dateFr, fcfa, label, monthLabel } from '../../core/format';
import { Col, DataTable, TableFilter, enumFilter } from '../../shared/data-table';
import { Dialogs } from '../../shared/dialog.service';
import { Notify } from '../../shared/notify';
import { Badge, Kpi, PageHeader, State } from '../../shared/ui';

// ========== PA-01 : liste des périodes de paie ==========
@Component({
  selector: 'app-payroll-list',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Paie" subtitle="Périodes de paie et workflow d'approbation">
      @if (auth.can('payroll.calculate') && !auth.isReadOnly()) { <button mat-flat-button (click)="create()">Nouvelle période</button> }
    </app-page-header>
    <app-data-table url="/payroll/periods" [filters]="filters" [columns]="cols" [searchable]="false" [clickable]="true" (rowClick)="open($event)" emptyText="Aucune période de paie." />`,
})
export class PayrollList {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly router = inject(Router);
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['DRAFT', 'NEEDS_REVIEW', 'SUBMITTED', 'REJECTED', 'APPROVED', 'PAYMENT_IN_PROGRESS', 'CLOSED'])];
  readonly cols: Col[] = [
    { key: 'p', label: 'Période', type: 'fn', fn: (r) => monthLabel(r.year, r.month) }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'ruleVersion.code', label: 'Règles' }, { key: 'rv', label: 'Nature', type: 'fn', fn: (r) => (r.ruleVersion?.isDemo ? 'Démonstration' : 'Validées') }, { key: 'createdAt', label: 'Créée le', type: 'date' },
  ];
  open(r: { id: string }) { void this.router.navigate(['/app/payroll', r.id]); }
  async create() {
    const now = new Date();
    const ok = await this.dialogs.form({
      title: 'Nouvelle période de paie', submitLabel: 'Créer',
      fields: [{ name: 'year', label: 'Année', type: 'number', required: true, value: now.getFullYear() }, { name: 'month', label: 'Mois (1-12)', type: 'number', required: true, value: now.getMonth() + 1 }],
      submit: (v) => this.api.post<{ id: string }>('/payroll/periods', v),
    });
    if (ok) location.reload();
  }
}

// ========== PA-02..PA-06 : détail d'une période (résultats, anomalies, workflow, bulletins) ==========
@Component({
  selector: 'app-payroll-detail',
  imports: [PageHeader, State, Badge, Kpi, DataTable, MatButtonModule, MatCardModule, RouterLink],
  template: `
    <app-state [loading]="loading()" [error]="error()">
      @if (p(); as p) {
        <app-page-header [title]="'Paie — ' + monthLabel(p.year, p.month)" [subtitle]="'Règles : ' + p.ruleVersion.code + ' v' + p.ruleVersion.version">
          <app-badge [value]="p.status" />
          <a mat-button routerLink="/app/payroll">Retour</a>
        </app-page-header>
        @if (p.ruleVersion.isDemo) { <div class="demo" role="note">RÈGLES DE DÉMONSTRATION FICTIVES : ces résultats n'ont aucune valeur légale.</div> }
        <div class="kpis">
          <app-kpi [value]="p.totals.headcount" label="Employés" icon="groups" />
          <app-kpi [value]="fcfa(p.totals.gross)" label="Brut total" icon="payments" />
          <app-kpi [value]="fcfa(p.totals.deductions)" label="Retenues" icon="remove_circle_outline" />
          <app-kpi [value]="fcfa(p.totals.net)" label="Net à payer" icon="savings" />
          <app-kpi [value]="fcfa(p.totals.employerCost)" label="Coût employeur" icon="business_center" />
          <app-kpi [value]="p.totals.blockingAnomalies" label="Anomalies bloquantes" icon="report" />
          <app-kpi [value]="p.totals.warnings" label="Avertissements" icon="warning_amber" />
        </div>
        @if (!auth.isReadOnly()) {
          <div class="actions">
            @if (auth.can('payroll.calculate') && ['DRAFT', 'NEEDS_REVIEW', 'REJECTED'].includes(p.status)) { <button mat-flat-button (click)="calculate()" [disabled]="busy()">{{ p.status === 'DRAFT' ? 'Calculer' : 'Recalculer' }}</button> }
            @if (auth.can('payroll.calculate') && ['DRAFT', 'NEEDS_REVIEW', 'REJECTED'].includes(p.status)) { <button mat-stroked-button (click)="variables()">Variables du mois</button> }
            @if (auth.can('payroll.submit') && p.status === 'NEEDS_REVIEW') { <button mat-flat-button (click)="act('submit', 'Soumettre à approbation')" [disabled]="busy() || p.totals.blockingAnomalies > 0">Soumettre à approbation</button> }
            @if (auth.can('payroll.approve') && p.status === 'SUBMITTED') {
              <button mat-flat-button (click)="act('approve', 'Approuver la paie', true)">Approuver</button>
              <button mat-stroked-button (click)="reject()">Rejeter</button>
            }
            @if (auth.can('payroll.close') && p.status === 'PAYMENT_IN_PROGRESS') { <button mat-flat-button (click)="act('close', 'Clôturer la période')">Clôturer</button> }
            @if (auth.can('payroll.calculate') && ['DRAFT', 'NEEDS_REVIEW', 'REJECTED'].includes(p.status)) { <button mat-button (click)="act('cancel', 'Annuler la période')">Annuler</button> }
            @if (auth.can('payments.create') && ['APPROVED', 'PAYMENT_IN_PROGRESS'].includes(p.status)) { <a mat-flat-button [routerLink]="['/app/payments']" [queryParams]="{ period: p.id }">Payer</a> }
            @if (auth.can('reports.read', 'payroll.read')) { <button mat-stroked-button (click)="csv()">Exporter (CSV)</button> }
          </div>
        }
        @if (p.approvals?.length) {
          <h3>Décisions</h3>
          @for (a of p.approvals; track a.id) { <p class="muted">{{ label(a.decision) }} le {{ dateFr(a.createdAt) }}{{ a.comment ? ' — ' + a.comment : '' }}</p> }
        }
        <h2>Résultats par employé</h2>
        <app-data-table #t [url]="'/payroll/periods/' + p.id + '/results'" [columns]="cols" [clickable]="true" (rowClick)="detail($event)" emptyText="Aucun résultat : lancez le calcul.">
          <ng-template #actions let-r>
            @if (auth.can('payslips.manage') && ['APPROVED', 'PARTIALLY_PAID', 'PAID'].includes(r.status)) { <button mat-button (click)="$event.stopPropagation(); payslip(r)">Bulletin</button> }
          </ng-template>
        </app-data-table>
      }
    </app-state>`,
  styles: `.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-bottom: 16px; } .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; } .demo { background: #fde4e4; color: #8a1c1c; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; font-weight: 500; } .muted { color: var(--mat-sys-on-surface-variant); }`,
})
export class PayrollDetail {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly label = label; readonly monthLabel = monthLabel;
  readonly p = signal<any>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly busy = signal(false);
  private readonly table = viewChild<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'employee.employeeNumber', label: 'Matricule' }, { key: 'n', label: 'Employé', type: 'fn', fn: (r) => `${r.employee.lastName} ${r.employee.firstName}` },
    { key: 'gross', label: 'Brut', type: 'money', align: 'right' }, { key: 'deductions', label: 'Retenues', type: 'money', align: 'right' }, { key: 'net', label: 'Net', type: 'money', align: 'right' },
    { key: 'paid', label: 'Payé', type: 'money', align: 'right' }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'a', label: 'Anomalies', type: 'fn', fn: (r) => (r.blocking ? `${r.blocking} bloquante(s)` : r.warnings ? `${r.warnings} avert.` : '—') },
  ];
  constructor() { this.load(); }
  load() { this.api.get<unknown>(`/payroll/periods/${this.id}`).subscribe({ next: (r) => { this.p.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
  private refresh() { this.load(); this.table()?.reload(); }

  async calculate() {
    this.busy.set(true);
    try { await firstValueFrom(this.api.post(`/payroll/periods/${this.id}/calculate`)); this.notify.ok('Calcul terminé'); this.refresh(); } catch (e) { this.notify.fail(e); } finally { this.busy.set(false); }
  }
  async act(action: string, title: string, comment = false) {
    if (comment) {
      const ok = await this.dialogs.form({ title, submitLabel: 'Confirmer', intro: 'Vous ne pouvez pas approuver une paie que vous avez préparée.', fields: [{ name: 'comment', label: 'Commentaire (facultatif)', type: 'textarea' }], submit: (v) => this.api.post(`/payroll/periods/${this.id}/${action}`, v) });
      if (ok) { this.notify.ok('Décision enregistrée'); this.refresh(); }
      return;
    }
    if (!(await this.dialogs.confirm(title, 'Cette action est tracée dans le journal d\'audit.'))) return;
    try { await firstValueFrom(this.api.post(`/payroll/periods/${this.id}/${action}`)); this.notify.ok('Action effectuée'); this.refresh(); } catch (e) { this.notify.fail(e); }
  }
  async reject() {
    const ok = await this.dialogs.form({ title: 'Rejeter la paie', submitLabel: 'Rejeter', fields: [{ name: 'comment', label: 'Motif du rejet (obligatoire)', type: 'textarea', required: true }], submit: (v) => this.api.post(`/payroll/periods/${this.id}/reject`, v) });
    if (ok) { this.notify.ok('Paie rejetée, le préparateur est notifié'); this.refresh(); }
  }
  async variables() {
    const [comps, pop, current] = await Promise.all([
      firstValueFrom(this.api.get<any[]>('/salary-components')),
      firstValueFrom(this.api.get<any[]>(`/payroll/periods/${this.id}/population`)),
      firstValueFrom(this.api.get<any[]>(`/payroll/periods/${this.id}/variables`)),
    ]);
    const vars = comps.filter((c) => c.nature === 'VARIABLE' && c.isActive);
    if (vars.length === 0) { this.notify.fail({ error: { message: 'Aucun élément de paie variable défini.' } }); return; }
    const ok = await this.dialogs.form({
      title: 'Ajouter une variable du mois', intro: `${current.length} variable(s) déjà saisie(s) (conservées).`,
      fields: [
        { name: 'employeeId', label: 'Employé', type: 'select', required: true, options: pop.map((e) => ({ value: e.id, label: `${e.employeeNumber} — ${e.lastName} ${e.firstName}` })) },
        { name: 'componentId', label: 'Élément', type: 'select', required: true, options: vars.map((c) => ({ value: c.id, label: c.label })) },
        { name: 'amount', label: 'Montant (FCFA)', required: true }, { name: 'note', label: 'Note' },
      ],
      submit: (v) => {
        const keep = current.filter((c) => !(c.employeeId === v['employeeId'] && c.componentId === v['componentId'])).map((c) => ({ employeeId: c.employeeId, componentId: c.componentId, amount: String(c.amount), note: c.note ?? undefined }));
        return this.api.put(`/payroll/periods/${this.id}/variables`, { items: [...keep, { employeeId: v['employeeId'], componentId: v['componentId'], amount: String(v['amount']), note: v['note'] }] });
      },
    });
    if (ok) this.notify.ok('Variable enregistrée : relancez le calcul');
  }
  detail(r: { id: string }) { this.dialog.open(ResultDialog, { data: { periodId: this.id, payrollId: r.id }, width: '720px', maxWidth: '95vw' }); }
  async payslip(r: { id: string }) {
    try { const s = await firstValueFrom(this.api.post<{ number: string }>(`/payroll/payrolls/${r.id}/payslips`)); this.notify.ok(`Bulletin ${s.number} généré (non publié)`); } catch (e) { this.notify.fail(e); }
  }
  csv() { this.api.csv(`/reports/payroll/${this.id}.csv`).subscribe({ next: (b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'paie.csv'; a.click(); URL.revokeObjectURL(a.href); }, error: (e) => this.notify.fail(e) }); }
}

// ========== PA-04 : détail d'un résultat, chaque ligne explicable ==========
@Component({
  selector: 'app-result-dialog',
  imports: [MatDialogModule, MatButtonModule, MatTableModule, State, Badge],
  template: `
    <h2 mat-dialog-title>Détail du calcul</h2>
    <mat-dialog-content>
      <app-state [loading]="!r() && !error()" [error]="error()">
        @if (r(); as r) {
          <p>{{ r.preview ? 'Aperçu non définitif · ' : '' }}Règles {{ r.ruleVersion?.code }} v{{ r.ruleVersion?.version }}{{ r.ruleVersion?.isDemo ? ' (DÉMONSTRATION fictive)' : '' }} · calcul n°{{ r.calculationVersion }}</p>
          <table mat-table [dataSource]="r.items">
            <ng-container matColumnDef="l"><th mat-header-cell *matHeaderCellDef>Ligne</th><td mat-cell *matCellDef="let i">{{ i.labelSnapshot }}</td></ng-container>
            <ng-container matColumnDef="b"><th mat-header-cell *matHeaderCellDef>Base</th><td mat-cell *matCellDef="let i">{{ fcfa(i.baseAmount) }}</td></ng-container>
            <ng-container matColumnDef="t"><th mat-header-cell *matHeaderCellDef>Taux</th><td mat-cell *matCellDef="let i">{{ i.rateSnapshot ? (i.rateSnapshot * 100) + ' %' : '' }}</td></ng-container>
            <ng-container matColumnDef="a"><th mat-header-cell *matHeaderCellDef>Montant</th><td mat-cell *matCellDef="let i">{{ fcfa(i.amount) }}</td></ng-container>
            <tr mat-header-row *matHeaderRowDef="cols"></tr><tr mat-row *matRowDef="let i; columns: cols"></tr>
          </table>
          <p><strong>Brut {{ fcfa(r.grossAmount) }} · Retenues {{ fcfa(r.deductions) }} · Net {{ fcfa(r.netAmount) }}</strong></p>
          @if (r.anomalies?.length) {
            <h4>Anomalies</h4>
            @for (a of r.anomalies; track $index) { <p><app-badge [value]="a.severity === 'BLOCKING' ? 'REJECTED' : 'PENDING'" /> {{ a.message }}</p> }
          }
        }
      </app-state>
    </mat-dialog-content>
    <mat-dialog-actions align="end"><button mat-button mat-dialog-close>Fermer</button></mat-dialog-actions>`,
})
export class ResultDialog {
  private readonly api = inject(Api);
  private readonly data = inject<{ periodId: string; payrollId: string }>(MAT_DIALOG_DATA);
  readonly fcfa = fcfa;
  readonly cols = ['l', 'b', 't', 'a'];
  readonly r = signal<any>(null); readonly error = signal<string | null>(null);
  constructor() { this.api.get<unknown>(`/payroll/periods/${this.data.periodId}/results/${this.data.payrollId}`).subscribe({ next: (x) => this.r.set(x), error: (e) => this.error.set(errorMessage(e)) }); }
}
