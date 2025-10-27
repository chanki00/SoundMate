import { Stack } from 'expo-router';
import { Provider as PaperProvider } from 'react-native-paper';

export default function RootLayout() {
  return (
    <PaperProvider>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
        name="modal"
        options={{ presentation: 'modal', title: '알림' }}
        />
      </Stack>
    </PaperProvider>
  );
}
