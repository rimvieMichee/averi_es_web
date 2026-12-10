import { Component } from '@angular/core';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { PageHeader } from '../../../shared/page-header/page-header';

@Component({
  selector: 'app-platform-audit',
  imports: [PageHeader, DataTable],
  templateUrl: './platform-audit.html',
})
export class PlatformAudit {
  readonly cols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'action', label: 'Action' }, { key: 'resourceType', label: 'Ressource' }, { key: 'result', label: 'Résultat', type: 'badge' }, { key: 'ip', label: 'IP' }];
}
