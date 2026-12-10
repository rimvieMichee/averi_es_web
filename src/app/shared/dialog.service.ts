import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialog } from './confirm-dialog/confirm-dialog';
import { FormDialog } from './form-dialog/form-dialog';
import { FormDialogData } from './dialogs.shared';

// ========== Les formulaires (ajout, modification) s'ouvrent en tiroir à droite ; les confirmations restent au centre ==========
@Injectable({ providedIn: 'root' })
export class Dialogs {
  private readonly dialog = inject(MatDialog);
  async form(data: FormDialogData): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(FormDialog, {
      data, autoFocus: 'first-tabbable', disableClose: true, panelClass: 'av-drawer',
      position: { right: '0', top: '0' }, height: '100dvh', maxHeight: '100dvh', width: data.fields.length > 3 ? '560px' : '440px', maxWidth: '100vw',
      enterAnimationDuration: '0ms', exitAnimationDuration: '0ms',
    }).afterClosed()));
  }
  // ========== Simple information à acquitter : un seul bouton ==========
  async inform(title: string, message: string, confirm: string): Promise<void> {
    await firstValueFrom(this.dialog.open(ConfirmDialog, { data: { title, message, confirm, single: true }, disableClose: true }).afterClosed());
  }
  async confirm(title: string, message: string, confirm?: string): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(ConfirmDialog, { data: { title, message, confirm } }).afterClosed()));
  }
}
