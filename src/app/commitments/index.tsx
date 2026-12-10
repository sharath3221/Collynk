import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { DepositService } from '../../services/deposit.service';
import { StudentDashboardData, StudentDashboardProjectItem } from '../../types/deposits';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Colors } from '../../constants/design-tokens';

function getStatusColor(label: string): { bg: string; text: string } {
  switch (label) {
    case 'Refund Completed':
    case 'Deposit Paid':
    case 'Project In Progress':
      return { bg: 'bg-success/15', text: 'text-success' };
    case 'Completion Verification':
    case 'Refund Processing':
      return { bg: 'bg-primary/15', text: 'text-primary' };
    case 'Refund Under Review':
    case 'Payment Pending':
      return { bg: 'bg-warning/15', text: 'text-warning' };
    default:
      return { bg: 'bg-surface-variant', text: 'text-on-surface-variant' };
  }
}

export default function StudentCommitmentDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Dispute modal state
  const [disputeModalItem, setDisputeModalItem] = useState<StudentDashboardProjectItem | null>(null);
  const [disputeDesc, setDisputeDesc] = useState('');
  const [submittingDispute, setSubmittingDispute] = useState(false);

  const loadDashboard = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await DepositService.getStudentDashboard();
      setData(res);
    } catch (e: any) {
      console.warn('Failed to load student commitment dashboard:', e?.message || e);
      setErrorMsg(e?.message || 'Unable to load your commitments right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleSubmitDispute = async () => {
    if (!disputeModalItem || !disputeDesc.trim()) {
      Alert.alert('Required', 'Please describe the deposit or completion issue.');
      return;
    }
    setSubmittingDispute(true);
    try {
      await DepositService.createDispute(disputeModalItem.project.id, {
        dispute_type: 'Deposit Issue',
        description: disputeDesc.trim(),
        related_deposit_id: disputeModalItem.deposit?.id,
      });
      Alert.alert('Dispute Submitted', 'An authorized Collynk Admin will review your deposit/refund case transparently.');
      setDisputeModalItem(null);
      setDisputeDesc('');
      loadDashboard();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to file dispute');
    } finally {
      setSubmittingDispute(false);
    }
  };

  const projects = data?.projects || [];
  const totalHeld = (data?.deposits || [])
    .filter((d) => ['Captured', 'Refund Processing', 'Refund Under Review', 'Refund Failed'].includes(d.payment_status))
    .reduce((s, d) => s + Number(d.amount || 0), 0);
  const totalRefunded = (data?.refunds || [])
    .filter((r) => r.refund_status === 'Completed')
    .reduce((s, r) => s + Number(r.refund_amount || 0), 0);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title="My Commitments"
        showBack
        onBack={() => router.back()}
        rightActions={
          <TouchableOpacity
            onPress={() => router.push('/commitments/refunds' as any)}
            className="px-3 py-1.5 rounded-full bg-success/15 flex-row items-center gap-1"
          >
            <MaterialIcons name="receipt-long" size={16} color={Colors.success} />
            <Text className="text-xs font-bold text-success">Refunds</Text>
          </TouchableOpacity>
        }
      />

      {loading && !refreshing ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : errorMsg && !data ? (
        <ErrorState
          title="Could not load commitments"
          description={errorMsg}
          onRetry={loadDashboard}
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
                loadDashboard();
              }}
              tintColor={Colors.primary}
            />
          }
        >
          {/* Financial Summary Row */}
          <View className="flex-row gap-3 mb-5">
            <Card variant="default" padding="md" className="flex-1">
              <Text className="text-[11px] font-bold text-outline uppercase">Active Deposits Held</Text>
              <Text className="text-2xl font-extrabold text-primary mt-1">₹{totalHeld}</Text>
              <Text className="text-[10px] text-on-surface-variant mt-0.5">100% refundable upon completion</Text>
            </Card>
            <Card variant="default" padding="md" className="flex-1">
              <Text className="text-[11px] font-bold text-outline uppercase">Total Refunded</Text>
              <Text className="text-2xl font-extrabold text-success mt-1">₹{totalRefunded}</Text>
              <Text className="text-[10px] text-on-surface-variant mt-0.5">Zero fee deductions</Text>
            </Card>
          </View>

          <TouchableOpacity
            onPress={() => router.push('/commitments/refunds' as any)}
            className="mb-6 p-4 rounded-2xl bg-surface border border-outline-variant/25 flex-row items-center justify-between"
          >
            <View className="flex-row items-center flex-1 mr-3">
              <View className="w-10 h-10 rounded-xl bg-success/15 items-center justify-center mr-3">
                <MaterialIcons name="savings" size={22} color={Colors.success} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-on-surface">Refund Status & Payment History</Text>
                <Text className="text-xs text-on-surface-variant">View Razorpay receipts, breakdown & refund tracking</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={22} color={Colors.outline} />
          </TouchableOpacity>

          <Text className="text-base font-bold text-on-surface mb-3">
            Joined Projects ({projects.length})
          </Text>

          {projects.length === 0 ? (
            <EmptyState
              emoji="🤝"
              title="No active project commitments"
              description="Join a project to track your agreement, tasks, deadlines, and refundable commitment deposit here."
              actionLabel="Browse Projects"
              onAction={() => router.push('/(tabs)/projects')}
            />
          ) : (
            <View className="gap-4">
              {projects.map((item) => {
                const badgeStyle = getStatusColor(item.depositStatusLabel);
                const nextDeadline = item.upcomingDeadlines?.[0];

                return (
                  <Card key={`${item.project?.id}-${item.membership?.id}`} variant="elevated" padding="lg">
                    {/* Header */}
                    <View className="flex-row items-start justify-between mb-2">
                      <View className="flex-1 pr-3">
                        <Text className="text-lg font-bold text-on-surface">{item.project?.title}</Text>
                        <Text className="text-xs text-primary font-semibold mt-0.5">
                          {item.role} • {item.duration}
                        </Text>
                      </View>
                      <View className={`px-2.5 py-1 rounded-full ${badgeStyle.bg}`}>
                        <Text className={`text-[10px] font-bold ${badgeStyle.text}`}>
                          {item.depositStatusLabel}
                        </Text>
                      </View>
                    </View>

                    {/* Task & Effort Metrics */}
                    <View className="flex-row gap-2 my-3">
                      <View className="flex-1 p-2.5 rounded-xl bg-surface-variant/40 items-center">
                        <Text className="text-base font-bold text-on-surface">{item.assignedTasksCount}</Text>
                        <Text className="text-[10px] text-on-surface-variant">Assigned</Text>
                      </View>
                      <View className="flex-1 p-2.5 rounded-xl bg-success/10 items-center">
                        <Text className="text-base font-bold text-success">{item.completedTasksCount}</Text>
                        <Text className="text-[10px] text-on-surface-variant">Completed</Text>
                      </View>
                      <View className="flex-1 p-2.5 rounded-xl bg-warning/10 items-center">
                        <Text className="text-base font-bold text-warning">{item.pendingTasksCount}</Text>
                        <Text className="text-[10px] text-on-surface-variant">Pending</Text>
                      </View>
                      <View className="flex-1 p-2.5 rounded-xl bg-primary/10 items-center">
                        <Text className="text-base font-bold text-primary">{item.effortHoursContributed}h</Text>
                        <Text className="text-[10px] text-on-surface-variant">Effort</Text>
                      </View>
                    </View>

                    {/* Agreement & Deposit Details */}
                    <View className="gap-1.5 pt-3 border-t border-outline-variant/15 mb-3">
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-on-surface-variant">Agreement Status</Text>
                        <Text className="text-xs font-bold text-on-surface">{item.agreementStatus}</Text>
                      </View>
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-on-surface-variant">Original Deposit Paid</Text>
                        <Text className="text-xs font-bold text-on-surface">
                          {item.depositPaid > 0 ? `₹${item.depositPaid}` : '₹0 (Free)'}
                        </Text>
                      </View>
                      {item.depositPaid > 0 && (
                        <View className="flex-row justify-between">
                          <Text className="text-xs text-on-surface-variant">Refund Eligible (0% Fee)</Text>
                          <Text className="text-xs font-bold text-success">₹{item.refundEligibleAmount}</Text>
                        </View>
                      )}
                      {nextDeadline && (
                        <View className="flex-row justify-between">
                          <Text className="text-xs text-on-surface-variant">Next Deadline</Text>
                          <Text className="text-xs font-bold text-warning">
                            {nextDeadline.title} ({new Date(nextDeadline.deadline).toLocaleDateString()})
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Contextual Action Buttons */}
                    <View className="flex-row flex-wrap gap-2">
                      {item.depositStatusLabel === 'Payment Pending' ? (
                        <TouchableOpacity
                          onPress={() => router.push(`/project/checkout/${item.project.id}` as any)}
                          className="flex-1 bg-primary py-2.5 px-3 rounded-xl items-center"
                        >
                          <Text className="text-white text-xs font-bold">Complete Deposit Payment</Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          onPress={() => router.push(`/project/${item.project.id}` as any)}
                          className="flex-1 bg-primary py-2.5 px-3 rounded-xl items-center"
                        >
                          <Text className="text-white text-xs font-bold">Open Workspace</Text>
                        </TouchableOpacity>
                      )}

                      {item.depositStatusLabel === 'Completion Verification' && (
                        <TouchableOpacity
                          onPress={() => router.push(`/project/${item.project.id}/completion` as any)}
                          className="bg-success py-2.5 px-3 rounded-xl items-center"
                        >
                          <Text className="text-white text-xs font-bold">Verify Completion</Text>
                        </TouchableOpacity>
                      )}

                      {item.depositPaid > 0 && (
                        <TouchableOpacity
                          onPress={() => setDisputeModalItem(item)}
                          className="bg-surface-variant/60 py-2.5 px-3 rounded-xl items-center"
                        >
                          <Text className="text-on-surface text-xs font-bold">Raise Dispute</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* Raise Dispute Modal */}
      <Modal
        visible={!!disputeModalItem}
        animationType="slide"
        transparent
        onRequestClose={() => setDisputeModalItem(null)}
      >
        <View className="flex-1 justify-end bg-black/60">
          <View
            className="rounded-t-3xl p-5 pb-8"
            style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}
          >
            <Text className="text-lg font-bold text-on-surface mb-1">Raise Deposit / Refund Dispute</Text>
            <Text className="text-xs text-on-surface-variant mb-4">
              {disputeModalItem?.project?.title} — Escalate transparently to Collynk Admin review.
            </Text>
            <TextInput
              value={disputeDesc}
              onChangeText={setDisputeDesc}
              multiline
              numberOfLines={4}
              placeholder="Explain what happened, handover completed, or refund discrepancy..."
              placeholderTextColor="#888"
              textAlignVertical="top"
              className={`p-3.5 rounded-xl border min-h-[100px] text-on-surface mb-4 ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
            />
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => setDisputeModalItem(null)}
                className="flex-1 py-3 rounded-xl border border-outline-variant items-center"
              >
                <Text className="text-on-surface font-bold text-xs">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSubmitDispute}
                disabled={submittingDispute}
                className="flex-1 py-3 rounded-xl bg-error items-center"
              >
                {submittingDispute ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="text-white font-bold text-xs">Submit to Admin</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
