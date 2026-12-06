import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Api, newKey, Page } from '../../core/api';
import { AuthStore } from '../../core/auth';
import { fcfa, label, monthLabel } from '../../core/format';
import { Col, DataTable, TableFilter, enumFilter } from '../../shared/data-table';
import { Dialogs } from '../../shared/dialog.service';
import { Notify } from '../../shared/notify';
import { PageHeader } from '../../shared/ui';

const METHODS = [{ value: 'BANK_TRANSFER', label: 'Virement' }, { value: 'MOBILE_MONEY', label: 'Mobile money' }, { value: 'CASH', label: 'Espèces' }, { value: 'CHEQUE', label: 'Chèque' }];

// ========== PA-07 / PA-08 : paiements (dus par période + historique) ==========
@Component({
  selector: 'app-payments',
  imports: [PageHeader, DataTable, MatButtonModule, MatFormFieldModule, MatSelectModule],
  template: `
    <app-page-header title="Paiements" subtitle="Net dû, payé et restant par employé ; paiements partiels autorisés" />
    <mat-form-field appearance="outline" subscriptSizing="dynamic" class="f">
      <mat-label>Période de paie</mat-label>
      <mat-select [value]="period()" (valueChange)="period.set($event)">
        <mat-option value="">Choisir une période…</mat-option>
        @for (p of periods(); track p.id) { <mat-option [value]="p.id">{{ monthLabel(p.year, p.month) }} — {{ label(p.status) }}</mat-option> }
      </mat-select>
    </mat-form-field>
    @if (period()) {
      <h2>Dû par employé</h2>
      <app-data-table #dues [url]="'/payroll/periods/' + period() + '/dues'" [columns]="dueCols" emptyText="Aucune paie approuvée pour cette période.">
        <ng-template #actions let-r>
          @if (auth.can('payments.create') && !auth.isReadOnly() && r.remaining !== '0') { <button mat-flat-button (click)="pay(r)">Payer</button> }
        </ng-template>
      </app-data-table>
    }
    <h2>Historique des paiements</h2>
    <app-data-table #hist url="/payments" [params]="{ periodId: period() }" [filters]="histFilters" [columns]="histCols" [searchable]="false" emptyText="Aucun paiement enregistré.">
      <ng-template #actions let-r>
        @if (auth.can('payments.create') && !auth.isReadOnly() && r.status === 'CONFIRMED' && !r.reversedPaymentId) { <button mat-button (click)="reverse(r)">Annuler</button> }
      </ng-template>
    </app-data-table>`,
  styles: `.f { width: 360px; max-width: 100%; margin-bottom: 12px; }`,
})
export class Payments {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly monthLabel = monthLabel; readonly label = label;
  readonly periods = signal<{ id: string; year: number; month: number; status: string }[]>([]);
  readonly period = signal('');
  private readonly dues = viewChild<DataTable>('dues');
  private readonly hist = viewChild<DataTable>('hist');
  readonly dueCols: Col[] = [
    { key: 'employee.employeeNumber', label: 'Matricule' }, { key: 'n', label: 'Employé', type: 'fn', fn: (r) => `${r.employee.lastName} ${r.employee.firstName}` },
    { key: 'net', label: 'Net dû', type: 'money', align: 'right' }, { key: 'paid', label: 'Payé', type: 'money', align: 'right' }, { key: 'remaining', label: 'Reste', type: 'money', align: 'right' }, { key: 'status', label: 'Statut', type: 'badge' },
  ];
  readonly histFilters: TableFilter[] = [enumFilter('status', 'Statut', ['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REVERSED']), enumFilter('method', 'Mode', ['CASH', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CHEQUE'])];
  readonly histCols: Col[] = [
    { key: 'paidAt', label: 'Date', type: 'date' }, { key: 'who', label: 'Bénéficiaire(s)', type: 'fn', fn: (r) => (r.allocations ?? []).map((a: any) => a.payroll?.employee ? `${a.payroll.employee.lastName} ${a.payroll.employee.firstName}` : '').filter(Boolean).join(', ') || (r.reversedPaymentId ? 'Contre-passation' : '—') },
    { key: 'amount', label: 'Montant', type: 'money', align: 'right' }, { key: 'method', label: 'Mode', type: 'label' }, { key: 'reference', label: 'Référence' }, { key: 'status', label: 'Statut', type: 'badge' },
  ];
  constructor() {
    const preset = inject(ActivatedRoute).snapshot.queryParamMap.get('period') ?? '';
    firstValueFrom(this.api.get<Page<any>>('/payroll/periods', { pageSize: 50 })).then((r) => { this.periods.set(r.items.filter((p) => ['APPROVED', 'PAYMENT_IN_PROGRESS', 'CLOSED'].includes(p.status))); this.period.set(preset); }).catch(() => undefined);
  }
  async pay(r: { payrollId: string; remaining: string; employee: { firstName: string; lastName: string } }) {
    const key = newKey();
    const ok = await this.dialogs.form({
      title: `Paiement — ${r.employee.firstName} ${r.employee.lastName}`, intro: `Reste à payer : ${fcfa(r.remaining)}. Un paiement partiel est possible.`,
      fields: [{ name: 'amount', label: 'Montant (FCFA)', required: true, value: String(r.remaining) }, { name: 'method', label: 'Mode de paiement', type: 'select', required: true, options: METHODS, value: 'BANK_TRANSFER' }, { name: 'reference', label: 'Référence (obligatoire hors espèces)' }, { name: 'paidAt', label: 'Date', type: 'date' }],
      submit: (v) => this.api.post('/payments', { method: v['method'], reference: v['reference'], paidAt: v['paidAt'], allocations: [{ payrollId: r.payrollId, amount: String(v['amount']) }] }, { 'Idempotency-Key': key }),
    });
    if (ok) { this.notify.ok('Paiement enregistré'); this.dues()?.reload(); this.hist()?.reload(); }
  }
  async reverse(r: { id: string }) {
    const ok = await this.dialogs.form({
      title: 'Annuler le paiement', intro: 'Le paiement est conservé et marqué annulé ; une contre-passation est tracée.',
      fields: [{ name: 'reason', label: 'Motif (obligatoire)', type: 'textarea', required: true }], submit: (v) => this.api.post(`/payments/${r.id}/reverse`, v),
    });
    if (ok) { this.notify.ok('Paiement annulé'); this.dues()?.reload(); this.hist()?.reload(); }
  }
}

// ========== Bulletins (côté gestion) ==========
@Component({
  selector: 'app-payslips',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Bulletins de paie" subtitle="Génération depuis la paie approuvée ; publication vers l'espace employé" />
    <app-data-table #t url="/payslips" [columns]="cols" [searchable]="false" emptyText="Aucun bulletin généré.">
      <ng-template #actions let-r>
        <button mat-button (click)="download(r)">Télécharger</button>
        @if (auth.can('payslips.manage') && !auth.isReadOnly() && !r.publishedAt && !r.supersededAt) { <button mat-flat-button (click)="publish(r)">Publier</button> }
      </ng-template>
    </app-data-table>`,
})
export class Payslips {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'number', label: 'Numéro' }, { key: 'version', label: 'Version' }, { key: 'generatedAt', label: 'Généré le', type: 'date' },
    { key: 'st', label: 'État', type: 'fn', fn: (r) => (r.supersededAt ? 'Remplacé' : r.publishedAt ? 'Publié' : 'Non publié') },
  ];
  download(r: { id: string }) { this.api.get<{ url: string }>(`/payslips/${r.id}/download-url`).subscribe({ next: (x) => window.open(x.url, '_blank', 'noopener'), error: (e) => this.notify.fail(e) }); }
  async publish(r: { id: string }) {
    try { await firstValueFrom(this.api.post(`/payslips/${r.id}/publish`)); this.notify.ok('Bulletin publié, l\'employé est notifié'); this.table().reload(); } catch (e) { this.notify.fail(e); }
  }
}
