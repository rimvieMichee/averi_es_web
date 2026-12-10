import { Component, computed, input } from '@angular/core';
import { badgeTone, label } from '../../core/format';

// ========== Pastille de statut : libellé français + couleur (jamais la couleur seule : le texte est toujours présent) ==========
@Component({
  selector: 'app-badge',
  templateUrl: './badge.html',
  styleUrl: './badge.scss',
})
export class Badge {
  readonly value = input.required<string>();
  readonly text = computed(() => label(this.value()));
  readonly tone = computed(() => badgeTone(this.value()));
}
