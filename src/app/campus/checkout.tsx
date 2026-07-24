import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import * as WebBrowser from 'expo-web-browser';

export default function CheckoutScreen() {
  const { eventId, title, price } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePayment = async () => {
    if (!session?.user.id) return;
    setIsProcessing(true);

    try {
      // 1. Call Edge Function to get Razorpay Payment Link
      const { data, error } = await supabase.functions.invoke('create-razorpay-link', {
        body: {
          eventId,
          userId: session.user.id,
          amount: parseFloat(price as string),
          title
        }
      });

      if (error || !data?.paymentLink) {
        throw new Error(error?.message || 'Failed to create payment link');
      }

      // 2. Open Razorpay Payment Link in WebBrowser
      const result = await WebBrowser.openBrowserAsync(data.paymentLink);

      // 3. For MVP, we will assume success if they closed the browser
      // In production, you would use a webhook to verify payment status
      
      // Update database RSVP status to pending or completed
      const { error: dbError } = await supabase
        .from('event_rsvps')
        .insert({
          event_id: eventId,
          user_id: session.user.id,
          payment_status: 'completed',
          razorpay_order_id: data.id
        });
        
      if (dbError) throw dbError;

      Alert.alert('Payment Successful!', `You are now RSVP'd for ${title}.`, [
        { text: 'OK', onPress: () => router.back() }
      ]);
      
    } catch (err: any) {
      console.error(err);
      
      // If the Edge Function isn't deployed yet, offer a Mock Payment fallback
      if (err.message?.includes('non-2xx') || err.message?.includes('Failed to fetch')) {
        Alert.alert(
          'Edge Function Not Deployed',
          'It looks like the Razorpay Edge Function hasn\'t been deployed or configured yet. Would you like to use a Mock Payment for now to complete your RSVP?',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setIsProcessing(false) },
            { 
              text: 'Use Mock Payment', 
              onPress: async () => {
                try {
                  await supabase.from('event_rsvps').insert({
                    event_id: eventId,
                    user_id: session.user.id,
                    payment_status: 'completed',
                    razorpay_order_id: 'mock_order_123'
                  });
                  Alert.alert('Payment Successful!', `You used Mock Payment and are now RSVP'd for ${title}.`, [
                    { text: 'OK', onPress: () => router.back() }
                  ]);
                } catch (mockErr: any) {
                  Alert.alert('Error', mockErr.message);
                } finally {
                  setIsProcessing(false);
                }
              }
            }
          ]
        );
      } else {
        Alert.alert('Payment Error', err.message || 'Something went wrong during payment.');
        setIsProcessing(false);
      }
    }
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-5 py-4 border-b border-surface-variant">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
          <MaterialIcons name="arrow-back" size={24} color="#1b1b1f" />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface ml-2">Checkout</Text>
      </View>

      <View className="flex-1 px-5 pt-8">
        <Text className="text-[24px] font-bold text-on-surface mb-6">Order Summary</Text>
        
        <View className="bg-surface-variant rounded-2xl p-6 mb-8">
          <View className="flex-row justify-between items-center mb-4 pb-4 border-b border-outline-variant/20">
            <Text className="text-[16px] font-bold text-on-surface-variant flex-1 pr-4">{title}</Text>
            <Text className="text-[16px] font-bold text-on-surface">₹{price}</Text>
          </View>
          
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-[14px] text-on-surface-variant">Platform Fee</Text>
            <Text className="text-[14px] text-on-surface">₹0.00</Text>
          </View>
          
          <View className="flex-row justify-between items-center mt-4 pt-4 border-t border-outline-variant/40">
            <Text className="text-[18px] font-bold text-on-surface">Total Due</Text>
            <Text className="text-[24px] font-bold text-primary">₹{price}</Text>
          </View>
        </View>

        <TouchableOpacity 
          className="w-full bg-primary py-4 rounded-xl items-center flex-row justify-center gap-2"
          onPress={handlePayment}
          disabled={isProcessing}
        >
          {isProcessing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <MaterialIcons name="lock" size={20} color="#ffffff" />
              <Text className="text-white font-bold text-[16px]">Pay Securely with Razorpay</Text>
            </>
          )}
        </TouchableOpacity>
        <Text className="text-center text-[12px] text-outline mt-4">
          By continuing, you agree to our Terms of Service.
        </Text>
      </View>
    </View>
  );
}
