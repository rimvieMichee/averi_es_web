import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { badgeTone, label } from '../core/format';

// ========== Pastille de statut : libellé français + couleur (jamais la couleur seule : le texte est toujours présent) ==========
@Component({
  selector: 'app-badge',
  template: `<span class="badge" [class]="tone()">{{ text() }}</span>`,
  styles: `
    .badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 11px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
    .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .ok { background: #dcfce7; color: #15803d; }
    .warn { background: #fef3c7; color: #b45309; }
    .bad { background: #fee2e2; color: #b91c1c; }
    .info { background: #e0e7ff; color: #4338ca; }
    .muted { background: #eef1f6; color: #475569; }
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
    .head { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -.02em; color: #0f172a; }
    p { margin: 4px 0 0; color: #64748b; }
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
  styles: `.box { padding: 40px; text-align: center; color: #94a3b8; animation: pulse 1.4s ease-in-out infinite; } .err { color: #b91c1c; animation: none; } @keyframes pulse { 50% { opacity: .5; } }`,
})
export class State {
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly empty = input(false);
  readonly emptyText = input('Aucune donnée à afficher.');
}

@Component({
  selector: 'app-kpi',
  imports: [MatIconModule],
  template: `<div class="kpi"><span class="ic"><mat-icon>{{ icon() }}</mat-icon></span><div><span class="v">{{ value() }}</span><span class="l">{{ label() }}</span></div></div>`,
  styles: `
    .kpi { background: #fff; border-radius: 18px; padding: 18px; display: flex; align-items: center; gap: 14px; min-width: 200px; box-shadow: 0 1px 2px rgba(15,23,42,.05), 0 8px 24px rgba(15,23,42,.04); transition: transform .2s, box-shadow .2s; animation: rise .4s ease both; }
    .kpi:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(79,70,229,.14); }
    .ic { width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center; background: #eef0ff; color: #4f46e5; flex: none; }
    div { display: flex; flex-direction: column; } .v { font-size: 22px; font-weight: 700; color: #0f172a; letter-spacing: -.01em; } .l { color: #64748b; font-size: 13px; }
    @keyframes rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  `,
})
export class Kpi {
  readonly value = input.required<string | number>();
  readonly label = input.required<string>();
  readonly icon = input('insights');
}
