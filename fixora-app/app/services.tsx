import React from 'react';
import { View } from 'react-native';
import { color as C } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { ServiceShelf } from '@/components/Service';
import { useCatalog } from '@/store/catalog';

export default function AllServices() {
  const { categories, services } = useCatalog();
  return (
    <Screen bg={C.surface} header={<Header title="All services" />}>
      <View style={{ gap: 34, paddingTop: 22 }}>
        {categories.map((c) => (
          <ServiceShelf key={c.slug} title={c.label} more={`/category/${c.slug}`} services={services.filter((s) => s.categorySlug === c.slug)} />
        ))}
      </View>
    </Screen>
  );
}
