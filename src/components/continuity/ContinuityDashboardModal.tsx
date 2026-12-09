import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ContinuityService } from '../../services/continuity.service';
import { ContinuityHealthReport } from '../../types/continuity';

interface ContinuityDashboardModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  isOwnerOrLeader?: boolean;
  onOpenHandoverReview?: (exitReq: any) => void;
}

export const ContinuityDashboardModal: React.FC<ContinuityDashboardModalProps> = ({
  visible,
  onClose,
  projectId,
  projectTitle,
  isOwnerOrLeader = false,
  onOpenHandoverReview,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [report, setReport] = useState<ContinuityHealthReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (visible && projectId) {
      loadHealthReport();
    }
  }, [visible, projectId]);

  const loadHealthReport = async () => {
    setLoading(true);
    try {
      const data = await ContinuityService.getHealthReport(projectId);
      setReport(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const getHealthBadge = () => {
    if (!report) return { text: 'Analyzing', color: '#999' };
    if (report.pendingExitRequests.length > 0 || report.blockedTasksCount > 2) {
      return { text: 'Attention Needed', color: '#ba1a1a', bg: 'bg-[#ba1a1a]/15' };
    }
    if (report.singlePointOfFailureTasks.length > 0 || report.unassignedTasks.length > 0) {
      return { text: 'Continuity Warning', color: '#FF9800', bg: 'bg-[#FF9800]/15' };
    }
    return { text: 'Healthy & Resilient', color: '#4CAF50', bg: 'bg-[#4CAF50]/15' };
  };

  const badge = getHealthBadge();

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View
          className="rounded-t-3xl max-h-[90%] pb-6"
          style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-xl bg-primary/15 items-center justify-center mr-3">
                <MaterialIcons name="shield" size={22} color={isDark ? '#bec2ff' : '#4648d4'} />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-on-surface">Continuity Dashboard</Text>
                <Text className="text-xs text-on-surface-variant">Team Resilience & Risk Mitigation</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
              <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View className="py-20 items-center justify-center">
              <ActivityIndicator size="large" color="#4648d4" />
            </View>
          ) : (
            <ScrollView className="px-5 py-4" showsVerticalScrollIndicator={false}>
              {/* Overall Health Status Banner */}
              <View className={`p-4 rounded-2xl mb-4 flex-row items-center justify-between border ${badge.bg} border-outline/10`}>
                <View className="flex-1 mr-2">
                  <Text className="text-xs font-bold text-on-surface-variant uppercase">Continuity Status</Text>
                  <Text className="text-base font-bold text-on-surface mt-0.5">{badge.text}</Text>
                </View>
                <View className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: badge.color }} />
              </View>

              {/* Metrics Grid */}
              <View className="flex-row flex-wrap justify-between mb-4">
                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 mb-3 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">Active Collaborators</Text>
                  <Text className="text-xl font-bold text-on-surface mt-1">{report?.activeMembersCount || 0}</Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">
                    {report?.exitedMembersCount || 0} smoothly exited
                  </Text>
                </View>

                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 mb-3 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">Overall Progress</Text>
                  <Text className="text-xl font-bold text-primary mt-1">{report?.completionRatePercent || 0}%</Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">
                    {report?.completedTasksCount || 0} / {report?.totalTasksCount || 0} tasks done
                  </Text>
                </View>

                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">SPOF Risks</Text>
                  <Text className={`text-xl font-bold mt-1 ${(report?.singlePointOfFailureTasks.length || 0) > 0 ? 'text-[#FF9800]' : 'text-on-surface'}`}>
                    {report?.singlePointOfFailureTasks.length || 0}
                  </Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">Tasks without backup</Text>
                </View>

                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">Blocked Tasks</Text>
                  <Text className={`text-xl font-bold mt-1 ${(report?.blockedTasksCount || 0) > 0 ? 'text-[#ba1a1a]' : 'text-on-surface'}`}>
                    {report?.blockedTasksCount || 0}
                  </Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">Need leader help</Text>
                </View>
              </View>

              {/* Pending Exit Requests (if any) */}
              {(report?.pendingExitRequests || []).length > 0 && (
                <View className="p-4 rounded-2xl bg-[#FF9800]/10 border border-[#FF9800]/30 mb-4">
                  <View className="flex-row items-center mb-2">
                    <MaterialIcons name="notification-important" size={18} color="#FF9800" />
                    <Text className="text-xs font-bold text-[#FF9800] ml-1.5 uppercase">
                      Action Required: Pending Exit Requests
                    </Text>
                  </View>
                  {report?.pendingExitRequests.map((req) => (
                    <View key={req.id} className="p-3 rounded-xl bg-surface mb-2 border border-outline/15 flex-row items-center justify-between">
                      <View className="flex-1 mr-2">
                        <Text className="text-xs font-bold text-on-surface">{req.user?.name || 'Member'}</Text>
                        <Text className="text-[11px] text-on-surface-variant">Reason: {req.reason}</Text>
                        <Text className="text-[10px] text-primary mt-0.5">
                          {req.assigned_tasks_count} tasks need reassignment
                        </Text>
                      </View>
                      {isOwnerOrLeader && (
                        <TouchableOpacity
                          onPress={() => {
                            onClose();
                            if (onOpenHandoverReview) onOpenHandoverReview(req);
                          }}
                          className="bg-primary px-3 py-1.5 rounded-lg"
                        >
                          <Text className={`text-[11px] font-bold ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                            Review Handover
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </View>
              )}

              {/* Actionable Continuity Recommendations */}
              <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                <View className="flex-row items-center mb-3">
                  <MaterialIcons name="lightbulb" size={18} color="#4648d4" />
                  <Text className="text-xs font-bold text-on-surface ml-1.5 uppercase tracking-wider">
                    Continuity Recommendations
                  </Text>
                </View>
                {(report?.recommendations || []).map((rec, index) => (
                  <View key={index} className="flex-row items-start mb-2.5">
                    <Text className="text-primary font-bold mr-2">•</Text>
                    <Text className="text-xs text-on-surface-variant flex-1 leading-5">{rec}</Text>
                  </View>
                ))}
              </View>

              {/* Single Points of Failure Details */}
              {(report?.singlePointOfFailureTasks || []).length > 0 && (
                <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-6">
                  <Text className="text-xs font-bold text-on-surface mb-2">
                    Tasks Lacking Backup Coverage ({report?.singlePointOfFailureTasks.length})
                  </Text>
                  <Text className="text-[11px] text-on-surface-variant mb-3 leading-4">
                    If the primary assignee is unavailable, these tasks may become bottlenecks:
                  </Text>
                  {report?.singlePointOfFailureTasks.map((t) => (
                    <View key={t.id} className="p-2.5 rounded-xl bg-surface-variant/30 mb-2 flex-row items-center justify-between">
                      <View className="flex-1 mr-2">
                        <Text className="text-xs font-semibold text-on-surface">{t.title}</Text>
                        <Text className="text-[10px] text-on-surface-variant">Lead: {t.assigneeName}</Text>
                      </View>
                      <View className="px-2 py-0.5 rounded-md bg-[#FF9800]/20">
                        <Text className="text-[10px] font-bold text-[#FF9800]">Needs Backup</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

