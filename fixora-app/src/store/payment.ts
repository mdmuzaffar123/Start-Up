import { create } from 'zustand';
import { router, type Href } from 'expo-router';
import { request } from '@/lib/client';
import { asUser } from '@/store/auth';
import { useAccount } from '@/store/account';
import { useBooking } from '@/store/booking';

export type Payment = {
  ref: string;
  status: 'created' | 'paid' | 'expired' | 'refund_due' | 'refunded';
  amount: number;
  /** The payment page. Empty when paid from the wallet. */
  url: string;
};

type NewPayment =
  | { purpose: 'booking'; bookingCode: string; method: 'online' | 'wallet' }
  | { purpose: 'tip'; bookingCode: string; amount: number; method: 'online' | 'wallet' }
  | { purpose: 'topup'; amount: number; method: 'online' }
  | { purpose: 'plus'; plan: '3m' | '12m'; method: 'online' | 'wallet' };

/** 'back' returns to the screen that asked for the payment. */
type Then = Href | 'back';

type Pending = { payment: Payment; purpose: NewPayment['purpose']; then: Then };

/** The payment the /pay screen is waiting for. */
export const usePending = create<{ pending: Pending | null }>(() => ({ pending: null }));

export const refreshMoney = () => Promise.all([useAccount.getState().refresh(), useBooking.getState().refresh()]);

/** Pay, then go to `then`. Online payments go through the /pay screen first. */
export async function pay(body: NewPayment, then: Then) {
  const payment = await asUser((t) => request<Payment>(t, 'POST', '/payments', body));
  if (payment.status === 'paid') {
    await refreshMoney();
    if (then !== 'back') router.replace(then);
    return;
  }
  usePending.setState({ pending: { payment, purpose: body.purpose, then } });
  router.push('/pay');
}

export const checkPayment = (ref: string) => asUser((t) => request<Payment>(t, 'POST', `/payments/${ref}/check`));
