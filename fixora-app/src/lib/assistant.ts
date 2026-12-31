import { request } from '@/lib/client';
import { asUser, isLoggedIn } from '@/store/auth';

/** Something the assistant can do. The app only passes these back; the server makes and reads them. */
export type Command = { name: string; code?: string | null; date?: string | null; time?: string | null; topic?: string | null; text?: string | null };

/** Opens a screen or phone number (`href`), or sends a command. */
export type AnswerButton = { label: string; href: string | null; command: Command | null };

export type Answer = {
  text: string;
  buttons: AnswerButton[];
  /** What the next typed message is an answer to: send it along. */
  expecting: Command | null;
  /** A booking was moved or cancelled, or a message was sent: reload. */
  changed: boolean;
};

type Ask = { message: string; expecting: Command | null } | { command: Command };

/** Ask the assistant. It answers from live data on the server, and also works before logging in. */
export function ask(body: Ask): Promise<Answer> {
  const send = (token: string | null) => request<Answer>(token, 'POST', '/assistant', body);
  return isLoggedIn() ? asUser(send) : send(null);
}
