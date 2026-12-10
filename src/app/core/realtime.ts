import { Injectable, inject, signal } from '@angular/core';
import { Socket, io } from 'socket.io-client';
import { Api } from './api';

// ========== Le proxy Netlify ne relaie pas les WebSockets : en production le socket se connecte directement à l'API ==========
const API_ORIGIN = 'https://averi-es-back.onrender.com';
const local = () => ['localhost', '127.0.0.1'].includes(location.hostname);

// ========== Temps réel : le serveur signale un changement, le client relit ses compteurs (menu, cloche) ==========
@Injectable({ providedIn: 'root' })
export class Realtime {
  private readonly api = inject(Api);
  private socket?: Socket;
  readonly notifications = signal(0);
  readonly payouts = signal(0);
  readonly online = signal(false);

  refresh() {
    this.api.get<{ notifications: number; payouts: number }>('/badges').subscribe({
      next: (r) => { this.notifications.set(r.notifications); this.payouts.set(r.payouts); },
      error: () => undefined,
    });
  }

  start() {
    if (this.socket) return;
    this.refresh();
    this.socket = io(local() ? `${location.protocol}//${location.hostname}:3000` : API_ORIGIN, {
      path: '/api/v1/socket.io',
      transports: ['websocket'],
      // ========== Un nouveau ticket de 60 s à chaque (re)connexion ==========
      auth: (cb) => this.api.get<{ ticket: string }>('/realtime/ticket').subscribe({ next: (r) => cb({ ticket: r.ticket }), error: () => cb({}) }),
    });
    this.socket.on('connect', () => { this.online.set(true); this.refresh(); });
    this.socket.on('disconnect', () => this.online.set(false));
    this.socket.on('badges', () => this.refresh());
  }

  stop() {
    this.socket?.close();
    this.socket = undefined;
    this.online.set(false);
    this.notifications.set(0);
    this.payouts.set(0);
  }
}
