import { View } from 'react-native';
import { Button, ErrorText, Text } from './ui';

type ConfirmProps = { question: string; yes: string; no: string; busy: boolean; error: string; onYes: () => void; onNo: () => void };

export const Confirm = ({ question, yes, no, busy, error, onYes, onNo }: ConfirmProps) => (
  <View style={{ gap: 10, marginTop: 10 }}>
    <Text>{question}</Text><ErrorText>{error}</ErrorText>
    <View style={{ flexDirection: 'row', gap: 10 }}><Button label={yes} look="danger" height={48} busy={busy} onPress={onYes} style={{ flex: 1, paddingHorizontal: 8 }} /><Button label={no} height={48} onPress={onNo} style={{ flex: 1, paddingHorizontal: 8 }} /></View>
  </View>
);
