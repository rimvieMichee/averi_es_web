import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { dateFr, fcfa, label } from '../../../core/format';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { Page, resource } from '../me.resource';
import { Period, period } from '../me.shared';

interface Payment { amount: string; payment: { paidAt: string; method: string | null; reference: string | null }; payroll: { period: Period } }

// ========== Mes paiements : dernier versement mis en avant puis historique ==========
@Component({
  selector: 'app-me-payments',
  imports: [PageHeader, State, MatIconModule, MatPaginatorModule],
  templateUrl: './me-payments.html',
  styleUrl: './me-payments.scss',
})
export class MePayments {
  readonly list = resource<Page<Payment>>('/me/payments');
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly label = label; readonly period = period;
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}
