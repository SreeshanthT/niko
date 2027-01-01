import { router } from 'expo-router';
import { Bar, Button, Page, Row, Section, T } from '@/components/ui';
import type { Category } from '@/lib/types';
import { useData } from '@/store';
import { useColors } from '@/theme';

export default function Categories() {
  const data = useData();
  const c = useColors();
  const list = (items: Category[]) => items.map((x, i) => (
    <Row key={x.id} icon={x.icon} title={x.name} detail={x.hidden ? 'Hidden' : x.essential ? 'Essential' : undefined} last={i === items.length - 1}
      onPress={() => router.push({ pathname: '/category-form', params: { id: x.id } })} />
  ));
  return (
    <Page header={<Bar title="Categories" action={<Button label="Add" onPress={() => router.push('/category-form')} />} />}>
      <T color={c.soft}>Essential categories decide how big your emergency fund should be.</T>
      <Section title="Spending">{list(data.categories.filter((x) => x.kind === 'expense'))}</Section>
      <Section title="Income">{list(data.categories.filter((x) => x.kind === 'income'))}</Section>
    </Page>
  );
}
