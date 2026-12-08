import { Component, TemplateRef, computed, contentChild, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { Api, Page, errorMessage } from '../core/api';
import { dateFr, dateTimeFr, fcfa, label } from '../core/format';
import { Badge } from './ui';

export interface Col {
  key: string; label: string;
  type?: 'text' | 'date' | 'datetime' | 'money' | 'badge' | 'label' | 'fn' | 'avatar';
  fn?: (row: any) => string;
  align?: 'right';
  // ========== Tri côté serveur : valeur envoyée dans ?sort= (uniquement si l'API le gère) ==========
  sort?: string;
  // ========== Avatar : clé du sous-titre affiché sous le nom ==========
  sub?: string;
}
// ========== Filtre déroulant : le paramètre est transmis tel quel à l'API ==========
export interface TableFilter { param: string; label: string; options: { value: string; label: string }[] }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

const AVATAR_COLORS = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#475569'];
const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
const colorOf = (s: string) => AVATAR_COLORS[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

// ========== Libellés français du paginateur ==========
export class FrPaginatorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Lignes par page';
  override nextPageLabel = 'Page suivante';
  override previousPageLabel = 'Page précédente';
  override firstPageLabel = 'Première page';
  override lastPageLabel = 'Dernière page';
  override getRangeLabel = (page: number, size: number, len: number) => (len === 0 ? '0 résultat' : `${page * size + 1} – ${Math.min(len, (page + 1) * size)} sur ${len}`);
}

// ========== Tableau réutilisable : recherche, filtres, tri, pagination 10/20/30 côté serveur, états chargement/vide/erreur ==========
@Component({
  selector: 'app-data-table',
  imports: [MatTableModule, MatPaginatorModule, MatIconModule, FormsModule, Badge, NgTemplateOutlet],
  providers: [{ provide: MatPaginatorIntl, useClass: FrPaginatorIntl }],
  template: `
    <section class="card">
      @if (searchable() || filters().length) {
        <div class="toolbar">
          @if (searchable()) {
            <label class="search"><mat-icon>search</mat-icon>
              <input [ngModel]="search()" (ngModelChange)="onSearch($event)" placeholder="Rechercher…" aria-label="Rechercher" />
              @if (search()) { <button type="button" class="clear" (click)="onSearch('')" aria-label="Effacer la recherche"><mat-icon>close</mat-icon></button> }
            </label>
          }
          @for (f of filters(); track f.param) {
            <label class="sel" [class.on]="!!values()[f.param]">
              <span>{{ f.label }}</span>
              <select [ngModel]="values()[f.param] ?? ''" (ngModelChange)="onFilter(f.param, $event)" [attr.aria-label]="f.label">
                <option value="">Tous</option>
                @for (o of f.options; track o.value) { <option [value]="o.value">{{ o.label }}</option> }
              </select>
            </label>
          }
          @if (hasFilters()) { <button type="button" class="reset" (click)="resetFilters()"><mat-icon>filter_alt_off</mat-icon> Réinitialiser</button> }
          <span class="count">{{ total() }} résultat{{ total() > 1 ? 's' : '' }}</span>
        </div>
      }
      @if (error()) {
        <div class="state err" role="alert"><mat-icon>error_outline</mat-icon>{{ error() }}</div>
      } @else if (loading() && rows().length === 0) {
        <div class="skeleton" role="status" aria-live="polite" aria-label="Chargement">
          @for (i of [1, 2, 3, 4, 5]; track i) { <div class="sk"></div> }
        </div>
      } @else if (rows().length === 0) {
        <div class="state"><mat-icon>inbox</mat-icon>{{ emptyText() }}</div>
      } @else {
        <div class="scroll" [class.busy]="loading()">
          <table mat-table [dataSource]="rows()">
            @for (c of columns(); track c.key) {
              <ng-container [matColumnDef]="c.key">
                <th mat-header-cell *matHeaderCellDef [class.right]="c.align === 'right'" [class.sortable]="!!c.sort" (click)="c.sort && toggleSort(c.sort)">
                  {{ c.label }}@if (c.sort) { <mat-icon class="si">{{ sortKey() === c.sort ? (dir() === 'asc' ? 'arrow_upward' : 'arrow_downward') : 'unfold_more' }}</mat-icon> }
                </th>
                <td mat-cell *matCellDef="let r" [class.right]="c.align === 'right'">
                  @switch (c.type) {
                    @case ('badge') { <app-badge [value]="val(r, c)" /> }
                    @case ('avatar') {
                      <div class="person">
                        <span class="av" [style.background]="color(val(r, c))">{{ ini(val(r, c)) }}</span>
                        <span class="pn"><b>{{ val(r, c) }}</b>@if (c.sub) { <small>{{ sub(r, c) }}</small> }</span>
                      </div>
                    }
                    @case ('money') { <span class="money">{{ show(r, c) }}</span> }
                    @default { {{ show(r, c) }} }
                  }
                </td>
              </ng-container>
            }
            <ng-container matColumnDef="__actions">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let r" class="right" (click)="$event.stopPropagation()">
                @if (actions(); as t) { <ng-container *ngTemplateOutlet="t; context: { $implicit: r }" /> }
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="cols()"></tr>
            <tr mat-row *matRowDef="let r; columns: cols()" [class.clickable]="clickable()" (click)="rowClick.emit(r)"></tr>
          </table>
        </div>
        @if (paged()) {
          <mat-paginator [length]="total()" [pageSize]="pageSize()" [pageIndex]="page() - 1" [pageSizeOptions]="[10, 20, 30]" (page)="onPage($event)" />
        }
      }
    </section>`,
  styles: `
    :host { display: block; }
    .card { background: #fff; border-radius: 18px; box-shadow: 0 1px 2px rgba(15, 23, 42, .05), 0 8px 24px rgba(15, 23, 42, .04); overflow: hidden; animation: rise .4s ease both; }
    .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1px solid #eef1f6; font-size: 13px; }
    .search { display: flex; align-items: center; gap: 8px; background: #fff; border: 1px solid #e6e9f2; border-radius: 9px; padding: 0 10px; height: 34px; width: min(260px, 100%); transition: box-shadow .2s, border-color .2s; }
    .search:focus-within { border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79, 70, 229, .12); }
    .search > mat-icon { color: #94a3b8; font-size: 17px; width: 17px; height: 17px; flex: none; } .search input { border: 0; outline: 0; background: transparent; flex: 1; font: inherit; font-size: 13px; color: #0f172a; min-width: 0; }
    .clear { border: 0; background: transparent; cursor: pointer; display: grid; place-items: center; padding: 0; color: #94a3b8; } .clear mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .sel { display: flex; align-items: center; gap: 4px; background: #fff; border: 1px solid #e6e9f2; border-radius: 9px; padding: 0 4px 0 10px; height: 34px; font-size: 13px; color: #64748b; transition: background .2s; }
    .sel.on { background: #eef0ff; color: #4f46e5; } .sel select { border: 0; background: transparent; font: inherit; color: #0f172a; font-size: 13px; height: 30px; outline: 0; cursor: pointer; max-width: 170px; }
    .reset { border: 0; background: transparent; color: #4f46e5; font: inherit; font-size: 13px; cursor: pointer; display: flex; align-items: center; gap: 4px; border-radius: 10px; padding: 8px; } .reset:hover { background: #eef0ff; } .reset mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .count { margin-left: auto; color: #94a3b8; font-size: 13px; }
    .scroll { overflow-x: auto; transition: opacity .2s; } .scroll.busy { opacity: .55; pointer-events: none; }
    table { width: 100%; background: transparent; }
    th.mat-mdc-header-cell { background: #f8fafc; color: #64748b; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; border-bottom: 1px solid #eef1f6; white-space: nowrap; }
    th.sortable { cursor: pointer; user-select: none; } th.sortable:hover { color: #4f46e5; } .si { font-size: 15px; width: 15px; height: 15px; vertical-align: -3px; margin-left: 2px; opacity: .7; }
    td.mat-mdc-cell { color: #1e293b; border-bottom: 1px solid #f1f4f9; }
    tr.mat-mdc-row { transition: background .15s; animation: rise .35s ease both; } tr.mat-mdc-row:last-child td { border-bottom: 0; }
    tr.clickable { cursor: pointer; } tr.mat-mdc-row:hover { background: #f6f7ff; }
    .right { text-align: right; } .money { font-variant-numeric: tabular-nums; font-weight: 500; }
    .person { display: flex; align-items: center; gap: 12px; padding: 6px 0; }
    .av { width: 38px; height: 38px; border-radius: 12px; color: #fff; display: grid; place-items: center; font-weight: 600; font-size: 13px; flex: none; }
    .pn { display: flex; flex-direction: column; line-height: 1.25; } .pn small { color: #94a3b8; }
    .state { padding: 56px 16px; text-align: center; color: #94a3b8; display: flex; flex-direction: column; align-items: center; gap: 8px; } .state mat-icon { font-size: 40px; width: 40px; height: 40px; color: #cbd5e1; } .state.err { color: #b91c1c; } .state.err mat-icon { color: #f87171; }
    .skeleton { padding: 16px 18px; display: grid; gap: 12px; } .sk { height: 44px; border-radius: 10px; background: linear-gradient(90deg, #f1f4f9 25%, #e6ebf3 37%, #f1f4f9 63%); background-size: 400% 100%; animation: shimmer 1.3s ease infinite; }
    mat-paginator { border-top: 1px solid #eef1f6; }
    @keyframes shimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  `,
})
export class DataTable {
  private readonly api = inject(Api);
  readonly url = input.required<string>();
  readonly columns = input.required<Col[]>();
  readonly params = input<Record<string, unknown>>({});
  readonly filters = input<TableFilter[]>([]);
  readonly searchable = input(true);
  readonly emptyText = input('Aucune donnée à afficher.');
  readonly clickable = input(false);
  readonly rowClick = output<Row>();
  readonly actions = contentChild<TemplateRef<unknown>>('actions');

  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly search = signal('');
  readonly values = signal<Record<string, string>>({});
  readonly sortKey = signal('');
  readonly dir = signal<'asc' | 'desc'>('asc');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly paged = signal(true);
  readonly hasFilters = computed(() => Object.values(this.values()).some(Boolean) || !!this.search());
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
  onFilter(param: string, v: string) { this.values.update((o) => ({ ...o, [param]: v })); this.page.set(1); this.reload(); }
  resetFilters() { this.values.set({}); this.search.set(''); this.page.set(1); this.reload(); }
  toggleSort(key: string) { if (this.sortKey() === key) this.dir.set(this.dir() === 'asc' ? 'desc' : 'asc'); else { this.sortKey.set(key); this.dir.set('asc'); } this.page.set(1); this.reload(); }
  onPage(e: PageEvent) { this.page.set(e.pageIndex + 1); this.pageSize.set(e.pageSize); this.reload(); }

  // ========== Anti-course : seule la réponse de la dernière requête est appliquée ==========
  reload() {
    const my = ++this.seq;
    this.loading.set(true); this.error.set(null);
    const extra: Record<string, unknown> = { ...this.params(), ...Object.fromEntries(Object.entries(this.values()).filter(([, v]) => v)) };
    if (this.sortKey()) { extra['sort'] = this.sortKey(); extra['dir'] = this.dir(); }
    this.api.get<Page<Row> | Row[]>(this.url(), { ...extra, page: this.page(), pageSize: this.pageSize(), search: this.search() }).subscribe({
      next: (res) => {
        if (my !== this.seq) return;
        if (Array.isArray(res)) { this.paged.set(false); this.rows.set(res); this.total.set(res.length); }
        else { this.paged.set(true); this.rows.set(res.items); this.total.set(res.total); }
        this.loading.set(false);
      },
      error: (e) => { if (my !== this.seq) return; this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  ini = initials; color = colorOf;
  get(r: Row, key: string) { return key.split('.').reduce((o: Row, k) => o?.[k], r); }
  val(r: Row, c: Col): string {
    if (c.type === 'fn' && c.fn) return c.fn(r);
    if (c.type === 'avatar' && c.fn) return c.fn(r);
    return String(this.get(r, c.key) ?? '');
  }
  sub(r: Row, c: Col): string { return String(this.get(r, c.sub!) ?? ''); }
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

// ========== Aide : fabrique un filtre à partir de codes d'énumération (libellés français automatiques) ==========
export const enumFilter = (param: string, lbl: string, values: string[]): TableFilter => ({ param, label: lbl, options: values.map((v) => ({ value: v, label: label(v) })) });
