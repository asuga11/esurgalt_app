import React, { createContext, useContext } from 'react';
import { Text as NativeText, TextInput as NativeTextInput } from 'react-native';
import { useFonts } from 'expo-font';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';

const TypefaceContext = createContext(false);
const faces = {
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_800ExtraBold',
};
const fontWeightClass = /(?:^|\s)font-(semibold|bold|extrabold|black)(?=\s|$)/g;

export function TypographyProvider({ children }) {
  const [loaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  return <TypefaceContext.Provider value={loaded}>{children}</TypefaceContext.Provider>;
}

export function useTypeface(weight) {
  return useContext(TypefaceContext) ? faces[weight] || 'Nunito_400Regular' : undefined;
}

function useTypography(className, style) {
  let weight;
  const remainingClasses = className?.replace(fontWeightClass, (_, value) => {
    weight = value;
    return ' ';
  });
  const fontFamily = useTypeface(weight);
  return fontFamily ? { className: remainingClasses, style: [{ fontFamily }, style] } : { className, style };
}

export function Text({ className, style, ...props }) {
  const typography = useTypography(className, style);
  return <NativeText {...props} {...typography} />;
}

export function TextInput({ className, style, ...props }) {
  const typography = useTypography(className, style);
  return <NativeTextInput {...props} {...typography} />;
}
