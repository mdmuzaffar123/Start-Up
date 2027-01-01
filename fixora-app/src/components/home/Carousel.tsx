import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, View, type ImageSourcePropType } from 'react-native';
import { router } from 'expo-router';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { slideColors, type Slide, type Upgrade } from '@/data/home';
import type { Service } from '@/data/catalog';
import { inr } from '@/lib/money';

const GAP = 12;
const PEEK = 26; // of the next card
const EVERY_MS = 4500;

type PhotoOf = (photo: string | null, link: string) => ImageSourcePropType | undefined;

/** Cards that move on by themselves, until someone takes over with a finger. */
export function Spotlight({ slides, width, playing, photoOf, onPress }: { slides: Slide[]; width: number; playing: boolean; photoOf: PhotoOf; onPress: (s: Slide) => void }) {
  const card = width - space.screen * 2 - PEEK;
  const step = card + GAP;
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!playing || held || slides.length < 2) return;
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
        {slides.map((s, i) => {
          const { bg, dark } = slideColors[s.color] ?? slideColors.sky;
          return (
            <Pressable key={i} accessibilityRole="button" onPress={() => onPress(s)} style={{ width: card, height: 178, borderRadius: radius.sheet, backgroundColor: bg, overflow: 'hidden', flexDirection: 'row' }}>
              <View style={{ width: '56%', padding: 16, paddingRight: 8, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View>
                  <Text variant="caption" color={dark ? C.brandMint : C.ink2} numberOfLines={1} style={{ fontFamily: font.semibold }}>{s.eyebrow}</Text>
                  <Text color={dark ? C.surface : C.ink} numberOfLines={3} style={{ fontFamily: font.display, fontSize: 19, lineHeight: 23, marginTop: 6 }}>{s.title}</Text>
                  {!!s.note && <Text variant="caption" color={dark ? C.onDark : C.muted} numberOfLines={2} style={{ marginTop: 5 }}>{s.note}</Text>}
                </View>
                <View style={{ backgroundColor: dark ? C.accent : C.dark, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8 }}>
                  <Text variant="smallStrong" color={C.surface}>{s.cta}</Text>
                </View>
              </View>
              <Image source={photoOf(s.photo, s.link)} style={{ flex: 1, height: '100%' }} resizeMode="cover" accessible={false} />
            </Pressable>
          );
        })}
      </ScrollView>
      <Row style={{ justifyContent: 'center', gap: 5, marginTop: 12 }}>
        {slides.length > 1 && slides.map((_, i) => <View key={i} style={{ width: i === at ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === at ? C.brand : C.borderStrong }} />)}
      </Row>
    </View>
  );
}

/** Tall photo cards with a big title and an arrow. */
export function Upgrades({ cards, width, photoOf, serviceById }: { cards: Upgrade[]; width: number; photoOf: PhotoOf; serviceById: (id: string) => Service | undefined }) {
  const card = width - space.screen * 2 - PEEK;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={card + GAP} contentContainerStyle={{ paddingHorizontal: space.screen, gap: GAP }}>
      {cards.map((c, i) => {
        const service = serviceById(c.service);
        if (!service) return null;
        return (
          <Pressable key={i} accessibilityRole="button" onPress={() => router.push(`/service/${c.service}`)} style={{ width: card, borderRadius: radius.sheet, backgroundColor: C.surface, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
            <Image source={photoOf(c.photo, `/service/${c.service}`)} style={{ width: '100%', height: card * 1.05 }} resizeMode="cover" accessible={false} />
            <View style={{ position: 'absolute', left: 14, top: 14, right: 14, alignItems: 'flex-start' }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text style={{ fontFamily: font.display, fontSize: 23, lineHeight: 27 }}>{c.title}</Text>
                {!!c.note && <Text variant="small" color={C.ink2} style={{ marginTop: 2 }}>{c.note}</Text>}
              </View>
            </View>
            <Row style={{ padding: 16, gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{service.name}</Text>
                <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>From {inr(service.price)}{!!c.detail && ` · ${c.detail}`}</Text>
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
