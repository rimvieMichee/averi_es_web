import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth';

const ready = (auth: AuthStore) => auth.ready();

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  await ready(auth);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  // ========== Mot de passe provisoire : aucun autre écran tant qu'il n'est pas changé (le serveur l'impose aussi) ==========
  return auth.me()!.mustChangePassword ? router.createUrlTree(['/change-password']) : true;
};

export const signedInGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  await ready(auth);
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login']);
};

// ========== Redirige vers l'espace adapté au profil ==========
export const homeGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  await ready(auth);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  if (auth.me()!.mustChangePassword) return router.createUrlTree(['/change-password']);
  if (auth.isPlatform()) return router.createUrlTree(['/platform']);
  if (auth.needsCompany()) return router.createUrlTree(['/choose-company']);
  return router.createUrlTree([auth.isEmployeeOnly ? '/me' : '/app']);
};

export const platformGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  await ready(auth);
  return auth.isPlatform() ? true : inject(Router).createUrlTree(['/forbidden']);
};

export const companyGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  await ready(auth);
  if (auth.isPlatform()) return inject(Router).createUrlTree(['/platform']);
  if (auth.needsCompany()) return inject(Router).createUrlTree(['/choose-company']);
  return true;
};

// ========== Garde par permission (route.data.perms = toutes requises, anyPerms = au moins une) ==========
export const permissionGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  // ========== Les gardes d'une même route s'exécutent en parallèle : attendre le chargement de la session ==========
  await ready(auth);
  const perms = (route.data['perms'] as string[] | undefined) ?? [];
  const any = (route.data['anyPerms'] as string[] | undefined) ?? [];
  const ok = auth.can(...perms) && (any.length === 0 || auth.canAny(...any));
  return ok ? true : router.createUrlTree(['/forbidden']);
};
