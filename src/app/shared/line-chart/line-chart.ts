import { Component, computed, input } from '@angular/core';
import * as echarts from 'echarts/core';
import { EChart } from '../echart/echart';
import { TEXT, fr, tooltip } from '../charts.shared';

// ========== Courbe lissée avec dégradé : [{ label, value }] ==========
@Component({
  selector: 'app-line-chart',
  imports: [EChart],
  templateUrl: './line-chart.html',
  styleUrl: './line-chart.scss',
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
      areaStyle: { color: 'rgba(79,70,229,.08)' },
      emphasis: { focus: 'series' },
    }],
  }));
}
