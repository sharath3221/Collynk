import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Image, Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { BlurView } from 'expo-blur';
import { ContributionProfileModal } from '../../../components/continuity/ContributionProfileModal';
import { HandoverManagementModal } from '../../../components/continuity/HandoverManagementModal';
import { ContinuityService } from '../../../services/continuity.service';
import { DepositService } from '../../../services/deposit.service';
import { ExitRequest } from '../../../types/continuity';

export default function ProjectTeammatesScreen() {
  const { id } = useLocalSearchParams();
  const projectId = (Array.isArray(id) ? id[0] : id) as string;
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [members, setMembers] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [pendingExits, setPendingExits] = useState<ExitRequest[]>([]);
  const [recommendedTeammates, setRecommendedTeammates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isCreator, setIsCreator] = useState(false);

  // Modals state
  const [contributionModalVisible, setContributionModalVisible] = useState(false);
  const [selectedContributionUser, setSelectedContributionUser] = useState<string | null>(null);
  const [handoverModalVisible, setHandoverModalVisible] = useState(false);
  const [selectedExitRequest, setSelectedExitRequest] = useState<ExitRequest | null>(null);

  useEffect(() => {
    fetchTeammatesData();
  }, [id]);

  const fetchTeammatesData = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);

      // 1. Fetch current project members with continuity status
      const { data: membersData, error: membersError } = await supabase
        .from('project_members')
        .select(`
          id,
          role,
          user_id,
          membership_status,
          commitment_agreed,
          agreed_at,
          assigned_responsibilities,
          profiles:user_id (id, name, college_name, department, avatar_url)
        `)
        .eq('project_id', projectId);

      if (membersError) throw membersError;
      setMembers(membersData || []);

      // 2. Fetch all tasks to compute assigned & backup coverage per member
      const { data: tasksData } = await supabase
        .from('project_tasks')
        .select('*')
        .eq('project_id', projectId);
      setTasks(tasksData || []);

      // 3. Fetch project details & required roles for AI recommendation
      const { data: projectData } = await supabase
        .from('projects')
        .select('*, roles:project_roles(*)')
        .eq('id', projectId)
        .single();

      if (projectData?.creator_id === user?.id) {
        setIsCreator(true);
      }

      // 4. Fetch pending exit requests
      try {
        const exits = await ContinuityService.getExitRequests(projectId);
        setPendingExits(exits.filter(e => e.status === 'Exit Requested' || e.status === 'Handover Pending'));
      } catch (e) {
        console.warn('Error fetching exit requests:', e);
      }

      // 5. Fetch potential candidates (profiles excluding current members)
      const memberUserIds = (membersData || []).map(m => m.user_id);
      const { data: otherProfiles } = await supabase
        .from('profiles')
        .select('*')
        .not('id', 'in', `(${memberUserIds.length > 0 ? memberUserIds.map(id => `"${id}"`).join(',') : '"00000000-0000-0000-0000-000000000000"'})`)
        .limit(20);

      // 6. Call AI Backend for recommended candidates
      if (otherProfiles && otherProfiles.length > 0) {
        try {
          const response = await fetch(`${process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL}/api/projects/recommend`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userProfile: projectData,
              availableProjects: otherProfiles,
              isTeammateSearch: true
            }),
          });

          if (response.ok) {
            const data = await response.json();
            const recommendedIds = data.recommendedProjectIds || [];
            const sortedProfiles = [...otherProfiles].sort((a, b) => {
              const aIndex = recommendedIds.indexOf(a.id);
              const bIndex = recommendedIds.indexOf(b.id);
              if (aIndex === -1 && bIndex === -1) return 0;
              if (aIndex === -1) return 1;
              if (bIndex === -1) return -1;
              return aIndex - bIndex;
            });
            setRecommendedTeammates(sortedProfiles);
          } else {
            setRecommendedTeammates(otherProfiles);
          }
        } catch (aiError) {
          setRecommendedTeammates(otherProfiles);
        }
      }
    } catch (error) {
      console.error('Error fetching workspace teammates:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadgeColor = (status?: string) => {
    switch (status) {
      case 'Active':
        return { bg: 'bg-[#4CAF50]/15', text: 'text-[#4CAF50]' };
      case 'Exit Requested':
        return { bg: 'bg-[#FF9800]/15', text: 'text-[#FF9800]' };
      case 'Handover Pending':
        return { bg: 'bg-[#6b38d4]/15', text: 'text-[#6b38d4]' };
      case 'Exited':
        return { bg: 'bg-outline/20', text: 'text-on-surface-variant' };
      default:
        return { bg: 'bg-primary/10', text: 'text-primary' };
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 px-4 py-6" showsVerticalScrollIndicator={false}>
      {/* Active Team Members Section */}
      <View className="mb-8">
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-xl font-bold text-on-surface">Team Roster ({members.length})</Text>
          <View className="flex-row items-center px-2 py-0.5 rounded-full bg-primary/10">
            <MaterialIcons name="verified-user" size={14} color={isDark ? '#bec2ff' : '#4648d4'} className="mr-1" />
            <Text className="text-[11px] font-bold text-primary">Fair Accountability</Text>
          </View>
        </View>

        {members.length === 0 ? (
          <Text className="text-on-surface-variant text-sm">No members found.</Text>
        ) : (
          members.map(member => {
            const memberTasks = tasks.filter(t => (t.assignee_id || t.assigned_to) === member.user_id);
            const backupTasks = tasks.filter(t => t.backup_member_id === member.user_id);
            const statusConfig = getStatusBadgeColor(member.membership_status || 'Active');
            const pendingExit = pendingExits.find(e => e.user_id === member.user_id);

            return (
              <View 
                key={member.id} 
                className="mb-3.5 bg-surface p-4 rounded-2xl border border-outline/20 shadow-sm"
              >
                {/* Header row */}
                <View className="flex-row items-center mb-3">
                  {member.profiles?.avatar_url ? (
                    <Image source={{ uri: member.profiles.avatar_url }} className="w-12 h-12 rounded-full mr-3 bg-surface-variant" />
                  ) : (
                    <View className="w-12 h-12 rounded-full mr-3 bg-primary/20 items-center justify-center">
                      <MaterialIcons name="person" size={24} color={isDark ? '#bec2ff' : '#4648d4'} />
                    </View>
                  )}
                  <View className="flex-1">
                    <View className="flex-row items-center">
                      <Text className="text-base font-bold text-on-surface mr-2">{member.profiles?.name || 'Anonymous'}</Text>
                    </View>
                    <Text className="text-xs text-on-surface-variant">
                      {member.profiles?.department || 'Student'} • {member.profiles?.college_name || 'University'}
                    </Text>
                  </View>
                  
                  {/* Role & Status Badges */}
                  <View className="items-end">
                    <View className="bg-primary/10 px-2.5 py-0.5 rounded-full mb-1">
                      <Text className="text-primary text-[11px] font-bold">{member.role}</Text>
                    </View>
                    <View className={`px-2 py-0.5 rounded-full ${statusConfig.bg}`}>
                      <Text className={`text-[10px] font-bold ${statusConfig.text}`}>
                        {member.membership_status || 'Active'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Continuity & Task Coverage Stats */}
                <View className="flex-row items-center justify-between py-2 border-t border-outline/10 mb-3">
                  <View className="flex-row items-center">
                    <MaterialIcons 
                      name={member.commitment_agreed ? 'check-circle' : 'pending'} 
                      size={14} 
                      color={member.commitment_agreed ? '#4CAF50' : '#FF9800'} 
                      className="mr-1" 
                    />
                    <Text className="text-xs text-on-surface-variant">
                      {member.commitment_agreed ? 'Agreement Signed' : 'Agreement Pending'}
                    </Text>
                  </View>

                  <Text className="text-xs text-on-surface-variant font-medium">
                    {memberTasks.length} Assigned • {backupTasks.length} Backup
                  </Text>
                </View>

                {/* Actions row */}
                <View className="flex-row items-center justify-end space-x-2 pt-1 border-t border-outline/10">
                  {/* Handover review button if exit requested */}
                  {pendingExit && isCreator && (
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedExitRequest(pendingExit);
                        setHandoverModalVisible(true);
                      }}
                      className="bg-[#FF9800]/15 px-3 py-1.5 rounded-xl mr-2 flex-row items-center"
                    >
                      <MaterialIcons name="assignment-late" size={14} color="#FF9800" className="mr-1" />
                      <Text className="text-xs font-bold text-[#FF9800]">Review Handover</Text>
                    </TouchableOpacity>
                  )}

                  {/* Private Contribution Profile Button */}
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedContributionUser(member.user_id);
                      setContributionModalVisible(true);
                    }}
                    className="bg-primary/10 px-3 py-1.5 rounded-xl flex-row items-center"
                  >
                    <MaterialIcons name="insights" size={14} color={isDark ? '#bec2ff' : '#4648d4'} className="mr-1" />
                    <Text className="text-xs font-bold text-primary">Contribution Profile</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* AI Recommended Teammates */}
      <View className="mb-8">
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center">
            <MaterialIcons name="auto-awesome" size={20} color={isDark ? '#bec2ff' : '#4648d4'} className="mr-2" />
            <Text className="text-xl font-bold text-on-surface">Recommended Candidates</Text>
          </View>
        </View>

        {recommendedTeammates.length === 0 ? (
          <Text className="text-on-surface-variant text-sm">No recommended candidates at this time.</Text>
        ) : (
          recommendedTeammates.map(candidate => (
            <View key={candidate.id} className="mb-4 rounded-3xl overflow-hidden border border-outline/20 bg-surface">
              <BlurView intensity={isDark ? 30 : 60} tint={isDark ? 'dark' : 'light'}>
                <View className="p-4">
                  <View className="flex-row items-center mb-3">
                    {candidate.avatar_url ? (
                      <Image source={{ uri: candidate.avatar_url }} className="w-12 h-12 rounded-full mr-3 bg-surface-variant" />
                    ) : (
                      <View className="w-12 h-12 rounded-full mr-3 bg-primary/20 items-center justify-center">
                        <MaterialIcons name="person" size={24} color="#4648d4" />
                      </View>
                    )}
                    <View className="flex-1">
                      <Text className="text-base font-bold text-on-surface">{candidate.name}</Text>
                      <Text className="text-xs text-primary font-medium">{candidate.department || 'Student'} • {candidate.college_name}</Text>
                    </View>
                  </View>

                  {candidate.bio ? (
                    <Text className="text-xs text-on-surface-variant mb-3" numberOfLines={2}>{candidate.bio}</Text>
                  ) : null}

                  <TouchableOpacity 
                    onPress={async () => {
                      if (!isCreator) {
                        Alert.alert('Leader Action', 'Only project leaders can send official invitations.');
                        return;
                      }
                      try {
                        await DepositService.inviteReplacement(projectId, {
                          candidateUserId: candidate.id,
                          roleTitle: 'Collaborator',
                          requiredSkills: candidate.skills || [],
                        });
                        Alert.alert('Invite Sent', `${candidate.name} has been invited via in-app notification!`);
                      } catch (e: any) {
                        Alert.alert('Error', e.message || 'Could not send invitation');
                      }
                    }}
                    className="bg-primary/10 py-2 rounded-xl items-center border border-primary/20"
                  >
                    <Text className="text-primary font-bold text-xs">Invite to Project</Text>
                  </TouchableOpacity>
                </View>
              </BlurView>
            </View>
          ))
        )}
      </View>

      {/* Contribution Profile Modal */}
      {selectedContributionUser && (
        <ContributionProfileModal
          visible={contributionModalVisible}
          onClose={() => {
            setContributionModalVisible(false);
            setSelectedContributionUser(null);
          }}
          projectId={projectId}
          userId={selectedContributionUser}
        />
      )}

      {/* Handover Review Modal */}
      {handoverModalVisible && (
        <HandoverManagementModal
          visible={handoverModalVisible}
          onClose={() => {
            setHandoverModalVisible(false);
            setSelectedExitRequest(null);
          }}
          projectId={projectId}
          projectTitle="Project"
          mode="review"
          exitRequest={selectedExitRequest}
          teamMembers={members}
          pendingTasks={tasks.filter(t => (t.assignee_id || t.assigned_to) === selectedExitRequest?.user_id)}
          onHandoverProcessed={() => {
            fetchTeammatesData();
          }}
        />
      )}

      <View className="h-16" />
    </ScrollView>
  );
}
