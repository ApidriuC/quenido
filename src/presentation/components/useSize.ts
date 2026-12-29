import { useWindowDimensions } from 'react-native';
import { cellsOf, sizeOf } from '../theme/size';

export const useSize = () => sizeOf(useWindowDimensions().width);
export const useCells = () => cellsOf(useWindowDimensions().width);
