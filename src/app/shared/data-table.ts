import { Component, TemplateRef, computed, contentChild, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { Api, Page, errorMessage } from '../core/api';
import { dateFr, dateTimeFr, fcfa, label } from '../core/format';
import { Badge, State } from './ui';

export interface Col {
  key: string; label: string;
  type?: 'text' | 'date' | 'datetime' | 'money' | 'badge' | 'label' | 'fn';
  fn?: (row: any) => string;
  align?: 'right';
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

// ========== Tableau réutilisable : pagination et recherche côté serveur, états chargement/vide/erreur ==========
@Component({
  selector: 'app-data-table',
  imports: [MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, FormsModule, Badge, State, NgTemplateOutlet],
  template: `
    @if (searchable()) {
      <mat-form-field appearance="outline" class="search" subscriptSizing="dynamic">
        <mat-label>Rechercher</mat-label>
        <input matInput [ngModel]="search()" (ngModelChange)="onSearch($event)" />
      </mat-form-field>
    }
    <app-state [loading]="loading()" [error]="error()" [empty]="!loading() && !error() && rows().length === 0" [emptyText]="emptyText()">
      <div class="scroll">
        <table mat-table [dataSource]="rows()">
          @for (c of columns(); track c.key) {
            <ng-container [matColumnDef]="c.key">
              <th mat-header-cell *matHeaderCellDef [class.right]="c.align === 'right'">{{ c.label }}</th>
              <td mat-cell *matCellDef="let r" [class.right]="c.align === 'right'">
                @switch (c.type) {
                  @case ('badge') { <app-badge [value]="val(r, c)" /> }
                  @default { {{ show(r, c) }} }
                }
              </td>
            </ng-container>
          }
          <ng-container matColumnDef="__actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let r" class="right">
              @if (actions(); as t) { <ng-container *ngTemplateOutlet="t; context: { $implicit: r }" /> }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="cols()"></tr>
          <tr mat-row *matRowDef="let r; columns: cols()" [class.clickable]="clickable()" (click)="rowClick.emit(r)"></tr>
        </table>
      </div>
      @if (paged()) {
        <mat-paginator [length]="total()" [pageSize]="pageSize()" [pageIndex]="page() - 1" [pageSizeOptions]="[10, 20, 50]" (page)="onPage($event)" />
      }
    </app-state>`,
  styles: `
    .search { width: min(360px, 100%); margin-bottom: 12px; }
    .scroll { overflow-x: auto; }
    table { width: 100%; }
    .right { text-align: right; }
    tr.clickable { cursor: pointer; }
    tr.clickable:hover { background: var(--mat-sys-surface-container-low); }
  `,
})
export class DataTable {
  private readonly api = inject(Api);
  readonly url = input.required<string>();
  readonly columns = input.required<Col[]>();
  readonly params = input<Record<string, unknown>>({});
  readonly searchable = input(true);
  readonly emptyText = input('Aucune donnée à afficher.');
  readonly clickable = input(false);
  readonly rowClick = output<Row>();
  readonly actions = contentChild<TemplateRef<unknown>>('actions');

  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly search = signal('');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly paged = signal(true);
  readonly cols = computed(() => [...this.columns().map((c) => c.key), ...(this.actions() ? ['__actions'] : [])]);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  constructor() {
    effect(() => {
      this.url(); this.params();
      untracked(() => { this.page.set(1); this.reload(); });
    });
  }

  onSearch(v: string) { this.search.set(v); clearTimeout(this.timer); this.timer = setTimeout(() => { this.page.set(1); this.reload(); }, 300); }
  onPage(e: PageEvent) { this.page.set(e.pageIndex + 1); this.pageSize.set(e.pageSize); this.reload(); }

  // ========== Anti-course : seule la réponse de la dernière requête est appliquée ==========
  reload() {
    const my = ++this.seq;
    this.loading.set(true); this.error.set(null);
    this.api.get<Page<Row> | Row[]>(this.url(), { ...this.params(), page: this.page(), pageSize: this.pageSize(), search: this.search() }).subscribe({
      next: (res) => {
        if (my !== this.seq) return;
        if (Array.isArray(res)) { this.paged.set(false); this.rows.set(res); this.total.set(res.length); }
        else { this.paged.set(true); this.rows.set(res.items); this.total.set(res.total); }
        this.loading.set(false);
      },
      error: (e) => { if (my !== this.seq) return; this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  val(r: Row, c: Col): string {
    if (c.type === 'fn' && c.fn) return c.fn(r);
    return String(c.key.split('.').reduce((o: Row, k) => o?.[k], r) ?? '');
  }
  show(r: Row, c: Col): string {
    const v = this.val(r, c);
    switch (c.type) {
      case 'date': return dateFr(v);
      case 'datetime': return dateTimeFr(v);
      case 'money': return fcfa(v);
      case 'label': return label(v);
      default: return v === '' ? '—' : v;
    }
  }
}
