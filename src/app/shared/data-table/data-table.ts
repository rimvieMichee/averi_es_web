import { Component, TemplateRef, computed, contentChild, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { Api, Page, errorMessage } from '../../core/api';
import { dateFr, dateTimeFr, fcfa, label } from '../../core/format';
import { Badge } from '../badge/badge';
import { Col, TableFilter, AVATAR_COLORS, FrPaginatorIntl } from '../data-table.shared';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

const colorOf = (s: string) => AVATAR_COLORS[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

// ========== Tableau réutilisable : recherche, filtres, tri, pagination 10/20/30 côté serveur, états chargement/vide/erreur ==========
@Component({
  selector: 'app-data-table',
  imports: [MatTableModule, MatPaginatorModule, MatIconModule, FormsModule, Badge, NgTemplateOutlet],
  providers: [{ provide: MatPaginatorIntl, useClass: FrPaginatorIntl }],
  templateUrl: './data-table.html',
  styleUrl: './data-table.scss',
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
