import { Component, input } from '@angular/core';

@Component({
  selector: 'app-state',
  templateUrl: './state.html',
  styleUrl: './state.scss',
})
export class State {
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly empty = input(false);
  readonly emptyText = input('Aucune donnée à afficher.');
}
