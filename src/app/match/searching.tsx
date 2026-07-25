import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { useMatchStore } from '../../store/useMatchStore';

export default function SearchingScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type: 'audio' | 'video' }>();
  const callType = type || 'audio';
  
  const { session } = useAuthStore();
  const { status, startSearch, cancelSearch, error } = useMatchStore();

  useEffect(() => {
    if (session?.user.id) {
      startSearch(session.user.id, callType);
    }

    return () => {
      // If component unmounts while still searching, cancel it
      if (useMatchStore.getState().status === 'SEARCHING' && session?.user.id) {
        cancelSearch(session.user.id);
      }
    };
  }, [session?.user.id, callType]);

  useEffect(() => {
    if (status === 'MATCHED') {
      router.replace('/match/found');
    }
  }, [status]);

  const handleCancel = async () => {
    if (session?.user.id) {
      await cancelSearch(session.user.id);
    }
    router.back();
  };

  return (
    <View className="flex-1 bg-surface items-center justify-center">
      <View className="items-center max-w-sm px-6">

        {/* Radar Animation Placeholder */}
        <View className="relative w-48 h-48 items-center justify-center mb-10">
          <View className="absolute w-full h-full bg-[#4648d4]/10 rounded-full border border-[#4648d4]/20" />
          <View className="absolute w-3/4 h-3/4 bg-[#4648d4]/20 rounded-full" />
          <View className="absolute w-1/2 h-1/2 bg-[#4648d4]/30 rounded-full items-center justify-center">
            <MaterialIcons name="radar" size={48} color="#4648d4" />
          </View>
        </View>

        <Text className="text-[26px] font-bold text-on-surface mb-2">Finding a match...</Text>
        <Text className="text-[16px] text-outline text-center mb-10">
          We are looking for someone from your college with similar interests.
        </Text>

        {error ? (
          <Text className="text-[14px] text-error mb-4">{error}</Text>
        ) : (
          <View className="flex-row items-center gap-2 mb-8">
            <ActivityIndicator color="#4648d4" />
            <Text className="text-[14px] font-semibold text-primary">Searching campus network</Text>
          </View>
        )}

        <TouchableOpacity
          className="px-8 py-4 rounded-full border-2 border-outline-variant mb-4"
          onPress={handleCancel}
        >
          <Text className="text-[16px] font-bold text-on-surface-variant">Cancel</Text>
        </TouchableOpacity>

      </View>
    </View>
  );
}
