import './global.css';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import { TypographyProvider } from './src/ui/Typography';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <TypographyProvider><AppNavigator /></TypographyProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
