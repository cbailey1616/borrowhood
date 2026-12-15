import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';
import ActionSheet from './ActionSheet';
import ActionButton from './ActionButton';

export default function BlockedPeople() {
  const { user } = useAuth();
  return user?.id ? <BlockList key={user.id} /> : null;
}

function BlockList() {
  const [people, setPeople] = useState([]);
  const [after, setAfter] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState('load');
  const [error, setError] = useState(null);
  const revision = useRef(0);
  const load = useCallback(async cursor => {
    const turn = ++revision.current;
    setError(null);
    setBusy('load');
    try {
      const result = await api.getBlockedUsers(cursor);
      if (turn !== revision.current) return;
      setPeople(previous => cursor ? previous.concat(result.people) : result.people);
      setAfter(result.next);
    } catch {
      if (turn === revision.current) setError('load');
    } finally {
      if (turn === revision.current) setBusy(null);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    setPeople([]);
    setAfter(null);
    setSelected(null);
    load();
    return () => { revision.current++; };
  }, [load]));

  const unblock = async person => {
    const turn = ++revision.current;
    setSelected(null);
    setBusy(person.id);
    setError(null);
    try {
      await api.unblockUser(person.id);
      if (turn === revision.current) setPeople(rows => rows.filter(row => row.id !== person.id));
    } catch {
      if (turn === revision.current) setError(person.id);
    } finally {
      if (turn === revision.current) setBusy(null);
    }
  };

  return <View style={styles.list}>
    <Text accessibilityRole="header" style={styles.title}>Blocked people</Text>
    {people.map(person => <View key={person.id}>
      <View style={styles.row}>
        <Text style={styles.name}>{person.name}</Text>
        <ActionButton label="Unblock" accessibilityLabel={`Unblock ${person.name}`} disabled={!!busy}
          loading={busy === person.id} onPress={() => setSelected(person)} />
      </View>
      {error === person.id && <Text accessibilityRole="alert" style={styles.error}>Couldn’t confirm the change. Try again.</Text>}
    </View>)}
    {busy === 'load' ? <Text style={styles.hint}>Loading blocked people…</Text>
      : error === 'load' ? <>
        <Text accessibilityRole="alert" style={styles.error}>Couldn’t load blocked people.</Text>
        <ActionButton label="Try again" onPress={() => load(after)} />
      </> : after ? <ActionButton label="Show more" onPress={() => load(after)} disabled={!!busy} />
        : !people.length && <Text style={styles.hint}>You haven’t blocked anyone.</Text>}
    {selected && <ActionSheet isVisible title={`Unblock ${selected.name}?`}
      message="They may be able to message you again and see posts you share with them."
      cancelLabel="Keep blocked" onClose={() => setSelected(null)}
      actions={[{ label: 'Unblock person', onPress: () => unblock(selected) }]} />}
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: SPACING.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm },
  name: { ...TYPOGRAPHY.body, color: COLORS.text, flexGrow: 1, flexBasis: 100 },
  title: { ...TYPOGRAPHY.headline, color: COLORS.text },
  hint: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
  error: { ...TYPOGRAPHY.subheadline, color: COLORS.danger },
});
