import { Component, computed, input } from '@angular/core';

const PALETTE = ['#2563eb', '#16a34a', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#64748b'];

// ========== Courbe d'évolution (SVG pur, sans dépendance) : [{ label, value }] ==========
@Component({
  selector: 'app-line-chart',
  template: `
    <svg viewBox="0 0 600 220" role="img" [attr.aria-label]="title()" preserveAspectRatio="none">
      @for (g of grid(); track g.y) {
        <line [attr.x1]="40" [attr.x2]="590" [attr.y1]="g.y" [attr.y2]="g.y" stroke="#e5eaf3" />
        <text x="34" [attr.y]="g.y + 4" text-anchor="end" class="t">{{ g.v }}</text>
      }
      <path [attr.d]="area()" fill="url(#g)" />
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2563eb" stop-opacity=".25" /><stop offset="1" stop-color="#2563eb" stop-opacity="0" /></linearGradient></defs>
      <path [attr.d]="line()" fill="none" stroke="#2563eb" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
      @for (p of pts(); track p.x) {
        <circle [attr.cx]="p.x" [attr.cy]="p.y" r="4" fill="#fff" stroke="#2563eb" stroke-width="2"><title>{{ p.label }} : {{ p.value }}</title></circle>
        <text [attr.x]="p.x" y="212" text-anchor="middle" class="t">{{ p.label }}</text>
      }
    </svg>`,
  styles: `svg { width: 100%; height: 220px; display: block; } .t { font-size: 11px; fill: #64748b; }`,
})
export class LineChart {
  readonly data = input.required<{ label: string; value: number }[]>();
  readonly title = input('Évolution');
  private readonly max = computed(() => { const m = Math.max(1, ...this.data().map((d) => d.value)); return Math.ceil(m / 4) * 4 || 4; });
  readonly pts = computed(() => this.data().map((d, i, a) => ({ ...d, x: 50 + (i * 530) / Math.max(1, a.length - 1), y: 180 - (d.value / this.max()) * 160 })));
  readonly line = computed(() => this.pts().map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' '));
  readonly area = computed(() => { const p = this.pts(); return p.length ? `${this.line()} L${p[p.length - 1].x},180 L${p[0].x},180 Z` : ''; });
  readonly grid = computed(() => [0, 1, 2, 3, 4].map((i) => ({ y: 180 - i * 40, v: Math.round((this.max() / 4) * i) })));
}

// ========== Anneau de répartition avec légende : [{ name, count }] ==========
@Component({
  selector: 'app-donut',
  template: `
    <div class="d">
      <svg viewBox="0 0 120 120" role="img" [attr.aria-label]="title()">
        <circle cx="60" cy="60" r="44" fill="none" stroke="#eef2f9" stroke-width="18" />
        @for (s of slices(); track s.name) {
          <circle cx="60" cy="60" r="44" fill="none" [attr.stroke]="s.color" stroke-width="18" [attr.stroke-dasharray]="s.dash" [attr.stroke-dashoffset]="s.offset" transform="rotate(-90 60 60)"><title>{{ s.name }} : {{ s.count }}</title></circle>
        }
        <text x="60" y="58" text-anchor="middle" class="n">{{ total() }}</text>
        <text x="60" y="74" text-anchor="middle" class="s">{{ centerLabel() }}</text>
      </svg>
      <ul>@for (s of slices(); track s.name) { <li><i [style.background]="s.color"></i>{{ s.name }}<b>{{ s.count }}</b></li> }</ul>
    </div>`,
  styles: `
    .d { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; } svg { width: 150px; height: 150px; flex: none; }
    .n { font-size: 24px; font-weight: 700; fill: #0f1d3a; } .s { font-size: 9px; fill: #64748b; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 13px; flex: 1; min-width: 140px; }
    li { display: flex; align-items: center; gap: 8px; } li b { margin-left: auto; } i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
  `,
})
export class Donut {
  readonly data = input.required<{ name: string; count: number }[]>();
  readonly title = input('Répartition');
  readonly centerLabel = input('employés');
  readonly total = computed(() => this.data().reduce((n, d) => n + d.count, 0));
  readonly slices = computed(() => {
    const c = 2 * Math.PI * 44; let acc = 0; const t = this.total() || 1;
    return this.data().map((d, i) => { const len = (d.count / t) * c; const s = { ...d, color: PALETTE[i % PALETTE.length], dash: `${len} ${c - len}`, offset: -acc }; acc += len; return s; });
  });
}

// ========== Histogramme : [{ label, value }] avec infobulle ==========
@Component({
  selector: 'app-bar-chart',
  template: `
    <svg viewBox="0 0 600 220" role="img" [attr.aria-label]="title()" preserveAspectRatio="none">
      @for (b of bars(); track b.x) {
        <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" rx="6" fill="#2563eb"><title>{{ b.label }} : {{ b.text }}</title></rect>
        <text [attr.x]="b.x + b.w / 2" y="212" text-anchor="middle" class="t">{{ b.label }}</text>
      }
    </svg>`,
  styles: `svg { width: 100%; height: 220px; display: block; } .t { font-size: 11px; fill: #64748b; }`,
})
export class BarChart {
  readonly data = input.required<{ label: string; value: number }[]>();
  readonly title = input('Histogramme');
  readonly bars = computed(() => {
    const d = this.data(); const max = Math.max(1, ...d.map((x) => x.value)); const slot = 570 / Math.max(1, d.length); const w = Math.min(46, slot * 0.6);
    return d.map((x, i) => ({ ...x, x: 15 + i * slot + (slot - w) / 2, w, h: Math.max(2, (x.value / max) * 170), y: 190 - Math.max(2, (x.value / max) * 170), text: new Intl.NumberFormat('fr-FR').format(x.value) + ' FCFA' }));
  });
}
