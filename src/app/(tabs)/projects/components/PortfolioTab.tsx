import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, ActivityIndicator } from 'react-native';
import { BlurView } from 'expo-blur';
import { useColorScheme } from 'nativewind';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../../../lib/supabase';

export default function PortfolioTab() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [portfolioItems, setPortfolioItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const fetchPortfolio = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('project_portfolio')
        .select(`
          *,
          project:project_id (title, category, difficulty)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPortfolioItems(data || []);
    } catch (error) {
      console.error('Error fetching portfolio:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderPortfolioCard = ({ item }: { item: any }) => (
    <View className="mb-6 rounded-3xl overflow-hidden border border-outline/30 shadow-sm">
      <BlurView 
        intensity={isDark ? 30 : 60} 
        tint={isDark ? 'dark' : 'light'} 
      >
        <View className="p-5">
          <View className="flex-row items-center mb-3">
          <View className="w-12 h-12 bg-primary/20 rounded-xl items-center justify-center mr-4">
            <MaterialIcons name="emoji-events" size={24} color="#FFC107" />
          </View>
          <View className="flex-1">
            <Text className="text-lg font-bold text-on-surface mb-1">{item.project?.title}</Text>
            <Text className="text-xs text-primary font-bold">{item.custom_role || 'Contributor'}</Text>
          </View>
          {item.is_featured && (
            <MaterialIcons name="star" size={20} color="#FFC107" />
          )}
        </View>

        <Text className="text-sm text-on-surface-variant leading-5 mb-4">
          {item.custom_description || 'Contributed to the successful completion of this project.'}
        </Text>

        <View className="flex-row justify-between items-center mt-2 pt-4 border-t border-outline/20">
          <Text className="text-xs text-on-surface-variant font-medium">{item.project?.category}</Text>
          <Text className="text-xs text-on-surface-variant font-medium">{item.project?.difficulty}</Text>
        </View>
        </View>
      </BlurView>
    </View>
  );

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  return (
    <View className="flex-1">
      <FlatList
        data={portfolioItems}
        keyExtractor={(item) => item.id}
        renderItem={renderPortfolioCard}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="items-center justify-center py-10 mt-10">
            <View className="w-20 h-20 bg-surface-variant/50 rounded-full items-center justify-center mb-4">
              <MaterialIcons name="workspace-premium" size={40} color={isDark ? '#555' : '#ccc'} />
            </View>
            <Text className="text-on-surface font-bold text-lg mb-2">Your Portfolio is Empty</Text>
            <Text className="text-on-surface-variant text-sm text-center px-10">
              Complete projects and add them to your portfolio to showcase your skills to peers and recruiters!
            </Text>
          </View>
        }
      />
    </View>
  );
}
