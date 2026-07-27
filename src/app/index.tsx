import { View, ActivityIndicator } from 'react-native';

export default function Index() {
  // Navigation is handled automatically by AuthGuard in _layout.tsx.
  // This screen just shows a loading spinner briefly before the redirect happens.
  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="small" color="#4648d4" />
    </View>
  );
}
