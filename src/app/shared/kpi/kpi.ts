import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-kpi',
  imports: [MatIconModule],
  templateUrl: './kpi.html',
  styleUrl: './kpi.scss',
})
export class Kpi {
  readonly value = input.required<string | number>();
  readonly label = input.required<string>();
  readonly icon = input('insights');
}
