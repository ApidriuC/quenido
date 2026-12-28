import { StyleSheet, View } from 'react-native';
import { BirdIcon } from '../art/Bird';
import { Overlay } from '../components/Overlay';
import { color, plumes } from '../theme/theme';
import { useAway } from './useAway';

// Tapa la pantalla al salir para que la plata no se vea en la foto que guarda el iPhone de cada app abierta.
export function PrivacyCover() {
  return useAway() ? <Overlay><View style={styles.cover}><BirdIcon plume={plumes.azul} size={150} /></View></Overlay> : null;
}

const styles = StyleSheet.create({ cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: color.pink } });
