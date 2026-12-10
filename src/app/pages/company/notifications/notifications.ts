import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../core/api';
import { Realtime } from '../../../core/realtime';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== Notifications ==========
@Component({
  selector: 'app-notifications',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './notifications.html',
})
export class Notifications {
  private readonly api = inject(Api);
  private readonly realtime = inject(Realtime);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'title', label: 'Notification' }, { key: 'body', label: 'Détail' }, { key: 'st', label: 'État', type: 'fn', fn: (r) => (r.readAt ? 'Lue' : 'Non lue') }];
  async read(r: { id: string }) { await firstValueFrom(this.api.post(`/notifications/${r.id}/read`)); this.table().reload(); this.realtime.refresh(); }
}
