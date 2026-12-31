import React from 'react';
import { View } from 'react-native';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { LoginFirst } from '@/components/Menu';
import { isLoggedIn } from '@/store/auth';
import { useAccount, useAccountRefresh } from '@/store/account';

const TIPS = [
  'Be home, or send someone, at the time you booked',
  'Keep the work area, water and electricity ready',
  'Share the start code only when the work begins',
  'Be polite, and tell us if something goes wrong',
];

export default function MyRating() {
  useAccountRefresh();
  const { account, error } = useAccount();
  const rating = account?.customerRating;
  return (
    <Screen header={<Header title="My rating" />} contentStyle={{ padding: space.lg, gap: 12 }}>
      {!isLoggedIn() ? <LoginFirst why="Log in to see your rating." /> : (
        <>
          <Card raised style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text variant="hero" style={{ fontSize: 46, lineHeight: 52 }}>{rating ? rating.toFixed(1) : '–'}</Text>
            <Row style={{ gap: 5, marginTop: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={22} color={n <= Math.round(rating ?? 0) ? C.warn : C.borderStrong} filled />)}
            </Row>
            <Text variant="small" center color={C.muted} style={{ marginTop: 12 }}>
              {rating ? `From ${account.customerRatings} visit${account.customerRatings === 1 ? '' : 's'}` : account || !error ? 'No rating yet. Professionals can rate you once a visit is done.' : error}
            </Text>
          </Card>
          <Card raised>
            <Text variant="h3" style={{ marginBottom: 12 }}>What makes a five-star customer</Text>
            {TIPS.map((tip) => (
              <Row key={tip} style={{ gap: 11, marginBottom: 11, alignItems: 'flex-start' }}>
                <View style={{ width: 22, height: 22, borderRadius: radius.pill, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={12} color={C.brand} strokeWidth={2.6} /></View>
                <Text variant="body" color={C.ink2} style={{ flex: 1 }}>{tip}</Text>
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
