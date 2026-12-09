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
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ProjectService } from '../../services/project.service';

interface NotionIntegrationModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  projectDescription?: string;
  notionUrl?: string | null;
  tasks: any[];
  onNotionUrlUpdated: (url: string | null) => void;
  onTasksImported?: () => void;
}

export const NotionIntegrationModal: React.FC<NotionIntegrationModalProps> = ({
  visible,
  onClose,
  projectId,
  projectTitle,
  projectDescription,
  notionUrl,
  tasks,
  onNotionUrlUpdated,
  onTasksImported,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [activeTab, setActiveTab] = useState<'workspace' | 'create_todo' | 'import_export'>('workspace');
  const [currentUrl, setCurrentUrl] = useState(notionUrl || '');
  const [isEditingUrl, setIsEditingUrl] = useState(!notionUrl);
  const [savingUrl, setSavingUrl] = useState(false);

  // Import state
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    setCurrentUrl(notionUrl || '');
    setIsEditingUrl(!notionUrl);
  }, [notionUrl, visible]);

  const handleSaveNotionUrl = async () => {
    if (currentUrl.trim() && !currentUrl.includes('notion.')) {
      Alert.alert('Notice', 'Please make sure this is a valid Notion URL (e.g., https://notion.so/...).');
    }

    setSavingUrl(true);
    try {
      const success = await ProjectService.updateProjectIntegrations(projectId, {
        notion_url: currentUrl.trim() || undefined,
      });

      if (success) {
        onNotionUrlUpdated(currentUrl.trim() || null);
        setIsEditingUrl(false);
        Alert.alert('Success', 'Notion workspace URL updated!');
      } else {
        Alert.alert('Error', 'Failed to update Notion URL.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update.');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleUnlink = async () => {
    Alert.alert('Unlink Notion', 'Do you want to unlink the current Notion board from this project?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unlink',
        style: 'destructive',
        onPress: async () => {
          setSavingUrl(true);
          try {
            await ProjectService.updateProjectIntegrations(projectId, {
              notion_url: '',
            });
            setCurrentUrl('');
            onNotionUrlUpdated(null);
            setIsEditingUrl(true);
          } finally {
            setSavingUrl(false);
          }
        },
      },
    ]);
  };

  const handleCopyTemplate = async () => {
    const template = ProjectService.generateNotionProjectTemplate(projectTitle, projectDescription);
    await ProjectService.shareText(`Notion Template: ${projectTitle}`, template);
  };

  const handleExportTasks = async () => {
    if (tasks.length === 0) {
      Alert.alert('No Tasks', 'There are no tasks to export yet. Add some tasks first!');
      return;
    }
    const md = ProjectService.generateNotionTasksMarkdown(projectTitle, tasks);
    await ProjectService.shareText(`${projectTitle} — Notion Tasks Checklist`, md);
  };

  const handleImportTasks = async () => {
    if (!importText.trim()) {
      Alert.alert('Empty Text', 'Please paste checklist items or to-dos to import.');
      return;
    }

    setImporting(true);
    try {
      const count = await ProjectService.batchCreateTasks(projectId, importText);
      Alert.alert('Success', `Successfully imported ${count} tasks into your To-Do column!`);
      setImportText('');
      if (onTasksImported) onTasksImported();
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to import tasks.');
    } finally {
      setImporting(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-end bg-black/60"
      >
        <View
          className="rounded-t-3xl max-h-[88%] pb-6"
          style={{ backgroundColor: isDark ? '#19191c' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center">
              <View
                className="w-9 h-9 rounded-xl items-center justify-center mr-3 border"
                style={{
                  backgroundColor: isDark ? '#26262b' : '#000000',
                  borderColor: isDark ? '#444' : '#222',
                }}
              >
                <Text className="text-white font-extrabold text-lg" style={{ fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' }}>
                  N
                </Text>
              </View>
              <View>
                <Text className="text-xl font-bold text-on-surface">Notion Workspace</Text>
                <Text className="text-xs text-on-surface-variant">To-Do lists & project process tracking</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
              <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
          </View>

          {/* Tab Selector */}
          <View className="flex-row mx-5 my-3 bg-surface-variant/30 rounded-xl p-1">
            <TouchableOpacity
              onPress={() => setActiveTab('workspace')}
              className={`flex-1 py-2 rounded-lg items-center ${activeTab === 'workspace' ? 'bg-primary' : 'bg-transparent'}`}
            >
              <Text
                className={`text-xs font-bold ${
                  activeTab === 'workspace'
                    ? (isDark ? 'text-[#1a1a1a]' : 'text-white')
                    : 'text-on-surface-variant'
                }`}
              >
                Board Link
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('create_todo')}
              className={`flex-1 py-2 rounded-lg items-center ${activeTab === 'create_todo' ? 'bg-primary' : 'bg-transparent'}`}
            >
              <Text
                className={`text-xs font-bold ${
                  activeTab === 'create_todo'
                    ? (isDark ? 'text-[#1a1a1a]' : 'text-white')
                    : 'text-on-surface-variant'
                }`}
              >
                Notion To-Dos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('import_export')}
              className={`flex-1 py-2 rounded-lg items-center ${activeTab === 'import_export' ? 'bg-primary' : 'bg-transparent'}`}
            >
              <Text
                className={`text-xs font-bold ${
                  activeTab === 'import_export'
                    ? (isDark ? 'text-[#1a1a1a]' : 'text-white')
                    : 'text-on-surface-variant'
                }`}
              >
                Import / Export
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab Contents */}
          <ScrollView className="px-5" showsVerticalScrollIndicator={false}>
            {activeTab === 'workspace' && (
              <View className="pb-6">
                {notionUrl && !isEditingUrl ? (
                  /* Connected Notion Card */
                  <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                    <View className="flex-row items-center mb-2">
                      <View className="w-2.5 h-2.5 rounded-full bg-[#4CAF50] mr-2" />
                      <Text className="text-xs font-bold text-[#4CAF50] uppercase tracking-wider">
                        Notion Board Connected
                      </Text>
                    </View>
                    <Text className="text-sm font-semibold text-on-surface mb-1">
                      {projectTitle} Tracker
                    </Text>
                    <Text className="text-xs text-on-surface-variant mb-4" numberOfLines={2}>
                      {notionUrl}
                    </Text>

                    {/* Action buttons */}
                    <TouchableOpacity
                      onPress={() => ProjectService.openNotion(notionUrl)}
                      className="py-3 px-4 rounded-xl flex-row items-center justify-center mb-2.5 shadow-sm"
                      style={{ backgroundColor: isDark ? '#ffffff' : '#000000' }}
                      activeOpacity={0.8}
                    >
                      <Text
                        className="font-bold text-sm mr-2"
                        style={{ color: isDark ? '#000000' : '#ffffff' }}
                      >
                        Open in Notion App / Web
                      </Text>
                      <MaterialIcons
                        name="open-in-new"
                        size={16}
                        color={isDark ? '#000000' : '#ffffff'}
                      />
                    </TouchableOpacity>

                    <View className="flex-row items-center justify-between">
                      <TouchableOpacity
                        onPress={() => setIsEditingUrl(true)}
                        className="flex-row items-center py-1.5 px-3 rounded-lg bg-surface-variant/40"
                      >
                        <MaterialIcons name="edit" size={14} color={isDark ? '#bec2ff' : '#4648d4'} />
                        <Text className="text-xs font-semibold text-primary ml-1.5">Edit Link</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={handleUnlink}
                        className="flex-row items-center py-1.5 px-3 rounded-lg"
                      >
                        <MaterialIcons name="link-off" size={14} color="#ba1a1a" />
                        <Text className="text-xs font-semibold text-[#ba1a1a] ml-1.5">Unlink</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  /* Connect or Edit Form */
                  <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                    <Text className="text-base font-bold text-on-surface mb-1">
                      Connect Notion Project Tracker
                    </Text>
                    <Text className="text-xs text-on-surface-variant mb-3 leading-4">
                      Link your team's Notion board, database, or documentation page so all collaborators can easily track the project process.
                    </Text>

                    <Text className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                      Notion Page / Database URL
                    </Text>
                    <TextInput
                      value={currentUrl}
                      onChangeText={setCurrentUrl}
                      placeholder="https://www.notion.so/my-workspace/..."
                      placeholderTextColor={isDark ? '#888' : '#aaa'}
                      autoCapitalize="none"
                      className={`px-3.5 py-2.5 rounded-xl text-on-surface mb-3 border ${
                        isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                      }`}
                    />

                    <View className="flex-row items-center justify-end">
                      {notionUrl && (
                        <TouchableOpacity
                          onPress={() => setIsEditingUrl(false)}
                          className="mr-3 px-3 py-2"
                        >
                          <Text className="text-xs text-on-surface-variant">Cancel</Text>
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        onPress={handleSaveNotionUrl}
                        disabled={savingUrl}
                        className="bg-primary px-4 py-2.5 rounded-xl flex-row items-center"
                      >
                        {savingUrl ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <>
                            <MaterialIcons name="link" size={16} color={isDark ? '#1a1a1a' : '#fff'} />
                            <Text className={`text-xs font-bold ml-1.5 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                              Save Notion Link
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Quick Helper to Open Notion */}
                <View className="p-4 rounded-2xl bg-surface-variant/20 border border-outline/10">
                  <Text className="text-xs font-bold text-on-surface mb-1">Don't have a Notion page yet?</Text>
                  <Text className="text-xs text-on-surface-variant mb-3">
                    Open a new blank Notion document or use our ready-made project process template.
                  </Text>

                  <TouchableOpacity
                    onPress={() => ProjectService.openNotion()}
                    className="py-2.5 px-3.5 rounded-xl border border-outline/25 flex-row items-center justify-center bg-surface"
                  >
                    <MaterialIcons name="add-circle-outline" size={16} color={isDark ? '#bec2ff' : '#4648d4'} />
                    <Text className="text-xs font-bold text-primary ml-1.5">
                      Open New Page in Notion (notion.so/new)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {activeTab === 'create_todo' && (
              <View className="pb-6">
                <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                  <Text className="text-base font-bold text-on-surface mb-1">
                    Create Notion To-Do & Process Tracker
                  </Text>
                  <Text className="text-xs text-on-surface-variant mb-3 leading-4">
                    Generate a structured roadmap template formatted for Notion with milestones, sprint to-dos, and project goals.
                  </Text>

                  {/* Template Preview Box */}
                  <View className="p-3 rounded-xl bg-surface-variant/40 border border-outline/10 mb-4 max-h-40 overflow-hidden">
                    <Text className="text-[11px] font-mono text-on-surface" numberOfLines={7}>
                      {ProjectService.generateNotionProjectTemplate(projectTitle, projectDescription)}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={handleCopyTemplate}
                    className="py-3 px-4 rounded-xl flex-row items-center justify-center mb-2.5 bg-primary shadow-sm"
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="content-copy" size={16} color={isDark ? '#1a1a1a' : '#fff'} />
                    <Text className={`font-bold text-xs ml-2 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                      Share / Copy Template to Clipboard
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => ProjectService.openNotion()}
                    className="py-2.5 px-4 rounded-xl flex-row items-center justify-center border border-outline/20 bg-surface"
                  >
                    <MaterialIcons name="launch" size={16} color={isDark ? '#bec2ff' : '#4648d4'} />
                    <Text className="font-semibold text-xs text-primary ml-1.5">
                      Open Notion to Paste & Edit
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {activeTab === 'import_export' && (
              <View className="pb-6">
                {/* Export Current Tasks */}
                <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                  <Text className="text-sm font-bold text-on-surface mb-1">
                    Export Current App Tasks to Notion
                  </Text>
                  <Text className="text-xs text-on-surface-variant mb-3 leading-4">
                    Convert your current Kanban board ({tasks.length} tasks) into Notion-compatible markdown checkboxes (- [ ]).
                  </Text>

                  <TouchableOpacity
                    onPress={handleExportTasks}
                    className="py-2.5 px-3.5 rounded-xl bg-primary flex-row items-center justify-center"
                  >
                    <MaterialIcons name="file-upload" size={16} color={isDark ? '#1a1a1a' : '#fff'} />
                    <Text className={`text-xs font-bold ml-1.5 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                      Export & Share Tasks to Notion
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Import Tasks from Notion */}
                <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <Text className="text-sm font-bold text-on-surface mb-1">
                    Import To-Dos from Notion into App
                  </Text>
                  <Text className="text-xs text-on-surface-variant mb-2 leading-4">
                    Paste your to-do checklist copied from Notion. Each line will become a task in your "To Do" column.
                  </Text>

                  <TextInput
                    value={importText}
                    onChangeText={setImportText}
                    multiline
                    numberOfLines={5}
                    placeholder="- [ ] Design authentication flow&#10;- [ ] Build LiveKit voice room&#10;- [ ] Setup database migrations"
                    placeholderTextColor={isDark ? '#888' : '#aaa'}
                    className={`p-3 rounded-xl text-on-surface text-xs font-mono mb-3 border min-h-[90px] ${
                      isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                    }`}
                    textAlignVertical="top"
                  />

                  <TouchableOpacity
                    onPress={handleImportTasks}
                    disabled={importing}
                    className="py-2.5 px-4 rounded-xl flex-row items-center justify-center"
                    style={{ backgroundColor: isDark ? '#bec2ff' : '#4648d4' }}
                  >
                    {importing ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <MaterialIcons name="add-task" size={16} color={isDark ? '#1a1a1a' : '#fff'} />
                        <Text className={`text-xs font-bold ml-1.5 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                          Import as Project Tasks
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

