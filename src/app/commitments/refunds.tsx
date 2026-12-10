import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { DepositService } from '../../services/deposit.service';
import { StudentDashboardData } from '../../types/deposits';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Colors } from '../../constants/design-tokens';

export default function RefundHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await DepositService.getStudentDashboard();
      setData(res);
    } catch (e: any) {
      console.warn('Error loading refund history:', e?.message || e);
      setErrorMsg(e?.message || 'Unable to load refund history right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const deposits = data?.deposits || [];
  const refunds = data?.refunds || [];
  const projectMap = new Map((data?.projects || []).map((p) => [p.project?.id, p.project?.title]));

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Refunds & Payment History" showBack onBack={() => router.back()} />

      {loading && !refreshing ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : errorMsg && !data ? (
        <ErrorState
          title="Could not load refund history"
          description={errorMsg}
          onRetry={loadData}
        />
      ) : (
        <ScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              tintColor={Colors.primary}
            />
          }
        >
          {/* Protection Policy Header */}
          <View
            style={{
              backgroundColor: isDark ? 'rgba(34, 197, 94, 0.12)' : '#ecfdf5',
              borderColor: 'rgba(34, 197, 94, 0.3)',
              borderWidth: 1,
            }}
            className="p-4 rounded-2xl mb-5 flex-row items-start gap-2.5"
          >
            <MaterialIcons name="verified" size={20} color="#16a34a" />
            <Text className="text-xs text-on-surface-variant flex-1 leading-5">
              Every eligible project completion grants a 100% commitment deposit refund with ₹0 platform, leader, or administrative deductions.
            </Text>
          </View>

          <Text className="text-base font-bold text-on-surface mb-3">
            Refund Ledger ({refunds.length})
          </Text>

          {refunds.length === 0 ? (
            <View className="p-5 rounded-2xl bg-surface border border-outline-variant/20 mb-6">
              <Text className="text-sm font-semibold text-on-surface">No refunds initiated yet</Text>
              <Text className="text-xs text-on-surface-variant mt-1">
                When a project finishes verification or an approved exit completes, your 100% deposit refund will appear here with real-time Razorpay tracking.
              </Text>
            </View>
          ) : (
            <View className="gap-4 mb-6">
              {refunds.map((ref) => {
                const projectName = projectMap.get(ref.project_id) || 'Collynk Project';
                const isDone = ref.refund_status === 'Completed';
                const isFailed = ref.refund_status === 'Failed';
                return (
                  <Card key={ref.id} variant="elevated" padding="lg">
                    <View className="flex-row items-start justify-between mb-2">
                      <View className="flex-1 pr-2">
                        <Text className="text-base font-bold text-on-surface">{projectName}</Text>
                        <Text className="text-xs text-on-surface-variant">{ref.trigger_source}</Text>
                      </View>
                      <View
                        className={`px-2.5 py-1 rounded-full ${
                          isDone ? 'bg-success/15' : isFailed ? 'bg-error/15' : 'bg-primary/15'
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-bold ${
                            isDone ? 'text-success' : isFailed ? 'text-error' : 'text-primary'
                          }`}
                        >
                          {ref.refund_status}
                        </Text>
                      </View>
                    </View>

                    {ref.trigger_source === 'Project Completion' && (
                      <View className="p-3 rounded-xl bg-success/10 border border-success/20 mb-3">
                        <Text className="text-xs text-success font-semibold leading-4">
                          Congratulations! Your project has been successfully completed. Your full commitment deposit of ₹{ref.refund_amount} has been initiated for refund.
                        </Text>
                      </View>
                    )}

                    {/* Exact Required Breakdown */}
                    <View className="gap-1.5 py-2.5 border-y border-outline-variant/15 mb-2.5">
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-on-surface-variant">Original Deposit</Text>
                        <Text className="text-xs font-bold text-on-surface">₹{ref.original_amount}</Text>
                      </View>
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-on-surface-variant">Refund Amount</Text>
                        <Text className="text-xs font-bold text-on-surface">₹{ref.refund_amount}</Text>
                      </View>
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-on-surface-variant">Deduction</Text>
                        <Text className="text-xs font-bold text-on-surface">₹{ref.deduction_amount || 0}</Text>
                      </View>
                      <View className="flex-row justify-between pt-1">
                        <Text className="text-sm font-bold text-success">Final Refund</Text>
                        <Text className="text-sm font-bold text-success">₹{ref.refund_amount}</Text>
                      </View>
                    </View>

                    <Text className="text-[11px] text-on-surface-variant">
                      Razorpay Refund ID: {ref.razorpay_refund_id || 'Pending provider assignment'}
                    </Text>
                    <Text className="text-[11px] text-on-surface-variant mt-0.5">Reason: {ref.refund_reason}</Text>
                    {ref.last_error && (
                      <Text className="text-[11px] text-error mt-1">Provider Notice: {ref.last_error}</Text>
                    )}
                  </Card>
                );
              })}
            </View>
          )}

          <Text className="text-base font-bold text-on-surface mb-3">
            Deposit Transactions ({deposits.length})
          </Text>

          {deposits.length === 0 ? (
            <EmptyState emoji="🧾" title="No deposit transactions" description="Transactions from paid project deposits will show here." />
          ) : (
            <View className="gap-3">
              {deposits.map((dep) => (
                <Card key={dep.id} variant="default" padding="md">
                  <View className="flex-row justify-between items-start mb-1">
                    <View className="flex-1 pr-2">
                      <Text className="text-sm font-bold text-on-surface">
                        {projectMap.get(dep.project_id) || 'Project Deposit'}
                      </Text>
                      <Text className="text-[11px] text-on-surface-variant">
                        Receipt: {dep.receipt_number || 'Pending'} • ₹{dep.amount}
                      </Text>
                    </View>
                    <View className="px-2.5 py-0.5 rounded-full bg-surface-variant">
                      <Text className="text-[10px] font-bold text-on-surface">{dep.payment_status}</Text>
                    </View>
                  </View>
                  {dep.razorpay_payment_id && (
                    <Text className="text-[10px] text-outline mt-1">Payment ID: {dep.razorpay_payment_id}</Text>
                  )}
                  {dep.razorpay_order_id && (
                    <Text className="text-[10px] text-outline">Order ID: {dep.razorpay_order_id}</Text>
                  )}
                  {dep.failure_reason && (
                    <Text className="text-[10px] text-error mt-1">Failed: {dep.failure_reason}</Text>
                  )}
                </Card>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}
