import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialog, FormDialog, FormDialogData } from './dialogs';

@Injectable({ providedIn: 'root' })
export class Dialogs {
  private readonly dialog = inject(MatDialog);
  async form(data: FormDialogData): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(FormDialog, { data, autoFocus: 'first-tabbable' }).afterClosed()));
  }
  async confirm(title: string, message: string, confirm?: string): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(ConfirmDialog, { data: { title, message, confirm } }).afterClosed()));
  }
}
