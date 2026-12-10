import { MatPaginatorIntl } from '@angular/material/paginator';
import { label } from '../core/format';

export interface Col {
  key: string; label: string;
  type?: 'text' | 'date' | 'datetime' | 'money' | 'badge' | 'label' | 'fn' | 'avatar';
  fn?: (row: any) => string;
  align?: 'right';
  // ========== Tri côté serveur : valeur envoyée dans ?sort= (uniquement si l'API le gère) ==========
  sort?: string;
  // ========== Avatar : clé du sous-titre affiché sous le nom ==========
  sub?: string;
}

// ========== Filtre déroulant : le paramètre est transmis tel quel à l'API ==========
export interface TableFilter { param: string; label: string; options: { value: string; label: string }[] }

export const AVATAR_COLORS = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#475569'];

// ========== Libellés français du paginateur ==========
export class FrPaginatorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Lignes par page';
  override nextPageLabel = 'Page suivante';
  override previousPageLabel = 'Page précédente';
  override firstPageLabel = 'Première page';
  override lastPageLabel = 'Dernière page';
  override getRangeLabel = (page: number, size: number, len: number) => (len === 0 ? '0 résultat' : `${page * size + 1} – ${Math.min(len, (page + 1) * size)} sur ${len}`);
}

// ========== Aide : fabrique un filtre à partir de codes d'énumération (libellés français automatiques) ==========
export const enumFilter = (param: string, lbl: string, values: string[]): TableFilter => ({ param, label: lbl, options: values.map((v) => ({ value: v, label: label(v) })) });
