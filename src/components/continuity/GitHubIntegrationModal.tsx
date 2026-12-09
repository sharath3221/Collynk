import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { supabase } from '../../lib/supabase';

interface GitHubIntegrationModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  isOwnerOrLeader?: boolean;
}

export const GitHubIntegrationModal: React.FC<GitHubIntegrationModalProps> = ({
  visible,
  onClose,
  projectId,
  projectTitle,
  isOwnerOrLeader = false,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [repoUrl, setRepoUrl] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [issues, setIssues] = useState<any[]>([]);
  const [prs, setPrs] = useState<any[]>([]);

  useEffect(() => {
    if (visible && projectId) {
      loadIntegration();
    }
  }, [visible, projectId]);

  const loadIntegration = async () => {
    setLoading(true);
    try {
      // 1. Fetch integration row or project github_url
      const { data: integ } = await supabase
        .from('project_integrations')
        .select('*')
        .eq('project_id', projectId)
        .maybeSingle();

      const { data: project } = await supabase
        .from('projects')
        .select('github_url')
        .eq('id', projectId)
        .single();

      const currentUrl = integ?.github_repo_url || project?.github_url || '';
      setRepoUrl(currentUrl);
      setDefaultBranch(integ?.github_default_branch || 'main');
      setIsConnected(!!currentUrl);

      // 2. Fetch tracked issues & PRs
      const { data: issuesData } = await supabase
        .from('github_issues')
        .select('*')
        .eq('project_id', projectId)
        .order('issue_number', { ascending: false });

      const { data: prsData } = await supabase
        .from('github_pull_requests')
        .select('*')
        .eq('project_id', projectId)
        .order('pr_number', { ascending: false });

      setIssues(issuesData || []);
      setPrs(prsData || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRepo = async () => {
    if (!repoUrl.trim()) {
      Alert.alert('Repository Required', 'Please enter a valid GitHub repository URL.');
      return;
    }

    setSaving(true);
    try {
      // Extract owner and name if URL: https://github.com/owner/repo
      let owner = '';
      let name = '';
      const match = repoUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
      if (match) {
        owner = match[1];
        name = match[2].replace('.git', '');
      }

      // Upsert in project_integrations
      await supabase.from('project_integrations').upsert({
        project_id: projectId,
        github_repo_url: repoUrl.trim(),
        github_repo_owner: owner || null,
        github_repo_name: name || null,
        github_default_branch: defaultBranch.trim() || 'main',
        github_webhook_active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'project_id' });

      // Also update projects.github_url
      await supabase
        .from('projects')
        .update({ github_url: repoUrl.trim() })
        .eq('id', projectId);

      setIsConnected(true);
      Alert.alert('GitHub Connected', `Linked to repository ${owner ? `${owner}/${name}` : repoUrl}!`);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save repository');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenGitHub = () => {
    if (repoUrl) {
      Linking.openURL(repoUrl);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View
          className="rounded-t-3xl max-h-[88%] pb-6"
          style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-xl bg-[#24292e] items-center justify-center mr-3 border border-[#444]">
                <FontAwesome5 name="github" size={20} color="#fff" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-on-surface">GitHub Integration</Text>
                <Text className="text-xs text-on-surface-variant">Code repository, pull requests & issues</Text>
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
              {/* Repository Status */}
              {isConnected ? (
                <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                  <View className="flex-row items-center justify-between mb-2">
                    <View className="flex-row items-center">
                      <View className="w-2.5 h-2.5 rounded-full bg-[#4CAF50] mr-2" />
                      <Text className="text-xs font-bold text-[#4CAF50] uppercase tracking-wider">Connected</Text>
                    </View>
                    <TouchableOpacity onPress={handleOpenGitHub} className="flex-row items-center">
                      <Text className="text-xs font-bold text-primary mr-1">Open Repo</Text>
                      <MaterialIcons name="open-in-new" size={14} color="#4648d4" />
                    </TouchableOpacity>
                  </View>
                  <Text className="text-sm font-bold text-on-surface mb-1" numberOfLines={1}>{repoUrl}</Text>
                  <Text className="text-xs text-on-surface-variant">Default branch: {defaultBranch}</Text>
                </View>
              ) : (
                <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                  <Text className="text-sm font-bold text-on-surface mb-1">Connect GitHub Repository</Text>
                  <Text className="text-xs text-on-surface-variant mb-3 leading-4">
                    Link your team's code repository to synchronize tasks with GitHub issues and pull requests.
                  </Text>

                  <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Repository URL</Text>
                  <TextInput
                    value={repoUrl}
                    onChangeText={setRepoUrl}
                    placeholder="https://github.com/my-org/my-project"
                    placeholderTextColor="#888"
                    autoCapitalize="none"
                    className={`p-3 rounded-xl text-on-surface mb-3 border ${
                      isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                    }`}
                  />

                  <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Default Branch</Text>
                  <TextInput
                    value={defaultBranch}
                    onChangeText={setDefaultBranch}
                    placeholder="main"
                    placeholderTextColor="#888"
                    autoCapitalize="none"
                    className={`p-3 rounded-xl text-on-surface mb-4 border ${
                      isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                    }`}
                  />

                  <TouchableOpacity
                    onPress={handleSaveRepo}
                    disabled={saving}
                    className="bg-primary py-3 rounded-xl items-center flex-row justify-center"
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <MaterialIcons name="link" size={18} color={isDark ? '#1a1a1a' : '#fff'} />
                        <Text className={`font-bold text-xs ml-1.5 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                          Save & Connect Repository
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* Security & Token Safety Note */}
              <View className="p-4 rounded-2xl bg-surface-variant/20 border border-outline/10 mb-5">
                <View className="flex-row items-center mb-1">
                  <MaterialIcons name="security" size={16} color="#4648d4" />
                  <Text className="text-xs font-bold text-on-surface ml-1.5">Secure Architecture</Text>
                </View>
                <Text className="text-xs text-on-surface-variant leading-5">
                  Personal GitHub passwords are never requested or stored. Access tokens are handled securely server-side, preventing client token leakage.
                </Text>
              </View>

              {/* Member Exit Access Review Workflow */}
              <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-6">
                <View className="flex-row items-center mb-1.5">
                  <MaterialIcons name="manage-accounts" size={18} color="#FF9800" />
                  <Text className="text-xs font-bold text-on-surface ml-1.5 uppercase">
                    Handover & Access Review
                  </Text>
                </View>
                <Text className="text-xs text-on-surface-variant leading-5 mb-2">
                  When a collaborator leaves, open pull requests and assigned issues are automatically flagged for team leader reassignment before repository permissions are reviewed.
                </Text>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

