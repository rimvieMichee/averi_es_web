import { Component, ElementRef, OnDestroy, afterNextRender, effect, input, viewChild } from '@angular/core';
import * as echarts from 'echarts/core';
import '../charts.shared';

// ========== Conteneur ECharts réutilisable : animation, redimensionnement automatique, accessibilité ==========
@Component({
  selector: 'app-echart',
  templateUrl: './echart.html',
  styleUrl: './echart.scss',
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
