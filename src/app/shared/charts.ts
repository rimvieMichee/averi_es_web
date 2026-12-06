import { Component, ElementRef, OnDestroy, afterNextRender, computed, effect, input, viewChild } from '@angular/core';
import * as echarts from 'echarts/core';
import { BarChart as EBar, LineChart as ELine, PieChart as EPie } from 'echarts/charts';
import { GridComponent, LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([EBar, ELine, EPie, GridComponent, TooltipComponent, LegendComponent, TitleComponent, CanvasRenderer]);

const PALETTE = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#64748b'];
const TEXT = '#64748b';
const fr = new Intl.NumberFormat('fr-FR');

// ========== Conteneur ECharts réutilisable : animation, redimensionnement automatique, accessibilité ==========
@Component({
  selector: 'app-echart',
  template: `<div #host class="host" role="img" [attr.aria-label]="label()"></div>`,
  styles: `:host { display: block; } .host { width: 100%; height: 100%; min-height: 120px; }`,
  host: { '[style.height.px]': 'height()' },
})
export class EChart implements OnDestroy {
  readonly option = input.required<echarts.EChartsCoreOption>();
  readonly height = input(260);
  readonly label = input('Graphique');
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private chart?: echarts.ECharts;
  private observer?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      this.chart = echarts.init(this.host().nativeElement);
      this.chart.setOption(this.option());
      this.observer = new ResizeObserver(() => this.chart?.resize());
      this.observer.observe(this.host().nativeElement);
    });
    effect(() => { const o = this.option(); this.chart?.setOption(o, true); });
  }
  ngOnDestroy() { this.observer?.disconnect(); this.chart?.dispose(); }
}

const tooltip = { backgroundColor: '#0f172a', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, padding: [8, 12] };

// ========== Courbe lissée avec dégradé : [{ label, value }] ==========
@Component({
  selector: 'app-line-chart',
  imports: [EChart],
  template: `<app-echart [option]="opt()" [height]="height()" [label]="title()" />`,
  styles: `:host { display: block; }`,
})
export class LineChart {
  readonly data = input.required<{ label: string; value: number }[]>();
  readonly title = input('Évolution');
  readonly height = input(260);
  readonly unit = input('');
  readonly opt = computed<echarts.EChartsCoreOption>(() => ({
    animationDuration: 1200, animationEasing: 'cubicOut',
    grid: { left: 8, right: 16, top: 16, bottom: 4, containLabel: true },
    tooltip: { ...tooltip, trigger: 'axis', valueFormatter: (v: number) => `${fr.format(v)}${this.unit()}` },
    xAxis: { type: 'category', boundaryGap: false, data: this.data().map((d) => d.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: TEXT } },
    yAxis: { type: 'value', minInterval: 1, axisLabel: { color: TEXT }, splitLine: { lineStyle: { color: '#eef2f7', type: 'dashed' } } },
    series: [{
      type: 'line', smooth: true, symbol: 'circle', symbolSize: 8, showSymbol: false, data: this.data().map((d) => d.value),
      lineStyle: { width: 3, color: '#4f46e5' }, itemStyle: { color: '#4f46e5', borderColor: '#fff', borderWidth: 2 },
      areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(79,70,229,.32)' }, { offset: 1, color: 'rgba(79,70,229,0)' }] } },
      emphasis: { focus: 'series' },
    }],
  }));
}

// ========== Anneau de répartition : [{ name, count }] ==========
@Component({
  selector: 'app-donut',
  imports: [EChart],
  template: `<app-echart [option]="opt()" [height]="height()" [label]="title()" />`,
  styles: `:host { display: block; }`,
})
export class Donut {
  readonly data = input.required<{ name: string; count: number }[]>();
  readonly title = input('Répartition');
  readonly centerLabel = input('employés');
  readonly height = input(260);
  readonly opt = computed<echarts.EChartsCoreOption>(() => {
    const total = this.data().reduce((n, d) => n + d.count, 0);
    return {
      color: PALETTE, animationType: 'expansion', animationDuration: 1100,
      tooltip: { ...tooltip, trigger: 'item', formatter: '{b} : {c} ({d} %)' },
      legend: { orient: 'vertical', right: 0, top: 'middle', icon: 'circle', itemWidth: 9, itemHeight: 9, textStyle: { color: '#334155', fontSize: 12 } },
      title: { text: String(total), subtext: this.centerLabel(), left: '23%', top: '40%', textAlign: 'center', textStyle: { fontSize: 26, fontWeight: 700, color: '#0f172a' }, subtextStyle: { color: TEXT, fontSize: 11 } },
      series: [{
        type: 'pie', radius: ['56%', '80%'], center: ['24%', '50%'], avoidLabelOverlap: true, label: { show: false },
        itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 3 }, emphasis: { scale: true, scaleSize: 6 },
        data: this.data().map((d) => ({ name: d.name, value: d.count })),
      }],
    };
  });
}

// ========== Histogramme arrondi : [{ label, value }] ==========
@Component({
  selector: 'app-bar-chart',
  imports: [EChart],
  template: `<app-echart [option]="opt()" [height]="height()" [label]="title()" />`,
  styles: `:host { display: block; }`,
})
export class BarChart {
  readonly data = input.required<{ label: string; value: number }[]>();
  readonly title = input('Histogramme');
  readonly height = input(260);
  readonly unit = input(' FCFA');
  readonly opt = computed<echarts.EChartsCoreOption>(() => ({
    animationDuration: 900, animationEasing: 'elasticOut',
    grid: { left: 8, right: 8, top: 16, bottom: 4, containLabel: true },
    tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${fr.format(v)}${this.unit()}` },
    xAxis: { type: 'category', data: this.data().map((d) => d.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: TEXT } },
    yAxis: { type: 'value', axisLabel: { color: TEXT, formatter: (v: number) => (v >= 1e6 ? `${v / 1e6} M` : v >= 1e3 ? `${v / 1e3} k` : String(v)) }, splitLine: { lineStyle: { color: '#eef2f7', type: 'dashed' } } },
    series: [{
      type: 'bar', barMaxWidth: 36, data: this.data().map((d) => d.value),
      itemStyle: { borderRadius: [10, 10, 0, 0], color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#6366f1' }, { offset: 1, color: '#4f46e5' }] } },
      emphasis: { itemStyle: { color: '#4338ca' } },
    }],
  }));
}
