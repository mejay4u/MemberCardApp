import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MemberCardScreen from './src/screens/MemberCardScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor="#1a237e" />
      <MemberCardScreen />
    </SafeAreaProvider>
  );
}
