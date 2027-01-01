import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useIsFocused, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Text, Row, Avatar } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { SectionTitle, ServiceShelf } from '@/components/Service';
import { AcCard } from '@/components/home/AcCard';
import { Banner } from '@/components/home/Banner';
import { Spotlight, Upgrades } from '@/components/home/Carousel';
import { Skyline } from '@/components/home/Skyline';
import { occasionFor, trustPoints, type Section, type Slide } from '@/data/home';
import { categoryPhoto, photoCalled, servicePhoto } from '@/data/photos';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useCoupons, useCouponsRefresh } from '@/store/coupons';
import { useProfile } from '@/store/profile';
import { useDefaultAddress } from '@/store/addresses';
import { activeBooking, useBooking } from '@/store/booking';
import { useAccount, useAccountRefresh } from '@/store/account';
import { slideTabBar, TAB_BAR_HEIGHT } from '@/lib/tabBar';
import { inr } from '@/lib/money';

const TOP_ROW = 44;
const GAP = 12;
const SEARCH = 48;
const TRAVEL = 14; // scroll this far one way before the tab bar reacts, so a shaky thumb does nothing

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const home = useCatalog((s) => s.home);
  const serviceById = useCatalog((s) => s.serviceById);
  const occasion = useMemo(() => (home.greeting ? { ...home.greeting, lines: [home.greeting.line1, home.greeting.line2] as [string, string] } : occasionFor(new Date())), [home]);
  const categories = useCatalog((s) => s.categories);
  const services = useCatalog((s) => s.services);
  useAccountRefresh();
  useCouponsRefresh();
  const coupons = useCoupons((s) => s.list);
  const account = useAccount((s) => s.account);
  const bookings = useBooking((s) => s.bookings);

  const pick = (ids: string[]) => ids.flatMap((id) => services.find((s) => s.id === id) ?? []);
  const bookedIds = (bookings ?? []).filter((b) => b.status === 'completed').flatMap((b) => b.items.map((i) => i.serviceId));
  const bookedBefore = pick([...new Set(bookedIds)]).slice(0, 6);
  const ac = services.find((s) => s.id === 'ac-service');
  // Cards for something that was hidden on the admin website would lead nowhere.
  const offered = ({ link }: { link: string }) => {
    const [, kind, id] = link.split('/');
    return kind === 'service' ? services.some((s) => s.id === id) : kind === 'category' ? categories.some((c) => c.slug === id) : true;
  };
  /** A card's own photo, or that of what it opens. */
  const photoOf = (photo: string | null, link: string) => {
    if (photo) return photoCalled(photo);
    const [, kind, id] = link.split('/');
    const service = services.find((s) => s.id === id);
    const category = categories.find((c) => c.slug === id);
    return kind === 'service' ? service && servicePhoto(service) : category && categoryPhoto(category);
  };
  const openSlide = (s: Slide) => {
    const coupon = coupons?.find((c) => c.code === s.coupon);
    if (coupon) useCart.getState().applyCoupon(coupon);
    router.push(s.link as Href);
  };

  const top = home.sections.find((s) => s.kind === 'cards');
  const draw = (s: Section) => {
    switch (s.kind) {
      case 'categories':
        return (
          <View style={{ paddingHorizontal: space.screen - 5, flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }}>
            {categories.slice(0, 7).map((c) => (
              <GridTile key={c.slug} label={c.label} href={`/category/${c.slug}`} source={categoryPhoto(c)}>
                <Icon name={c.icon} size={28} color={C.tint[c.tint].fg} strokeWidth={1.7} />
              </GridTile>
            ))}
            <GridTile label="All services" href="/services">
              <Row style={{ flexWrap: 'wrap', width: 34, gap: 6 }}>
                {[C.brand, C.accent, C.accent, C.brand].map((tint, i) => <View key={i} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: tint }} />)}
              </Row>
            </GridTile>
          </View>
        );
      case 'slides': {
        // Not an offer this customer can't use, or Plus for a member.
        const slides = s.cards.filter((c) => offered(c) && (!c.coupon || !coupons || coupons.some((x) => x.code === c.coupon)) && !(account?.plusUntil && c.link === '/(tabs)/plus'));
        return slides.length > 0 && (
          <View>
            <SectionTitle title={s.title} note={s.note} />
            <Spotlight slides={slides} width={width} playing={focused} photoOf={photoOf} onPress={openSlide} />
          </View>
        );
      }
      case 'services':
        if (s.look === 'shelf') return <ServiceShelf title={s.title} note={s.note} more={(s.more ?? undefined) as Href | undefined} services={pick(s.services)} />;
        return pick(s.services).length > 0 && (
          <View>
            <SectionTitle title={s.title} note={s.note} more={(s.more ?? undefined) as Href | undefined} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screen, gap: 12 }}>
              {pick(s.services).map((x) => <PhotoTile key={x.id} label={x.name} source={servicePhoto(x)} icon={x.icon} href={`/service/${x.id}`} size={132} />)}
            </ScrollView>
          </View>
        );
      case 'again':
        return bookedBefore.length > 0 && <ServiceShelf title={s.title} note={s.note} services={bookedBefore} />;
      case 'ac':
        return !!ac && <AcCard service={ac} width={width} playing={focused} />;
      case 'big':
        return s.cards.some((c) => serviceById(c.service)) && (
          <View>
            <SectionTitle title={s.title} note={s.note} />
            <Upgrades cards={s.cards} width={width} photoOf={photoOf} serviceById={serviceById} />
          </View>
        );
      default: // the top photos are drawn in the banner; a newer server may send kinds this version doesn't know
        return null;
    }
  };

  // --- Header: the address row leaves with the page, the search bar stays.
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerHeight = insets.top + 8 + TOP_ROW + GAP + SEARCH + GAP;
  const [heroHeight, setHeroHeight] = useState(600);
  const [overHero, setOverHero] = useState(true);
  const whiteAt = heroHeight - insets.top - SEARCH - GAP * 2;

  // --- Tab bar: away while reading on, back when returning.
  const last = useRef(0);
  const travel = useRef(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    // Ignore the bounce past either end.
    const y = Math.max(0, Math.min(contentOffset.y, contentSize.height - layoutMeasurement.height));
    const moved = y - last.current;
    last.current = y;
    travel.current = travel.current * moved > 0 ? travel.current + moved : moved;
    if (y < 40 || travel.current < -TRAVEL) slideTabBar(false);
    else if (travel.current > TRAVEL) slideTabBar(true);
    setOverHero(y < whiteAt);
  };
  useEffect(() => {
    if (!focused) slideTabBar(false);
  }, [focused]);

  const bars = (useCart((s) => s.lines.length) ? 1 : 0) + (activeBooking(bookings) ? 1 : 0);

  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      {focused && <StatusBar style={overHero ? 'light' : 'dark'} />}

      <Animated.ScrollView
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: onScroll })}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View onLayout={(e) => setHeroHeight(e.nativeEvent.layout.height)} style={{ backgroundColor: C.brandDark, paddingTop: headerHeight, paddingBottom: 20, marginBottom: 24 }}>
          {/* Colour above the page, for when it is pulled down. */}
          <View style={{ position: 'absolute', top: -800, left: 0, right: 0, height: 801, backgroundColor: C.brandDark }} />
          <Banner key={occasion.lines.join()} occasion={occasion} width={width} playing={focused && overHero} />
          {!!top && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screen, gap: 10, paddingTop: 16 }}>
              {top.cards.filter(offered).map((c, i) => (
                <PhotoTile key={i} label={c.label} source={photoOf(c.photo, c.link)} href={c.link as Href} size={112} light />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={{ gap: 34 }}>
          {home.sections.map((s) => {
            const part = draw(s);
            return part ? <React.Fragment key={s.id}>{part}</React.Fragment> : null;
          })}

          <Row style={{ marginHorizontal: space.screen, backgroundColor: C.brandTint, borderRadius: radius.card, borderWidth: 1, borderColor: C.brandEdge, paddingVertical: 18 }}>
            {trustPoints.map((p, i) => (
              <View key={p.label} style={{ flex: 1, alignItems: 'center', gap: 8, borderLeftWidth: i === 0 ? 0 : 1, borderColor: C.brandEdge, paddingHorizontal: 6 }}>
                <Icon name={p.icon} size={22} color={C.brand} filled={p.icon !== 'shield'} />
                <Text variant="caption" center color={C.ink2} style={{ fontFamily: font.medium }}>{p.label}</Text>
              </View>
            ))}
          </Row>

          <View style={{ backgroundColor: C.brandSoft, paddingTop: 34 }}>
            <Text center color={C.brandDark} style={{ fontFamily: font.display, fontSize: 28, lineHeight: 33, letterSpacing: -0.6 }}>Home services,{'\n'}sorted.</Text>
            <Text variant="small" center color={C.muted} style={{ marginTop: 8, marginBottom: 14 }}>Fixora · Made in Noida</Text>
            <Skyline width={width} day />
            {/* Room for the bars that lie over the page. */}
            <View style={{ height: TAB_BAR_HEIGHT + insets.bottom + 16 + bars * 72, backgroundColor: '#B4D5CA' }} />
          </View>
        </View>
      </Animated.ScrollView>

      <Animated.View
        pointerEvents="box-none"
        style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: headerHeight, paddingTop: insets.top + 8, paddingHorizontal: space.screen,
          transform: [{ translateY: scrollY.interpolate({ inputRange: [0, TOP_ROW + GAP], outputRange: [0, -(TOP_ROW + GAP)], extrapolate: 'clamp' }) }],
        }}
      >
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.brandDark }} />
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.surface, borderBottomWidth: 1, borderColor: C.border,
            opacity: scrollY.interpolate({ inputRange: [Math.max(1, whiteAt - 30), Math.max(2, whiteAt)], outputRange: [0, 1], extrapolate: 'clamp' }),
          }}
        />
        <Animated.View style={{ height: TOP_ROW, marginBottom: GAP, opacity: scrollY.interpolate({ inputRange: [0, TOP_ROW * 0.7], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
          <TopRow />
        </Animated.View>
        <Pressable accessibilityRole="search" onPress={() => router.push('/search')} style={{ height: SEARCH, borderRadius: radius.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
          <Icon name="search" size={18} color={C.brand} />
          <Text variant="body" color={C.muted} numberOfLines={1}>Search 'AC service', 'leaking tap'…</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function TopRow() {
  const { initials, photoUri } = useProfile();
  const address = useDefaultAddress();
  const account = useAccount((s) => s.account);
  return (
    <Row style={{ flex: 1, gap: 9 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Your location" onPress={() => router.push('/location')} style={{ flex: 1 }}>
        <Row style={{ gap: 4 }}>
          <Text color={C.surface} numberOfLines={1} style={{ fontFamily: font.display, fontSize: 18, lineHeight: 23, flexShrink: 1 }}>{address ? address.label : 'Set your location'}</Text>
          <View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={15} color={C.surface} /></View>
        </Row>
        <Text variant="caption" color={C.brandMint} numberOfLines={1}>{address ? `${address.line}, ${address.area}` : 'So we know where to come'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => router.push('/notifications')} style={chip}>
        <Icon name="bell" size={18} color={C.surface} />
        {!!account?.unread && <View style={{ position: 'absolute', top: 7, right: 8, width: 9, height: 9, borderRadius: radius.pill, backgroundColor: C.accent, borderWidth: 1.5, borderColor: C.brandDark }} />}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Wallet" onPress={() => router.push('/wallet')} style={[chip, { paddingHorizontal: 11, flexDirection: 'row', gap: 6 }]}>
        <Icon name="wallet" size={16} color={C.surface} />
        <Text variant="smallStrong" color={C.surface}>{account ? inr(account.wallet) : '₹–'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={() => router.push('/profile-edit')}>
        {photoUri
          ? <Image source={{ uri: photoUri }} style={{ width: 38, height: 38, borderRadius: radius.pill }} />
          : <Avatar initials={initials()} size={38} bg={C.surface} fg={C.brandDark} />}
      </Pressable>
    </Row>
  );
}

type Source = React.ComponentProps<typeof Image>['source'];

/** Shows the icon when there is no photo. */
function PhotoTile({ label, source, icon, href, size, light }: { label: string; source: Source | undefined; icon?: IconName; href: Href; size: number; light?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={{ width: size }}>
      <View style={{ width: size, height: size * 1.08, borderRadius: radius.card, backgroundColor: C.sunken, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {source ? <Image source={source} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessible={false} /> : !!icon && <Icon name={icon} size={34} color={C.brand} strokeWidth={1.7} />}
      </View>
      <Text variant="smallStrong" color={light ? C.surface : C.ink} numberOfLines={2} style={{ marginTop: 8 }}>{label}</Text>
    </Pressable>
  );
}

/** A quarter of the row. Shows its children when there is no photo. */
function GridTile({ label, source, href, children }: { label: string; source?: Source; href: Href; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={{ width: '25%', paddingHorizontal: 5, alignItems: 'center' }}>
      <View style={{ width: '100%', aspectRatio: 1, borderRadius: radius.card, backgroundColor: C.sunken, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {source ? <Image source={source} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessible={false} /> : children}
      </View>
      <Text variant="caption" center color={C.ink2} numberOfLines={2} style={{ marginTop: 7, fontFamily: font.medium }}>{label}</Text>
    </Pressable>
  );
}

const chip = {
  minWidth: 38,
  height: 38,
  borderRadius: radius.pill,
  backgroundColor: 'rgba(255,255,255,0.14)',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};
