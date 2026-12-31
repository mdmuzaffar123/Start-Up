import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { photos } from '@/data/photos';
import type { Slide, Upgrade } from '@/data/home';
import { inr } from '@/lib/money';

const GAP = 12;
const PEEK = 26; // of the next card
const EVERY_MS = 4500;

/** Cards that move on by themselves, until someone takes over with a finger. */
export function Spotlight({ slides, width, playing }: { slides: Slide[]; width: number; playing: boolean }) {
  const card = width - space.screen * 2 - PEEK;
  const step = card + GAP;
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!playing || held) return;
    const id = setTimeout(() => {
      const next = (at + 1) % slides.length;
      list.current?.scrollTo({ x: next * step, animated: true });
      setAt(next);
    }, EVERY_MS);
    return () => clearTimeout(id);
  }, [playing, held, at, slides.length, step]);

  return (
    <View>
      <ScrollView
        ref={list}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={step}
        contentContainerStyle={{ paddingHorizontal: space.screen, gap: GAP }}
        onScrollBeginDrag={() => setHeld(true)}
        onMomentumScrollEnd={(e) => { setAt(Math.min(slides.length - 1, Math.round(e.nativeEvent.contentOffset.x / step))); setHeld(false); }}
        onScrollEndDrag={(e) => { if (!e.nativeEvent.velocity?.x) setHeld(false); }}
      >
        {slides.map((s) => {
          const ink = s.dark ? C.surface : C.ink;
          return (
            <Pressable key={s.title} accessibilityRole="button" onPress={() => router.push(s.href)} style={{ width: card, height: 178, borderRadius: radius.sheet, backgroundColor: s.bg, overflow: 'hidden', flexDirection: 'row' }}>
              <View style={{ width: '56%', padding: 16, paddingRight: 8, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View>
                  <Text variant="caption" color={s.dark ? C.brandMint : C.ink2} numberOfLines={1} style={{ fontFamily: font.semibold }}>{s.eyebrow}</Text>
                  <Text color={ink} numberOfLines={3} style={{ fontFamily: font.display, fontSize: 19, lineHeight: 23, marginTop: 6 }}>{s.title}</Text>
                  {!!s.note && <Text variant="caption" color={s.dark ? C.onDark : C.muted} numberOfLines={2} style={{ marginTop: 5 }}>{s.note}</Text>}
                </View>
                <View style={{ backgroundColor: s.dark ? C.accent : C.dark, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8 }}>
                  <Text variant="smallStrong" color={C.surface}>{s.cta}</Text>
                </View>
              </View>
              <Image source={photos[s.photo]} style={{ flex: 1, height: '100%' }} resizeMode="cover" accessible={false} />
            </Pressable>
          );
        })}
      </ScrollView>
      <Row style={{ justifyContent: 'center', gap: 5, marginTop: 12 }}>
        {slides.map((s, i) => <View key={s.title} style={{ width: i === at ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === at ? C.brand : C.borderStrong }} />)}
      </Row>
    </View>
  );
}

/** Tall photo cards with a big title and an arrow. */
export function Upgrades({ cards, width, priceOf }: { cards: Upgrade[]; width: number; priceOf: (c: Upgrade) => number | undefined }) {
  const card = width - space.screen * 2 - PEEK;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={card + GAP} contentContainerStyle={{ paddingHorizontal: space.screen, gap: GAP }}>
      {cards.map((c) => {
        const price = priceOf(c);
        return (
          <Pressable key={c.title} accessibilityRole="button" onPress={() => router.push(c.href)} style={{ width: card, borderRadius: radius.sheet, backgroundColor: C.surface, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
            <Image source={photos[c.photo]} style={{ width: '100%', height: card * 1.05 }} resizeMode="cover" accessible={false} />
            <View style={{ position: 'absolute', left: 14, top: 14, right: 14, alignItems: 'flex-start' }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text style={{ fontFamily: font.display, fontSize: 23, lineHeight: 27 }}>{c.title}</Text>
                <Text variant="small" color={C.ink2} style={{ marginTop: 2 }}>{c.note}</Text>
              </View>
            </View>
            <Row style={{ padding: 16, gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{c.name}</Text>
                <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>{price ? `From ${inr(price)} · ` : ''}{c.detail}</Text>
              </View>
              <View style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: C.dark, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="chevron" size={18} color={C.surface} />
              </View>
            </Row>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
