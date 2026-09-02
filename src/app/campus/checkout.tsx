import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import { CampusService } from '../../services/campus.service';
import RazorpayCheckout from 'react-native-razorpay';

export default function CheckoutScreen() {
  const { eventId, title, price, isTeamEvent } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  
  const [teamName, setTeamName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const parsedPrice = parseFloat(price as string) || 0;
  const isTeam = isTeamEvent === 'true';

  const handlePayment = async () => {
    if (!session?.user.id) return;
    
    if (isTeam && !teamName.trim()) {
      Alert.alert('Required', 'Please enter a team name');
      return;
    }

    setIsProcessing(true);

    try {
      let rzpPaymentId = null;
      let rzpOrderId = null;

      if (parsedPrice > 0) {
        // 1. Get Razorpay Order ID from backend
        const backendUrl = process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL || 'http://10.175.187.86:3000';
        const response = await fetch(`${backendUrl}/api/payments/create-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventId,
            userId: session.user.id,
            amount: parsedPrice
          })
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to create Razorpay order');
        }

        const orderData = await response.json();

        // 2. Open Razorpay Checkout
        const options = {
          description: `RSVP for ${title}`,
          image: 'https://jymoarirpptylvuwmtll.supabase.co/storage/v1/object/public/avatars/logo.png',
          currency: orderData.currency,
          key: process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || '',
          amount: orderData.amount,
          name: 'Collynk',
          order_id: orderData.order_id,
          prefill: {
            email: session.user.email || 'user@example.com',
            contact: '9999999999',
            name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User'
          },
          theme: { color: '#4648d4' }
        };

        const data = await RazorpayCheckout.open(options);
        rzpOrderId = data.razorpay_order_id;
        rzpPaymentId = data.razorpay_payment_id;
      }

      // Handle Database insertions
      let teamId = null;
      if (isTeam) {
        const teamData = await CampusService.createEventTeam(eventId as string, teamName, session.user.id);
        teamId = teamData.id;
      }

      const { error: dbError } = await supabase
        .from('event_rsvps')
        .insert({
          event_id: eventId,
          user_id: session.user.id,
          payment_status: 'completed',
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: rzpPaymentId
        });
        
      if (dbError) throw dbError;

      Alert.alert('Success!', isTeam ? `Team "${teamName}" created successfully!` : `You are now RSVP'd for ${title}.`, [
        { 
          text: 'OK', 
          onPress: () => {
            if (isTeam && teamId) {
              router.replace(`/campus/team/${teamId}` as any);
            } else {
              router.back();
            }
          }
        }
      ]);
      
    } catch (err: any) {
      console.error(err);
      if (err.description || err.message === 'Payment cancelled') {
        Alert.alert('Payment Cancelled', 'You cancelled the payment.');
      } else {
        Alert.alert('Error', err.message || 'Something went wrong.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-5 py-4 border-b border-surface-variant">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
          <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface ml-2">Checkout</Text>
      </View>

      <View className="flex-1 px-5 pt-8">
        <Text className="text-[24px] font-bold text-on-surface mb-6">Order Summary</Text>
        
        <View className="bg-surface-variant rounded-2xl p-6 mb-8">
          {isTeam && (
            <View className="mb-4">
              <Text className="text-[14px] font-bold text-on-surface mb-2">Team Name</Text>
              <TextInput
                className="w-full bg-surface-container-lowest rounded-xl p-4 text-[16px] text-on-surface border border-outline-variant/30"
                placeholder="Enter team name"
                placeholderTextColor="#767586"
                value={teamName}
                onChangeText={setTeamName}
              />
            </View>
          )}

          <View className="flex-row justify-between items-center mb-4 pb-4 border-b border-outline-variant/20">
            <Text className="text-[16px] font-bold text-on-surface-variant flex-1 pr-4">{title}</Text>
            <Text className="text-[16px] font-bold text-on-surface">₹{parsedPrice}</Text>
          </View>
          
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-[14px] text-on-surface-variant">Platform Fee</Text>
            <Text className="text-[14px] text-on-surface">₹0.00</Text>
          </View>
          
          <View className="flex-row justify-between items-center mt-4 pt-4 border-t border-outline-variant/40">
            <Text className="text-[18px] font-bold text-on-surface">Total Due</Text>
            <Text className="text-[24px] font-bold text-primary">₹{parsedPrice}</Text>
          </View>
        </View>

        <TouchableOpacity 
          className="w-full bg-primary py-4 rounded-xl items-center flex-row justify-center gap-2"
          onPress={handlePayment}
          disabled={isProcessing || (isTeam && !teamName.trim())}
        >
          {isProcessing ? (
            <ActivityIndicator color="#1b1b1f" />
          ) : (
            <>
              {parsedPrice > 0 ? (
                <>
                  <MaterialIcons name="lock" size={20} color="#1b1b1f" />
                  <Text className="text-[#1b1b1f] font-bold text-[16px]">Pay Securely with Razorpay</Text>
                </>
              ) : (
                <Text className="text-[#1b1b1f] font-bold text-[16px]">{isTeam ? 'Create Team & Register' : 'Register Now'}</Text>
              )}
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
