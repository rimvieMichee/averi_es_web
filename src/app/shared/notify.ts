import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { errorMessage } from '../core/api';

@Injectable({ providedIn: 'root' })
export class Notify {
  private readonly bar = inject(MatSnackBar);
  ok(msg: string) { this.bar.open(msg, 'OK', { duration: 3500 }); }
  fail(e: unknown) { this.bar.open(errorMessage(e), 'Fermer', { duration: 7000, panelClass: 'snack-error' }); }
}
