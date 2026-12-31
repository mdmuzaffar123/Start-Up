import { router } from 'expo-router';

/** What the login screens were opened for. */
export type LoginParams = {
  next?: 'partner' | 'checkout';
  /** Someone is logged in already, and is adding this to their account. */
  link?: 'phone' | 'email';
  /** A new professional, who fills in their details after this. */
  joining?: string;
};

/** Leave the login screens, so that Back never returns to them. */
export function afterLogin({ next, link }: LoginParams) {
  if (link) router.dismiss(2); // this screen and the one before it
  else if (next === 'partner') router.dismissTo('/partner');
  else if (next === 'checkout') router.dismissTo('/checkout');
  else {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/(tabs)');
  }
}
