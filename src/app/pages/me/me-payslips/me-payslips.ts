import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { dateFr, fcfa } from '../../../core/format';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { Page, resource } from '../me.resource';
import { Payslip, period, downloader } from '../me.shared';

// ========== EM-02 : mes bulletins en cartes mensuelles ==========
@Component({
  selector: 'app-me-payslips',
  imports: [PageHeader, State, MatButtonModule, MatIconModule, MatPaginatorModule],
  templateUrl: './me-payslips.html',
  styleUrl: './me-payslips.scss',
})
export class MePayslips {
  readonly list = resource<Page<Payslip>>('/me/payslips');
  readonly download = downloader('/me/payslips');
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly period = period;
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}
