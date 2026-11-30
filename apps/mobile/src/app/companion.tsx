import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { CharacterPicker, ColorPicker } from '@/components/companion-picker';
import { Button, Field, Group, Notice } from '@/components/ui';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

export default function Companion() {
  const { profile, saveProfile, t } = useApp();
  const [type, setType] = useState(profile?.characterType ?? 'fox');
  const [color, setColor] = useState(profile?.characterColor ?? 'amber');
  const [name, setName] = useState(profile?.characterName ?? '');
  const [error, setError] = useState('');
  const save = async () => {
    try {
      await saveProfile({
        characterType: type,
        characterColor: color,
        characterName: name.trim() || t.characterNames[type],
      });
      router.back();
    } catch (err) {
      setError(errorText(err, t));
    }
  };
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: S.l, gap: S.l }}
    >
      <CharacterPicker value={type} color={color} onChange={setType} />
      <ColorPicker value={color} onChange={setColor} />
      <Group>
        <Field
          label={t.onboarding.nameLabel}
          value={name}
          onChangeText={setName}
          maxLength={20}
          last
        />
      </Group>
      {error ? <Notice text={error} /> : null}
      <Button label={t.common.save} onPress={() => void save()} />
    </ScrollView>
  );
}
