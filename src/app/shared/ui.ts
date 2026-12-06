import { Component, computed, input } from '@angular/core';
import { badgeTone, label } from '../core/format';

// ========== Pastille de statut : libellé français + couleur (jamais la couleur seule : le texte est toujours présent) ==========
@Component({
  selector: 'app-badge',
  template: `<span class="badge" [class]="tone()">{{ text() }}</span>`,
  styles: `
    .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 12px; font-weight: 500; white-space: nowrap; }
    .ok { background: #e3f4e8; color: #14532d; }
    .warn { background: #fff3d6; color: #7a4b00; }
    .bad { background: #fde4e4; color: #8a1c1c; }
    .info { background: #e0e9ff; color: #1e3a8a; }
    .muted { background: #ececf1; color: #3f3f46; }
  `,
})
export class Badge {
  readonly value = input.required<string>();
  readonly text = computed(() => label(this.value()));
  readonly tone = computed(() => badgeTone(this.value()));
}

@Component({
  selector: 'app-page-header',
  template: `
    <div class="head">
      <div><h1>{{ title() }}</h1>@if (subtitle()) { <p>{{ subtitle() }}</p> }</div>
      <div class="actions"><ng-content /></div>
    </div>`,
  styles: `
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; }
    h1 { margin: 0; font: var(--mat-sys-headline-small); }
    p { margin: 4px 0 0; color: var(--mat-sys-on-surface-variant); }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}

@Component({
  selector: 'app-state',
  template: `
    @if (loading()) { <div class="box" role="status" aria-live="polite">Chargement…</div> }
    @else if (error()) { <div class="box err" role="alert">{{ error() }}</div> }
    @else if (empty()) { <div class="box">{{ emptyText() }}</div> }
    @else { <ng-content /> }`,
  styles: `.box { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant); } .err { color: #8a1c1c; }`,
})
export class State {
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly empty = input(false);
  readonly emptyText = input('Aucune donnée à afficher.');
}

@Component({
  selector: 'app-kpi',
  template: `<div class="kpi"><span class="v">{{ value() }}</span><span class="l">{{ label() }}</span></div>`,
  styles: `
    .kpi { background: var(--mat-sys-surface-container); border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 4px; min-width: 150px; }
    .v { font: var(--mat-sys-headline-small); }
    .l { color: var(--mat-sys-on-surface-variant); font-size: 13px; }
  `,
})
export class Kpi {
  readonly value = input.required<string | number>();
  readonly label = input.required<string>();
}
