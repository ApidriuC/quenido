import { Circle, Path } from 'react-native-svg';

export const Crown = () => (
  <>
    <Path d="M-20 0L-25 -20L-11 -10L0 -27L11 -10L25 -20L20 0C10 4 -10 4 -20 0Z" fill="#ffd63d" stroke="#d98c00" strokeWidth={2.5} strokeLinejoin="round" />
    <Circle cx={-25} cy={-21} r={3.5} fill="#e01e63" /><Circle cy={-28} r={3.5} fill="#e01e63" /><Circle cx={25} cy={-21} r={3.5} fill="#e01e63" />
  </>
);
