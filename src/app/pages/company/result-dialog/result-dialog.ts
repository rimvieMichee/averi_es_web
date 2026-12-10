import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { Api, errorMessage } from '../../../core/api';
import { fcfa } from '../../../core/format';
import { Badge } from '../../../shared/badge/badge';
import { State } from '../../../shared/state/state';

// ========== PA-04 : détail d'un résultat, chaque ligne explicable ==========
@Component({
  selector: 'app-result-dialog',
  imports: [MatDialogModule, MatButtonModule, MatTableModule, State, Badge],
  templateUrl: './result-dialog.html',
})
export class ResultDialog {
  private readonly api = inject(Api);
  private readonly data = inject<{ periodId: string; payrollId: string }>(MAT_DIALOG_DATA);
  readonly fcfa = fcfa;
  readonly cols = ['l', 'b', 't', 'a'];
  readonly r = signal<any>(null); readonly error = signal<string | null>(null);
  constructor() { this.api.get<unknown>(`/payroll/periods/${this.data.periodId}/results/${this.data.payrollId}`).subscribe({ next: (x) => this.r.set(x), error: (e) => this.error.set(errorMessage(e)) }); }
}
