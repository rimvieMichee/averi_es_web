import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth';

async function ready(auth: AuthStore) { if (!auth.loaded()) await auth.load(); }

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  await ready(auth);
  return auth.isAuthenticated() ? true : inject(Router).createUrlTree(['/login']);
};

// ========== Redirige vers l'espace adapté au profil ==========
export const homeGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  await ready(auth);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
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
export const permissionGuard: CanActivateFn = (route) => {
  const auth = inject(AuthStore);
  const perms = (route.data['perms'] as string[] | undefined) ?? [];
  const any = (route.data['anyPerms'] as string[] | undefined) ?? [];
  const ok = auth.can(...perms) && (any.length === 0 || auth.canAny(...any));
  return ok ? true : inject(Router).createUrlTree(['/forbidden']);
};
