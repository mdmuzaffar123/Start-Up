import { request } from '@/lib/client';
import { asUser } from '@/store/auth';

export type Notification = { id: number; title: string; body: string; link: string; read: boolean; createdAt: string };

export type Ticket = {
  id: number;
  topic: string;
  message: string;
  bookingCode: string | null;
  status: 'open' | 'answered';
  reply: string;
  createdAt: string;
};

export const messagesApi = {
  notifications: () => asUser((t) => request<Notification[]>(t, 'GET', '/notifications')),
  markRead: () => asUser((t) => request<null>(t, 'POST', '/notifications/read')),
  tickets: () => asUser((t) => request<Ticket[]>(t, 'GET', '/support')),
  ask: (b: { topic: string; message: string; bookingCode: string | null }) =>
    asUser((t) => request<Ticket>(t, 'POST', '/support', b)),
};
