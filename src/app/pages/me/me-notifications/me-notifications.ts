import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Api } from '../../../core/api';
import { Realtime } from '../../../core/realtime';
import { dateTimeFr } from '../../../core/format';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { Page, resource } from '../me.resource';

interface Notice { id: string; title: string; body: string; createdAt: string; readAt: string | null }

// ========== Notifications de l'employé : fil de lecture ==========
@Component({
  selector: 'app-me-notifications',
  imports: [PageHeader, State, MatButtonModule, MatIconModule, MatPaginatorModule],
  templateUrl: './me-notifications.html',
  styleUrl: './me-notifications.scss',
})
export class MeNotifications {
  private readonly api = inject(Api);
  private readonly realtime = inject(Realtime);
  private readonly notify = inject(Notify);
  readonly list = resource<Page<Notice>>('/notifications');
  readonly dateTimeFr = dateTimeFr;
  read(id: string) { this.api.post(`/notifications/${id}/read`).subscribe({ next: () => { this.list.load({ page: this.list.data()!.page }); this.realtime.refresh(); }, error: (e) => this.notify.fail(e) }); }
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}
