import { Component, computed, input } from '@angular/core';
import * as echarts from 'echarts/core';
import { EChart } from '../echart/echart';
import { TEXT, fr, tooltip } from '../charts.shared';

// ========== Histogramme arrondi : [{ label, value }] ==========
@Component({
  selector: 'app-bar-chart',
  imports: [EChart],
  templateUrl: './bar-chart.html',
  styleUrl: './bar-chart.scss',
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
      itemStyle: { borderRadius: [10, 10, 0, 0], color: '#4f46e5' },
      emphasis: { itemStyle: { color: '#4338ca' } },
    }],
  }));
}
