import { Component } from '@angular/core';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== Journal d'audit entreprise ==========
@Component({
  selector: 'app-audit',
  imports: [PageHeader, DataTable],
  templateUrl: './audit.html',
})
export class Audit {
  readonly cols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'action', label: 'Action' }, { key: 'resourceType', label: 'Ressource' }, { key: 'result', label: 'Résultat', type: 'badge' }, { key: 'ip', label: 'IP' }];
}
