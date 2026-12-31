import { create } from 'zustand';
import { router } from 'expo-router';
import { request } from '@/lib/client';
import { asUser } from '@/store/auth';
import { useAccount } from '@/store/account';
import { useBooking } from '@/store/booking';

export type Payment = {
  ref: string;
  status: 'created' | 'paid' | 'expired' | 'refund_due' | 'refunded';
  amount: number;
  /** `demo` is a development server's pretend payment: no money moves. */
  provider: 'razorpay' | 'demo' | 'wallet';
  /** The payment page. Empty when paid from the wallet. */
  url: string;
};

export type GiftDesign = 'classic' | 'birthday' | 'festival' | 'thanks';

type NewPayment =
  | { purpose: 'booking'; bookingCode: string; method: 'online' | 'wallet' }
  | { purpose: 'tip'; bookingCode: string; amount: number; method: 'online' | 'wallet' }
  | { purpose: 'topup'; amount: number; method: 'online' }
  | { purpose: 'gift'; amount: number; design: GiftDesign; message: string; method: 'online' }
  | { purpose: 'settle'; method: 'online' }
  | { purpose: 'plus'; plan: '3m' | '12m'; method: 'online' | 'wallet' };

type Pending = { payment: Payment; what: NewPayment; close: (paid: boolean) => void };

/** The payment the sheet (app/pay.tsx) is showing. */
export const usePending = create<{ pending: Pending | null }>(() => ({ pending: null }));

export const refreshMoney = () => Promise.all([useAccount.getState().refresh(), useBooking.getState().refresh()]);

/**
 * Slide the payment sheet over the current screen. Resolves once the sheet has closed,
 * with whether the money was paid. Throws if the payment couldn't be started at all.
 */
export async function pay(what: NewPayment): Promise<boolean> {
  const payment = await asUser((t) => request<Payment>(t, 'POST', '/payments', what));
  return new Promise((close) => {
    usePending.setState({ pending: { payment, what, close } });
    router.push('/pay');
  });
}

export const checkPayment = (ref: string) => asUser((t) => request<Payment>(t, 'POST', `/payments/${ref}/check`));
