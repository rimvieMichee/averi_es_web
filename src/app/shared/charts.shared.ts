import * as echarts from 'echarts/core';
import { BarChart as EBar, LineChart as ELine, PieChart as EPie } from 'echarts/charts';
import { GridComponent, LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([EBar, ELine, EPie, GridComponent, TooltipComponent, LegendComponent, TitleComponent, CanvasRenderer]);

export const TEXT = '#64748b';

export const fr = new Intl.NumberFormat('fr-FR');

export const tooltip = { backgroundColor: '#0f172a', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, padding: [8, 12] };
