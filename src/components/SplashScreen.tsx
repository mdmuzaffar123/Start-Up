import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, Easing, StyleSheet, Dimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, Ellipse, Circle, Rect, G } from 'react-native-svg';
import { color as C } from '@/theme/tokens';

const AG = Animated.createAnimatedComponent(G);
const { width: W, height: H } = Dimensions.get('window');

const CAPTIONS = [
  'Finding verified pros near you…',
  'Trusted plumbers, electricians & stylists',
  'Upfront prices · 30-day guarantee',
  'Setting things up…',
];

/* ---------------------------------------------------------------- */

export function SplashScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: C.brandDark }}>
      <StatusBar style="light" />

      {/* brand gradient background */}
      <Svg style={StyleSheet.absoluteFill} width={W} height={H}>
        <Defs>
          <RadialGradient id="bg" cx="50%" cy="0%" r="120%">
            <Stop offset="0" stopColor="#0E8A78" />
            <Stop offset="0.42" stopColor={C.brand} />
            <Stop offset="1" stopColor={C.brandDark} />
          </RadialGradient>
        </Defs>
        <Rect width={W} height={H} fill="url(#bg)" />
      </Svg>

      <Glyphs />

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
        <Logo />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', marginTop: 30, height: 168 }}>
          <Worker index={0}><PlumberSvg /></Worker>
          <Worker index={1}><TechSvg /></Worker>
          <Worker index={2}><SalonSvg /></Worker>
        </View>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 56, paddingHorizontal: 44, alignItems: 'center' }}>
        <Progress />
        <Caption />
      </View>
    </View>
  );
}

/* ----------------------------- logo ----------------------------- */

function Logo() {
  const s = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(s, { toValue: 1, duration: 700, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(s, { toValue: 1.05, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(s, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();
  }, [s]);
  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View
        style={{
          width: 76, height: 76, borderRadius: 21, backgroundColor: C.accent,
          alignItems: 'center', justifyContent: 'center', transform: [{ scale: s }],
          shadowColor: C.accent, shadowOpacity: 0.55, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 10,
        }}
      >
        <Animated.Text style={{ fontFamily: 'SpaceGrotesk_700Bold', color: '#fff', fontSize: 42, marginTop: -4 }}>F</Animated.Text>
      </Animated.View>
      <Animated.Text style={{ fontFamily: 'SpaceGrotesk_700Bold', color: '#fff', fontSize: 32, letterSpacing: -0.5, marginTop: 13 }}>Fixora</Animated.Text>
      <Animated.Text style={{ fontFamily: 'Inter_500Medium', color: C.brandMint, fontSize: 13, marginTop: 2 }}>Home services, sorted.</Animated.Text>
    </View>
  );
}

/* --------------------------- worker wrap ------------------------- */

function Worker({ index, children }: { index: number; children: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const d = 500 + index * 350;
    Animated.timing(a, { toValue: 1, duration: 750, delay: d, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
    const id = setTimeout(() => {
      Animated.loop(Animated.timing(bob, { toValue: 1, duration: 3300, easing: Easing.inOut(Easing.ease), useNativeDriver: true })).start();
    }, d + 750);
    return () => clearTimeout(id);
  }, [a, bob, index]);
  const ty = Animated.add(
    a.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }),
    bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -6, 0] })
  );
  const scale = a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  return <Animated.View style={{ opacity: a, transform: [{ translateY: ty }, { scale }] }}>{children}</Animated.View>;
}

/* ------------------------- tool loop hook ------------------------ */

function useLoop(duration: number, linear = false) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(v, { toValue: 1, duration, easing: linear ? Easing.linear : Easing.inOut(Easing.ease), useNativeDriver: false })
    ).start();
  }, [v, duration, linear]);
  return v;
}

/* =========================== PLUMBER (woman) ==================== */

function PlumberSvg() {
  const wv = useLoop(2000);
  const rot = wv.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-10, 16, -10] });
  return (
    <Svg width={90} height={150} viewBox="0 0 116 192">
      <Defs>
        <LinearGradient id="pSkin" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#F3C6A0" /><Stop offset="1" stopColor="#DC9F73" /></LinearGradient>
        <LinearGradient id="pHair" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#4A3528" /><Stop offset="1" stopColor="#2C1E16" /></LinearGradient>
        <LinearGradient id="pSuit" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#0E8A78" /><Stop offset="1" stopColor="#075446" /></LinearGradient>
        <LinearGradient id="pTee" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FDFEFE" /><Stop offset="1" stopColor="#D6DEDB" /></LinearGradient>
        <LinearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#D4DADD" /><Stop offset="1" stopColor="#8A938F" /></LinearGradient>
      </Defs>
      <Ellipse cx="58" cy="184" rx="33" ry="6" fill="#063F36" opacity={0.45} />
      <Path d="M46 126h12v46a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3z" fill="url(#pSuit)" />
      <Path d="M58 126h12v46a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3z" fill="#0A6354" />
      <Path d="M49 150h9M61 150h8" stroke="#053F34" strokeWidth={1.4} strokeLinecap="round" />
      <Rect x="40" y="172" width="20" height="11" rx="4" fill="#232B2F" /><Rect x="42" y="173" width="14" height="3" rx="1.5" fill="#39444A" />
      <Rect x="58" y="172" width="20" height="11" rx="4" fill="#1B2226" /><Rect x="60" y="173" width="14" height="3" rx="1.5" fill="#2E383E" />
      <Path d="M40 94q18-9 36 0l1 40q-19 8-38 0z" fill="url(#pTee)" />
      <Path d="M43 98C33 106 31 116 33 126" stroke="url(#pTee)" strokeWidth={12} fill="none" strokeLinecap="round" />
      <Path d="M33 122l0 6" stroke="url(#pSkin)" strokeWidth={10} strokeLinecap="round" /><Circle cx="33" cy="130" r="6.2" fill="url(#pSkin)" />
      <Path d="M73 98C85 94 92 82 88 70" stroke="url(#pTee)" strokeWidth={12} fill="none" strokeLinecap="round" />
      <Circle cx="88" cy="66" r="6.2" fill="url(#pSkin)" />
      <Path d="M42 110q16-8 32 0l0 20a9 9 0 0 1-9 9H51a9 9 0 0 1-9-9z" fill="url(#pSuit)" />
      <Rect x="49" y="96" width="18" height="22" rx="3" fill="url(#pSuit)" />
      <Path d="M51 96 46 84M65 96 70 84" stroke="url(#pSuit)" strokeWidth={5} strokeLinecap="round" />
      <Circle cx="47" cy="85" r="2.2" fill="#F6C948" /><Circle cx="69" cy="85" r="2.2" fill="#F6C948" />
      <Rect x="53" y="102" width="10" height="11" rx="2" fill="#0A6B5C" /><Path d="M53 106h10" stroke="#053F34" strokeWidth={1} />
      <AG rotation={rot} originX={88} originY={62}>
        <Rect x="84" y="40" width="7.5" height="30" rx="3.5" fill="url(#steel)" />
        <Path d="M80 44h16v-9h-6l-1-6h-9z" fill="url(#steel)" stroke="#7E8883" strokeWidth={1} />
        <Path d="M82 35h2M86 35h2M90 35h2" stroke="#6E7873" strokeWidth={1.4} />
      </AG>
      <Path d="M52 74h12v12a6 6 0 0 1-12 0z" fill="#D89C70" />
      <Ellipse cx="58" cy="56" rx="19" ry="22" fill="url(#pSkin)" />
      <Circle cx="39" cy="57" r="4" fill="url(#pSkin)" /><Circle cx="77" cy="57" r="4" fill="url(#pSkin)" />
      <Path d="M38 58C36 32 80 32 78 58c3-18-8-30-20-30S35 40 38 58z" fill="url(#pHair)" />
      <Circle cx="58" cy="26" r="8" fill="url(#pHair)" />
      <Path d="M40 60q-3-16 8-24M76 60q3-16-8-24" stroke="url(#pHair)" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Path d="M47 51q5-3 9 0M60 51q5-3 9 0" stroke="#4A3528" strokeWidth={2} fill="none" strokeLinecap="round" />
      <Ellipse cx="51" cy="57" rx="3" ry="2.3" fill="#fff" /><Circle cx="51.6" cy="57.3" r="1.7" fill="#3A2A22" />
      <Ellipse cx="65" cy="57" rx="3" ry="2.3" fill="#fff" /><Circle cx="64.4" cy="57.3" r="1.7" fill="#3A2A22" />
      <Path d="M58 58l-1.5 6q1.5 1.5 3 0" stroke="#C8966C" strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Path d="M53 67q5 4 10 0q-5 2-10 0z" fill="#C8674A" />
      <Ellipse cx="47" cy="63" rx="3" ry="1.7" fill="#E89A74" opacity={0.4} /><Ellipse cx="69" cy="63" rx="3" ry="1.7" fill="#E89A74" opacity={0.4} />
    </Svg>
  );
}

/* =========================== TECHNICIAN (man) =================== */

function TechSvg() {
  const dv = useLoop(360, true);
  const spin = dv.interpolate({ inputRange: [0, 1], outputRange: [0, 360] });
  return (
    <Svg width={92} height={152} viewBox="0 0 116 192">
      <Defs>
        <LinearGradient id="tSkin" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#E8B485" /><Stop offset="1" stopColor="#C78F5F" /></LinearGradient>
        <LinearGradient id="tHiVis" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FF9A5A" /><Stop offset="1" stopColor="#E85C1A" /></LinearGradient>
        <LinearGradient id="tPant" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3A4A5C" /><Stop offset="1" stopColor="#232E3A" /></LinearGradient>
        <LinearGradient id="tHat" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFD95B" /><Stop offset="1" stopColor="#E0A92E" /></LinearGradient>
        <LinearGradient id="drill" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FF9A5A" /><Stop offset="1" stopColor="#D9541A" /></LinearGradient>
      </Defs>
      <Ellipse cx="58" cy="184" rx="34" ry="6" fill="#063F36" opacity={0.45} />
      <Path d="M45 128h13v46a3 3 0 0 1-3 3h-8a3 3 0 0 1-2-3z" fill="url(#tPant)" />
      <Path d="M58 128h13v46a3 3 0 0 1-2 3h-8a3 3 0 0 1-3-3z" fill="#1E2833" />
      <Path d="M47 152h10M61 152h9" stroke="#1A232D" strokeWidth={1.4} strokeLinecap="round" />
      <Rect x="39" y="172" width="21" height="11" rx="4" fill="#191E22" /><Rect x="41" y="173" width="15" height="3" rx="1.5" fill="#2E363B" />
      <Rect x="57" y="172" width="21" height="11" rx="4" fill="#13171A" /><Rect x="59" y="173" width="15" height="3" rx="1.5" fill="#262D32" />
      <Path d="M38 96q20-10 40 0l2 34a10 10 0 0 1-10 10H46a10 10 0 0 1-10-10z" fill="url(#tHiVis)" />
      <Path d="M58 92v48" stroke="#C94C16" strokeWidth={2} />
      <Path d="M40 112h36M40 120h36" stroke="#F2F4F3" strokeWidth={3.5} opacity={0.85} />
      <Path d="M48 96 58 104 68 96" stroke="#C94C16" strokeWidth={2} fill="none" />
      <Rect x="40" y="128" width="9" height="7" rx="1.5" fill="#D9541A" />
      <Path d="M40 100C30 108 29 118 31 128" stroke="url(#tHiVis)" strokeWidth={12.5} fill="none" strokeLinecap="round" />
      <Path d="M31 123l0 7" stroke="#2A323B" strokeWidth={7} /><Circle cx="31" cy="131" r="6.3" fill="url(#tSkin)" />
      <Path d="M76 100C88 106 92 116 90 126" stroke="url(#tHiVis)" strokeWidth={12.5} fill="none" strokeLinecap="round" />
      <Circle cx="90" cy="128" r="6.3" fill="url(#tSkin)" />
      <Rect x="84" y="112" width="20" height="13" rx="4" fill="url(#drill)" />
      <Path d="M90 125l-3 10h7l2-10z" fill="#3A2A22" />
      <Rect x="86" y="126" width="12" height="7" rx="2" fill="#F6C948" />
      <Rect x="103" y="115" width="6" height="7" rx="2" fill="#495A64" />
      <AG rotation={spin} originX={112.5} originY={118.3}>
        <Rect x="108" y="117" width="9" height="2.6" rx="1.3" fill="#9AA3A8" />
      </AG>
      <Path d="M52 74h12v12a6 6 0 0 1-12 0z" fill="#C78F5F" />
      <Ellipse cx="58" cy="56" rx="18.5" ry="21.5" fill="url(#tSkin)" />
      <Circle cx="39.5" cy="57" r="3.8" fill="url(#tSkin)" /><Circle cx="76.5" cy="57" r="3.8" fill="url(#tSkin)" />
      <Path d="M40 52q-2-10 4-16M76 52q2-10-4-16" stroke="#241B14" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M34 42a24 24 0 0 1 48 0v2H34z" fill="url(#tHat)" />
      <Rect x="32" y="42" width="52" height="5" rx="2.5" fill="#E0A92E" />
      <Path d="M58 20v2M48 23l1 3M68 23l-1 3" stroke="#E0A92E" strokeWidth={2} strokeLinecap="round" />
      <Path d="M44 64q14 10 28 0q-5 11-14 11t-14-11z" fill="#6B5240" opacity={0.35} />
      <Path d="M47 52q5-2 9 0M60 52q5-2 9 0" stroke="#2C2017" strokeWidth={2} fill="none" strokeLinecap="round" />
      <Ellipse cx="51" cy="57" rx="2.9" ry="2.2" fill="#fff" /><Circle cx="51.4" cy="57.3" r="1.6" fill="#2C2017" />
      <Ellipse cx="65" cy="57" rx="2.9" ry="2.2" fill="#fff" /><Circle cx="64.6" cy="57.3" r="1.6" fill="#2C2017" />
      <Path d="M58 58l-1.5 6q1.5 1.5 3 0" stroke="#A8744C" strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Path d="M53 67q5 3 10 0" stroke="#9A5438" strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/* =========================== SALON (woman) ===================== */

function SalonSvg() {
  const sv = useLoop(1050);
  const b1 = sv.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-9, 3, -9] });
  const b2 = sv.interpolate({ inputRange: [0, 0.5, 1], outputRange: [9, -3, 9] });
  return (
    <Svg width={90} height={150} viewBox="0 0 116 192">
      <Defs>
        <LinearGradient id="sSkin" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#EEBD93" /><Stop offset="1" stopColor="#D19A6E" /></LinearGradient>
        <LinearGradient id="sHair" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#7A3B22" /><Stop offset="1" stopColor="#4A2113" /></LinearGradient>
        <LinearGradient id="sApron" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#12879A" /><Stop offset="1" stopColor="#0A5A66" /></LinearGradient>
        <LinearGradient id="sTee" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#2D3338" /><Stop offset="1" stopColor="#171B1E" /></LinearGradient>
      </Defs>
      <Ellipse cx="58" cy="184" rx="33" ry="6" fill="#063F36" opacity={0.45} />
      <Path d="M47 128h11v46a3 3 0 0 1-3 3h-6a3 3 0 0 1-2-3z" fill="#43354D" />
      <Path d="M58 128h11v46a3 3 0 0 1-2 3h-6a3 3 0 0 1-3-3z" fill="#372B3F" />
      <Rect x="41" y="173" width="19" height="10" rx="4" fill="#201826" /><Rect x="43" y="174" width="13" height="3" rx="1.5" fill="#34283D" />
      <Rect x="58" y="173" width="19" height="10" rx="4" fill="#191320" />
      <Path d="M40 94q18-9 36 0l1 42q-19 8-38 0z" fill="url(#sTee)" />
      <Path d="M43 98C33 106 31 117 33 127" stroke="url(#sTee)" strokeWidth={11.5} fill="none" strokeLinecap="round" />
      <Path d="M33 122l0 6" stroke="url(#sSkin)" strokeWidth={9.5} strokeLinecap="round" /><Circle cx="33" cy="130" r="6" fill="url(#sSkin)" />
      <Path d="M73 98C85 95 91 86 88 76" stroke="url(#sTee)" strokeWidth={11.5} fill="none" strokeLinecap="round" />
      <Circle cx="88" cy="73" r="6" fill="url(#sSkin)" />
      <Path d="M44 104h28l3 30a8 8 0 0 1-8 8H49a8 8 0 0 1-8-8z" fill="url(#sApron)" />
      <Path d="M50 100 44 90M66 100 72 90" stroke="url(#sApron)" strokeWidth={4} strokeLinecap="round" />
      <Path d="M58 112v22" stroke="#0A5A66" strokeWidth={1.6} />
      <Rect x="50" y="120" width="16" height="10" rx="2" fill="#0E6E7D" />
      <G rotation={-12} originX={27} originY={130}>
        <Rect x="18" y="124" width="15" height="4.5" rx="1.5" fill="#EFE9DF" />
        <Path d="M19 128.5v4M22 128.5v4M25 128.5v4M28 128.5v4M31 128.5v4" stroke="#C9C2B7" strokeWidth={1.4} />
      </G>
      <AG rotation={b1} originX={74} originY={66}>
        <Circle cx="68" cy="72" r="4.5" fill="none" stroke="#8A939A" strokeWidth={2.4} />
        <Path d="M70 69 90 48" stroke="#C6CED2" strokeWidth={2.8} strokeLinecap="round" />
      </AG>
      <AG rotation={b2} originX={74} originY={66}>
        <Circle cx="80" cy="72" r="4.5" fill="none" stroke="#8A939A" strokeWidth={2.4} />
        <Path d="M78 69 58 48" stroke="#C6CED2" strokeWidth={2.8} strokeLinecap="round" />
      </AG>
      <Circle cx="74" cy="66" r="1.6" fill="#6E7781" />
      <Path d="M52 74h12v12a6 6 0 0 1-12 0z" fill="#D19A6E" />
      <Ellipse cx="58" cy="56" rx="18.5" ry="21.5" fill="url(#sSkin)" />
      <Circle cx="39.5" cy="57" r="3.8" fill="url(#sSkin)" /><Circle cx="76.5" cy="57" r="3.8" fill="url(#sSkin)" />
      <Path d="M37 60C34 30 82 30 79 60l2 14q3-20-4-34C72 26 62 24 58 24s-14 2-19 16c-7 14-4 34-4 34z" fill="url(#sHair)" />
      <Path d="M37 60q-3 14 2 24l5-2q-5-10-3-22z" fill="url(#sHair)" />
      <Path d="M79 60q3 14-2 24l-5-2q5-10 3-22z" fill="url(#sHair)" />
      <Path d="M42 44q16-12 32 0" stroke="#5A2A18" strokeWidth={2} fill="none" opacity={0.5} />
      <Path d="M47 51q5-3 9 0M60 51q5-3 9 0" stroke="#5A2A18" strokeWidth={2} fill="none" strokeLinecap="round" />
      <Ellipse cx="51" cy="57" rx="3" ry="2.3" fill="#fff" /><Circle cx="51.6" cy="57.3" r="1.7" fill="#3A2016" />
      <Ellipse cx="65" cy="57" rx="3" ry="2.3" fill="#fff" /><Circle cx="64.4" cy="57.3" r="1.7" fill="#3A2016" />
      <Path d="M58 58l-1.5 6q1.5 1.5 3 0" stroke="#C0875C" strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Path d="M53 67q5 4 10 0q-5 2-10 0z" fill="#C85C52" />
      <Ellipse cx="47" cy="63" rx="3" ry="1.7" fill="#E88A74" opacity={0.4} /><Ellipse cx="69" cy="63" rx="3" ry="1.7" fill="#E88A74" opacity={0.4} />
    </Svg>
  );
}

/* --------------------------- progress --------------------------- */

function Progress() {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.timing(p, { toValue: 1, duration: 3600, easing: Easing.inOut(Easing.ease), useNativeDriver: false })).start();
  }, [p]);
  const width = p.interpolate({ inputRange: [0, 0.7, 1], outputRange: ['6%', '92%', '100%'] });
  return (
    <View style={{ width: '100%', height: 6, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
      <Animated.View style={{ height: '100%', borderRadius: 6, backgroundColor: C.accent, width }} />
    </View>
  );
}

/* ---------------------------- caption --------------------------- */

function Caption() {
  const [i, setI] = useState(0);
  const o = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const id = setInterval(() => {
      Animated.timing(o, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        setI((x) => (x + 1) % CAPTIONS.length);
        Animated.timing(o, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      });
    }, 1900);
    return () => clearInterval(id);
  }, [o]);
  return (
    <Animated.Text style={{ opacity: o, marginTop: 15, color: '#DCEFE9', fontFamily: 'Inter_500Medium', fontSize: 12.5 }}>
      {CAPTIONS[i]}
    </Animated.Text>
  );
}

/* ---------------------- drifting background --------------------- */

const GLYPHS = [
  { d: 'M12 3C9 8 6 11 6 14a6 6 0 0 0 12 0c0-3-3-6-6-11Z', left: 0.14, top: 0.26, size: 26, dur: 7000, delay: 0 },
  { d: 'M13 2 4 14h6l-1 8 9-12h-6l1-8Z', left: 0.82, top: 0.3, size: 24, dur: 8000, delay: 1200 },
  { d: 'M21 6a5 5 0 0 1-6 6L8 19l-3-3 7-7a5 5 0 0 1 6-6l-2.5 2.5L18 8l1.5-1.5L21 6Z', left: 0.08, top: 0.62, size: 28, dur: 9000, delay: 600 },
  { d: 'M6 6l12 12M6 18 18 6M8 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm0 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z', left: 0.86, top: 0.66, size: 26, dur: 7600, delay: 1800 },
  { d: 'M12 3C9 8 6 11 6 14a6 6 0 0 0 12 0c0-3-3-6-6-11Z', left: 0.5, top: 0.12, size: 20, dur: 8600, delay: 900 },
];

function Glyphs() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {GLYPHS.map((g, idx) => (
        <Glyph key={idx} {...g} />
      ))}
    </View>
  );
}

function Glyph({ d, left, top, size, dur, delay }: { d: string; left: number; top: number; size: number; dur: number; delay: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const id = setTimeout(() => {
      Animated.loop(Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true })).start();
    }, delay);
    return () => clearTimeout(id);
  }, [v, dur, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [16, -60] });
  const opacity = v.interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 0.13, 0.13, 0] });
  return (
    <Animated.View style={{ position: 'absolute', left: left * W, top: top * H, opacity, transform: [{ translateY }] }}>
      <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={d} fill="#EAFBF5" /></Svg>
    </Animated.View>
  );
}
