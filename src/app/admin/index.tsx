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
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { Colors } from '../../constants/design-tokens';

type AdminTab = 'completions' | 'disputes' | 'refunds' | 'audit';

export default function AdminManagementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [tab, setTab] = useState<AdminTab>('completions');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Resolve dispute modal
  const [selectedDispute, setSelectedDispute] = useState<any>(null);
  const [resolutionText, setResolutionText] = useState('');
  const [refundAction, setRefundAction] = useState<'None' | 'Full Refund' | 'Agreed Partial Refund' | 'Withhold'>('Full Refund');
  const [partialAmount, setPartialAmount] = useState('');

  const loadOverview = useCallback(async () => {
    setAccessError(null);
    try {
      const res = await DepositService.getAdminOverview();
      setData(res);
    } catch (e: any) {
      setAccessError(e.message || 'System administrator access required');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadOverview();
    }, [loadOverview])
  );

  const handleVerifyProject = async (reqItem: any) => {
    setBusyId(reqItem.id);
    try {
      const res = await DepositService.adminVerifyCompletion(reqItem.project_id, {
        completionRequestId: reqItem.id,
        adminNotes: 'Verified project deliverables, confirmations, and deposit records.',
      });
      Alert.alert(
        'Project Verified!',
        `Marked Project Successfully Completed and initiated ${res.refundsProcessed.length} full deposit refund(s).`
      );
      loadOverview();
    } catch (e: any) {
      Alert.alert('Verification Blocked', e.message || 'Check open disputes or handovers first.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetryRefund = async (refundId: string) => {
    setBusyId(refundId);
    try {
      const res = await DepositService.retryRefund(refundId);
      Alert.alert('Refund Updated', `Current status: ${res.refund.refund_status}`);
      loadOverview();
    } catch (e: any) {
      Alert.alert('Retry Failed', e.message || 'Could not process refund retry');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveDispute = async () => {
    if (!selectedDispute || !resolutionText.trim()) {
      Alert.alert('Required', 'Please enter a transparent written resolution reason.');
      return;
    }
    setBusyId(selectedDispute.id);
    try {
      await DepositService.resolveDispute(selectedDispute.id, {
        resolution: resolutionText.trim(),
        disputeStatus: 'Resolved',
        refundAction,
        refundAmount: refundAction === 'Agreed Partial Refund' ? Number(partialAmount || 0) : null,
      });
      Alert.alert('Dispute Resolved', 'Resolution recorded in audit_logs and parties notified.');
      setSelectedDispute(null);
      setResolutionText('');
      loadOverview();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to resolve dispute');
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !refreshing) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Admin Console" showBack onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (accessError) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Admin Console" showBack onBack={() => router.back()} />
        <ErrorState
          title="Admin Privileges Required"
          description={`${accessError}. Only users with role='system_admin' or configured ADMIN_USER_IDS/ADMIN_EMAILS can access completion verification and dispute management.`}
          onRetry={loadOverview}
        />
      </View>
    );
  }

  const tabs: Array<{ key: AdminTab; label: string }> = [
    { key: 'completions', label: `Verify (${(data?.completionRequests || []).length})` },
    { key: 'disputes', label: `Disputes (${(data?.disputes || []).length})` },
    { key: 'refunds', label: `Refunds (${(data?.refunds || []).length})` },
    { key: 'audit', label: 'Audit Logs' },
  ];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Admin Verification & Disputes" showBack onBack={() => router.back()} />

      {/* Sub-navigation Tabs */}
      <View className="px-4 py-3 border-b border-outline-variant/15">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {tabs.map((t) => (
              <TouchableOpacity
                key={t.key}
                onPress={() => setTab(t.key)}
                className={`px-3.5 py-2 rounded-full ${tab === t.key ? 'bg-primary' : 'bg-surface-variant'}`}
              >
                <Text className={`text-xs font-bold ${tab === t.key ? 'text-white' : 'text-on-surface'}`}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadOverview(); }} tintColor={Colors.primary} />
        }
      >
        {tab === 'completions' &&
          (data?.completionRequests || []).map((req: any) => (
            <Card key={req.id} variant="elevated" padding="md" className="mb-3">
              <View className="flex-row justify-between items-start mb-1.5">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-bold text-on-surface">{req.project?.title || 'Project'}</Text>
                  <Text className="text-xs text-on-surface-variant">
                    By {req.submitter?.name || 'Leader'} • Deposit: ₹{req.project?.commitment_deposit_amount || 0}
                  </Text>
                </View>
                <View className="px-2 py-0.5 rounded-full bg-primary/15">
                  <Text className="text-[10px] font-bold text-primary">{req.verification_status}</Text>
                </View>
              </View>
              <Text className="text-xs text-on-surface-variant mb-2">Deliverables: {req.deliverables}</Text>
              {req.verification_status !== 'Verified Completed' && (
                <TouchableOpacity
                  onPress={() => handleVerifyProject(req)}
                  disabled={busyId === req.id}
                  className="bg-success py-2.5 rounded-xl items-center"
                >
                  <Text className="text-white text-xs font-bold">
                    {busyId === req.id ? 'Verifying & Refunding...' : 'Verify Completion & Release 100% Refunds'}
                  </Text>
                </TouchableOpacity>
              )}
            </Card>
          ))}

        {tab === 'disputes' &&
          (data?.disputes || []).map((d: any) => (
            <Card key={d.id} variant="elevated" padding="md" className="mb-3">
              <View className="flex-row justify-between items-start mb-1.5">
                <View className="flex-1">
                  <Text className="text-sm font-bold text-on-surface">{d.project?.title || 'Project'}</Text>
                  <Text className="text-xs text-error font-semibold">{d.dispute_type} • {d.user?.name}</Text>
                </View>
                <View className="px-2 py-0.5 rounded-full bg-warning/15">
                  <Text className="text-[10px] font-bold text-warning">{d.dispute_status}</Text>
                </View>
              </View>
              <Text className="text-xs text-on-surface-variant mb-2">{d.description}</Text>
              {d.resolution && (
                <Text className="text-xs text-success font-semibold mb-2">Resolution: {d.resolution}</Text>
              )}
              {d.dispute_status === 'Open' || d.dispute_status === 'Under Review' ? (
                <TouchableOpacity
                  onPress={() => setSelectedDispute(d)}
                  className="bg-primary py-2 rounded-xl items-center"
                >
                  <Text className="text-white text-xs font-bold">Review & Resolve Dispute</Text>
                </TouchableOpacity>
              ) : null}
            </Card>
          ))}

        {tab === 'refunds' &&
          (data?.refunds || []).map((r: any) => (
            <Card key={r.id} variant="default" padding="md" className="mb-3">
              <View className="flex-row justify-between items-start mb-1">
                <View className="flex-1">
                  <Text className="text-sm font-bold text-on-surface">{r.project?.title}</Text>
                  <Text className="text-xs text-on-surface-variant">
                    {r.user?.name} • Original ₹{r.original_amount} → Refund ₹{r.refund_amount}
                  </Text>
                </View>
                <View className="px-2 py-0.5 rounded-full bg-surface-variant">
                  <Text className="text-[10px] font-bold text-on-surface">{r.refund_status}</Text>
                </View>
              </View>
              <Text className="text-[11px] text-on-surface-variant">Razorpay Refund ID: {r.razorpay_refund_id || 'Pending'}</Text>
              {r.last_error && <Text className="text-[11px] text-error mt-1">{r.last_error}</Text>}
              {r.refund_status !== 'Completed' && (
                <TouchableOpacity
                  onPress={() => handleRetryRefund(r.id)}
                  disabled={busyId === r.id}
                  className="mt-2 bg-primary/15 py-2 rounded-xl items-center"
                >
                  <Text className="text-primary text-xs font-bold">
                    {busyId === r.id ? 'Processing...' : r.refund_status === 'Processing' ? 'Sync Status from Razorpay' : 'Retry Refund'}
                  </Text>
                </TouchableOpacity>
              )}
            </Card>
          ))}

        {tab === 'audit' &&
          (data?.auditLogs || []).map((log: any) => (
            <Card key={log.id} variant="default" padding="sm" className="mb-2">
              <View className="flex-row justify-between">
                <Text className="text-xs font-bold text-primary">{log.action}</Text>
                <Text className="text-[10px] text-outline">{new Date(log.created_at).toLocaleString()}</Text>
              </View>
              <Text className="text-[11px] text-on-surface-variant mt-0.5">
                {log.project?.title || 'Platform'} • {log.actor_role || 'user'}
              </Text>
            </Card>
          ))}
      </ScrollView>

      {/* Resolve Dispute Modal */}
      <Modal visible={!!selectedDispute} animationType="slide" transparent onRequestClose={() => setSelectedDispute(null)}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="rounded-t-3xl p-5 pb-8" style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}>
            <Text className="text-lg font-bold text-on-surface mb-1">Admin Dispute Resolution</Text>
            <Text className="text-xs text-on-surface-variant mb-3">{selectedDispute?.description}</Text>

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1.5">Refund Action</Text>
            <View className="flex-row flex-wrap gap-2 mb-3">
              {(['Full Refund', 'Agreed Partial Refund', 'Withhold', 'None'] as const).map((act) => (
                <TouchableOpacity
                  key={act}
                  onPress={() => setRefundAction(act)}
                  className={`px-3 py-1.5 rounded-xl border ${refundAction === act ? 'bg-primary border-primary' : 'border-outline/20'}`}
                >
                  <Text className={`text-xs font-bold ${refundAction === act ? 'text-white' : 'text-on-surface'}`}>{act}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {refundAction === 'Agreed Partial Refund' && (
              <TextInput
                value={partialAmount}
                onChangeText={setPartialAmount}
                keyboardType="numeric"
                placeholder="Agreed partial refund amount in ₹"
                placeholderTextColor="#888"
                className={`p-3 rounded-xl border mb-3 text-on-surface ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
              />
            )}

            <TextInput
              value={resolutionText}
              onChangeText={setResolutionText}
              multiline
              numberOfLines={3}
              placeholder="Transparent resolution reasoning (logged immutably)..."
              placeholderTextColor="#888"
              textAlignVertical="top"
              className={`p-3 rounded-xl border mb-4 min-h-[80px] text-on-surface ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
            />

            <View className="flex-row gap-3">
              <TouchableOpacity onPress={() => setSelectedDispute(null)} className="flex-1 py-3 rounded-xl border border-outline-variant items-center">
                <Text className="text-on-surface font-bold text-xs">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleResolveDispute} className="flex-1 py-3 rounded-xl bg-success items-center">
                <Text className="text-white font-bold text-xs">Resolve & Log</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
