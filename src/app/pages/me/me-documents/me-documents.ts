import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { dateFr, label } from '../../../core/format';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { Page, resource } from '../me.resource';
import { downloader } from '../me.shared';

interface Doc { id: string; title: string; category: string; createdAt: string }

// ========== Mes documents en cartes ==========
@Component({
  selector: 'app-me-documents',
  imports: [PageHeader, State, MatButtonModule, MatIconModule, MatPaginatorModule],
  templateUrl: './me-documents.html',
  styleUrl: './me-documents.scss',
})
export class MeDocuments {
  readonly list = resource<Page<Doc>>('/me/documents');
  readonly download = downloader('/me/documents');
  readonly dateFr = dateFr; readonly label = label;
  go(e: PageEvent) { this.list.load({ page: e.pageIndex + 1, pageSize: e.pageSize }); }
}
