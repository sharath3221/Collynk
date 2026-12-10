import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import RazorpayCheckout from 'react-native-razorpay';
import { DepositService } from '../../../services/deposit.service';
import { JoinPreviewResponse } from '../../../types/deposits';
import { useAuthStore } from '../../../store/useAuthStore';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { Colors } from '../../../constants/design-tokens';

type CheckoutPhase = 'summary' | 'success' | 'failure';

export default function ProjectDepositCheckoutScreen() {
  const { id, roleId } = useLocalSearchParams();
  const projectId = (Array.isArray(id) ? id[0] : id) as string;
  const selectedRoleId = (Array.isArray(roleId) ? roleId[0] : roleId) as string | undefined;

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [preview, setPreview] = useState<JoinPreviewResponse | null>(null);
  const [phase, setPhase] = useState<CheckoutPhase>('summary');
  const [receipt, setReceipt] = useState<any>(null);
  const [failureReason, setFailureReason] = useState<string>('');

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await DepositService.getJoinPreview(projectId);
      setPreview(data);

      if (data.activeDeposit && data.activeDeposit.payment_status === 'Captured') {
        setReceipt({
          receipt_number: data.activeDeposit.receipt_number,
          order_id: data.activeDeposit.razorpay_order_id,
          payment_id: data.activeDeposit.razorpay_payment_id,
          amount: Number(data.activeDeposit.amount),
          refundable_amount: Number(data.activeDeposit.amount),
          purpose: 'Refundable Project Commitment Deposit',
        });
        setPhase('success');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Unable to load deposit checkout details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId) loadData();
  }, [projectId]);

  const handlePayDeposit = async () => {
    if (!preview || !session?.user) return;

    setProcessing(true);
    let currentOrderId = '';
    try {
      // 1. Always create authoritative Razorpay order on backend (amount read strictly from DB)
      const order = await DepositService.createDepositOrder(projectId, selectedRoleId || null);
      currentOrderId = order.order_id;

      if (Platform.OS === 'web' || !RazorpayCheckout?.open) {
        throw new Error(
          'Razorpay native checkout SDK is available in the iOS/Android dev or production APK build. Complete checkout from the mobile app.'
        );
      }

      // 2. Open Razorpay Native Checkout
      const rzpResponse = await RazorpayCheckout.open({
        description: 'Refundable Project Commitment Deposit',
        image: 'https://jymoarirpptylvuwmtll.supabase.co/storage/v1/object/public/avatars/logo.png',
        currency: order.currency,
        key: order.key_id || process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || '',
        amount: order.amount_paise,
        name: 'Collynk',
        order_id: order.order_id,
        prefill: {
          email: session.user.email || 'student@collynk.app',
          contact: '9999999999',
          name: session.user.user_metadata?.full_name || 'Student',
        },
        theme: { color: Colors.primary },
        notes: {
          project_id: projectId,
          purpose: 'Refundable Project Commitment Deposit',
        },
      });

      // 3. Verify cryptographic signature & payment capture status strictly on backend
      const verification = await DepositService.verifyDepositPayment({
        projectId,
        razorpay_order_id: rzpResponse.razorpay_order_id,
        razorpay_payment_id: rzpResponse.razorpay_payment_id,
        razorpay_signature: rzpResponse.razorpay_signature,
        roleId: selectedRoleId || null,
      });

      setReceipt(verification.receipt || {
        receipt_number: verification.deposit.receipt_number,
        order_id: verification.deposit.razorpay_order_id,
        payment_id: verification.deposit.razorpay_payment_id,
        amount: Number(verification.deposit.amount),
        refundable_amount: Number(verification.deposit.amount),
        purpose: 'Refundable Project Commitment Deposit',
      });
      setPhase('success');
    } catch (err: any) {
      const reason =
        err?.description || err?.error?.description || err?.message || 'Payment could not be completed.';
      if (currentOrderId) {
        DepositService.recordPaymentFailure({
          projectId,
          razorpay_order_id: currentOrderId,
          reason,
        }).catch(() => {});
      }
      setFailureReason(reason);
      setPhase('failure');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Deposit Checkout" showBack onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  const project = preview?.project;
  const depositAmount = Number(project?.commitment_deposit_amount || 0);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title={
          phase === 'success'
            ? 'Deposit Confirmed'
            : phase === 'failure'
            ? 'Payment Unsuccessful'
            : 'Step 3: Deposit Checkout'
        }
        showBack
        onBack={() => router.back()}
      />

      <ScrollView className="flex-1 px-5 pt-6" contentContainerStyle={{ paddingBottom: 80 }}>
        {phase === 'success' && (
          <View className="items-center">
            <View className="w-20 h-20 rounded-full bg-success/15 items-center justify-center mb-4">
              <MaterialIcons name="verified" size={44} color={Colors.success} />
            </View>
            <Text className="text-2xl font-bold text-on-surface text-center mb-2">
              Membership Activated!
            </Text>
            <Text className="text-sm text-on-surface-variant text-center mb-6 leading-5">
              Your refundable commitment deposit for &quot;{project?.title}&quot; has been verified securely on our server.
            </Text>

            <View className="w-full p-5 rounded-3xl bg-surface border border-outline-variant/20 gap-3 mb-6">
              <View className="flex-row justify-between pb-2 border-b border-outline-variant/15">
                <Text className="text-xs text-on-surface-variant">Receipt Number</Text>
                <Text className="text-xs font-bold text-on-surface">{receipt?.receipt_number || 'Verified'}</Text>
              </View>
              <View className="flex-row justify-between pb-2 border-b border-outline-variant/15">
                <Text className="text-xs text-on-surface-variant">Razorpay Payment ID</Text>
                <Text className="text-xs font-bold text-on-surface">{receipt?.payment_id || '—'}</Text>
              </View>
              <View className="flex-row justify-between pb-2 border-b border-outline-variant/15">
                <Text className="text-xs text-on-surface-variant">Razorpay Order ID</Text>
                <Text className="text-xs font-bold text-on-surface">{receipt?.order_id || '—'}</Text>
              </View>
              <View className="flex-row justify-between pb-2 border-b border-outline-variant/15">
                <Text className="text-xs text-on-surface-variant">Deposit Paid</Text>
                <Text className="text-sm font-bold text-on-surface">₹{receipt?.amount ?? depositAmount}</Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-xs font-bold text-success">Refundable Upon Completion</Text>
                <Text className="text-sm font-bold text-success">₹{receipt?.refundable_amount ?? depositAmount} (100%)</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => router.replace(`/project/${projectId}` as any)}
              className="w-full bg-primary py-4 rounded-2xl items-center mb-3"
            >
              <Text className="text-white font-bold text-base">Enter Project Workspace</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/commitments' as any)}
              className="w-full py-3.5 rounded-2xl border border-primary items-center"
            >
              <Text className="text-primary font-bold text-sm">View Commitment Dashboard</Text>
            </TouchableOpacity>
          </View>
        )}

        {phase === 'failure' && (
          <View className="items-center">
            <View className="w-20 h-20 rounded-full bg-error/15 items-center justify-center mb-4">
              <MaterialIcons name="error-outline" size={44} color={Colors.error} />
            </View>
            <Text className="text-2xl font-bold text-on-surface text-center mb-2">
              Deposit Payment Failed
            </Text>
            <Text className="text-sm text-on-surface-variant text-center mb-4 leading-5">
              Your project membership has NOT been activated because the deposit was not verified.
            </Text>

            <View className="w-full p-4 rounded-2xl bg-error/10 border border-error/25 mb-6">
              <Text className="text-xs font-bold text-error uppercase mb-1">Details</Text>
              <Text className="text-xs text-on-surface-variant leading-5">{failureReason}</Text>
            </View>

            <TouchableOpacity
              onPress={() => setPhase('summary')}
              className="w-full bg-primary py-4 rounded-2xl items-center mb-3"
            >
              <Text className="text-white font-bold text-base">Try Deposit Payment Again</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.back()}
              className="w-full py-3.5 rounded-2xl border border-outline-variant items-center"
            >
              <Text className="text-on-surface font-bold text-sm">Return to Project Info</Text>
            </TouchableOpacity>
          </View>
        )}

        {phase === 'summary' && (
          <View>
            <Text className="text-2xl font-bold text-on-surface mb-1">{project?.title}</Text>
            <Text className="text-xs text-on-surface-variant mb-5">
              Payment Purpose: Refundable Project Commitment Deposit
            </Text>

            {/* Required Exact Display Card */}
            <View className="p-5 rounded-3xl bg-surface border border-outline-variant/25 mb-5 gap-3">
              <View className="flex-row justify-between items-center">
                <Text className="text-sm text-on-surface-variant">Project Commitment Deposit</Text>
                <Text className="text-xl font-bold text-on-surface">₹{depositAmount}</Text>
              </View>
              <View className="flex-row justify-between items-center">
                <Text className="text-sm text-on-surface-variant">Platform / Admin Fee</Text>
                <Text className="text-sm font-bold text-on-surface">₹0</Text>
              </View>
              <View className="h-[1px] bg-outline-variant/20" />
              <View className="flex-row justify-between items-center">
                <Text className="text-sm font-bold text-success">Refund Amount After Completion</Text>
                <Text className="text-xl font-bold text-success">₹{depositAmount}</Text>
              </View>
              <View className="p-3 rounded-xl bg-surface-variant/40 mt-1">
                <Text className="text-xs font-semibold text-on-surface">
                  Payment Purpose: Refundable Project Commitment Deposit
                </Text>
              </View>
            </View>

            {/* Deposit Protection Notice */}
            <View
              style={{
                backgroundColor: isDark ? 'rgba(34, 197, 94, 0.12)' : '#ecfdf5',
                borderColor: 'rgba(34, 197, 94, 0.35)',
                borderWidth: 1,
              }}
              className="p-4 rounded-2xl mb-6 flex-row items-start gap-2.5"
            >
              <MaterialIcons name="verified-user" size={20} color="#16a34a" />
              <View className="flex-1">
                <Text className="text-xs font-bold text-[#16a34a] mb-1">100% Refundable Deposit Protection</Text>
                <Text className="text-[11px] text-on-surface-variant leading-4">
                  • Zero platform or leader fee deduction.{'\n'}
                  • Project leaders cannot withdraw, spend, or confiscate your deposit.{'\n'}
                  • 100% refunded to your original payment method after verified completion or eligible exit.
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={handlePayDeposit}
              disabled={processing}
              className="w-full bg-primary py-4 rounded-2xl items-center flex-row justify-center shadow-sm"
            >
              {processing ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <MaterialIcons name="lock" size={20} color="#ffffff" />
                  <Text className="text-white font-bold text-base ml-2">
                    Pay ₹{depositAmount} Refundable Deposit
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <Text className="text-center text-[11px] text-outline mt-4 leading-4">
              Payments processed via Razorpay and verified server-side. Card/UPI/bank details are never stored by Collynk.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
