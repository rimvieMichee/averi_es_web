import { Component, computed, input } from '@angular/core';
import * as echarts from 'echarts/core';
import { EChart } from '../echart/echart';
import { TEXT, tooltip } from '../charts.shared';

const PALETTE = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#64748b'];

// ========== Anneau de répartition : [{ name, count }] ==========
@Component({
  selector: 'app-donut',
  imports: [EChart],
  templateUrl: './donut.html',
  styleUrl: './donut.scss',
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
