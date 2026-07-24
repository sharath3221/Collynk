import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useMatchStore } from '../../store/useMatchStore';

export default function MatchFoundScreen() {
  const router = useRouter();
  const { matchId, callType } = useMatchStore();

  useEffect(() => {
    // Navigate to the appropriate call screen after a short delay
    const timer = setTimeout(() => {
      // Pass the matchId to the call room if needed in the future
      router.replace(`/call/${callType}`);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View className="flex-1 bg-primary items-center justify-center">
      <View className="items-center px-6">

        <View className="w-32 h-32 bg-white rounded-full items-center justify-center mb-8 shadow-xl">
          <MaterialIcons name="handshake" size={64} color="#4648d4" />
        </View>

        <Text className="text-[32px] font-bold text-white mb-2 text-center">Match Found!</Text>
        <Text className="text-[18px] text-white/80 text-center font-medium">
          Connecting you now...
        </Text>

      </View>
    </View>
  );
}
