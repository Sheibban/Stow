import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '../components/ui/text';

export default function Home() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="mx-auto w-full max-w-2xl flex-1 justify-center px-8">
        <Text accessibilityRole="header" className="text-5xl font-bold tracking-tight">
          Stow
        </Text>
        <Text className="mt-3 text-lg text-muted-foreground">Home inventory</Text>
      </View>
    </SafeAreaView>
  );
}
