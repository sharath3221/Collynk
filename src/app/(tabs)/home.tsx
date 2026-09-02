import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState, useEffect, useCallback } from 'react';
import { Image, ScrollView, Text, TextInput, TouchableOpacity, View, ActivityIndicator, Alert, RefreshControl, PermissionsAndroid, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, useReducedMotion } from 'react-native-reanimated';
import { FeedService, FeedPost } from '../../services/feed.service';
import { StoryService, UserStoryGroup } from '../../services/story.service';
import { GamificationService, DailyChallenge } from '../../services/gamification.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonFeed } from '../../components/ui/SkeletonLoader';
import { Brand, Colors, QuickActions, Animation } from '../../constants/design-tokens';
import { NotificationService } from '../../services/notification.service';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

function QuickActionCard({ action, onPress }: { action: typeof QuickActions[number]; onPress: () => void }) {
  const scale = useSharedValue(1);
  const shouldReduceMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedTouchable
      onPress={onPress}
      onPressIn={() => { if (!shouldReduceMotion) scale.value = withSpring(0.94, Animation.spring); }}
      onPressOut={() => { if (!shouldReduceMotion) scale.value = withSpring(1, Animation.spring); }}
      activeOpacity={0.85}
      style={animatedStyle}
      className="flex-1 min-w-[30%] bg-surface-container-lowest border border-outline-variant/15 rounded-2xl p-3.5 items-center gap-2"
    >
      <View
        className="w-11 h-11 rounded-xl items-center justify-center"
        style={{ backgroundColor: `${action.gradient[0]}15` }}
      >
        <MaterialIcons name={action.icon as any} size={24} color={action.gradient[0]} />
      </View>
      <Text className="text-[12px] font-semibold text-on-surface text-center" numberOfLines={1}>
        {action.label}
      </Text>
    </AnimatedTouchable>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuthStore();
  const { profile } = useProfileStore();

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(true);

  const [storyGroups, setStoryGroups] = useState<UserStoryGroup[]>([]);
  const [isUploadingStory, setIsUploadingStory] = useState(false);

  const [postContent, setPostContent] = useState('');
  const [postImageBase64, setPostImageBase64] = useState<string | null>(null);
  const [postImageUri, setPostImageUri] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallenge | null>(null);

  const loadFeedAndStories = async () => {
    if (!session?.user?.id) return;
    try {
      setIsLoadingFeed(true);
      const [feedData, storiesData] = await Promise.all([
        FeedService.getFeedPosts(session.user.id),
        StoryService.getActiveStories()
      ]);
      setPosts(feedData);
      setStoryGroups(storiesData);

      // Load notifications count
      try {
        const count = await NotificationService.getUnreadCount(session.user.id);
        setUnreadCount(count);
      } catch (_) {}

      // Load daily challenge
      try {
        const summary = await GamificationService.getSummary();
        setDailyChallenge(summary.challenge);
      } catch (_) {}
    } catch (error) {
      console.error('Error loading feed/stories:', error);
    } finally {
      setIsLoadingFeed(false);
    }
  };

  useEffect(() => {
    loadFeedAndStories();
  }, [session?.user?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadFeedAndStories();
    setRefreshing(false);
  }, [session?.user?.id]);

  const handleAddStory = async () => {
    if (!session?.user?.id) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets[0]) {
      setIsUploadingStory(true);
      try {
        const asset = result.assets[0];
        const type = asset.type === 'video' ? 'video' : 'image';
        await StoryService.createStory(session.user.id, asset.uri, type);
        await loadFeedAndStories();
      } catch (error) {
        Alert.alert('Error', 'Failed to upload story');
      } finally {
        setIsUploadingStory(false);
      }
    }
  };

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets[0]) {
      setPostImageUri(result.assets[0].uri);
      setPostImageBase64(result.assets[0].base64 || null);
    }
  };

  const handlePost = async () => {
    if (!postContent.trim() && !postImageUri) return;
    if (!session?.user?.id) return;

    setIsPosting(true);
    try {
      await FeedService.createPost(session.user.id, postContent.trim(), postImageUri);
      setPostContent('');
      setPostImageUri(null);
      setPostImageBase64(null);
      await loadFeedAndStories();
    } catch (error) {
      Alert.alert('Error', 'Failed to publish post. Please try again.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLike = async (post: FeedPost) => {
    if (!session?.user?.id) return;

    const newHasLiked = !post.user_has_liked;
    const newLikesCount = newHasLiked ? post.likes_count + 1 : post.likes_count - 1;
    
    setPosts(currentPosts => currentPosts.map(p => 
      p.id === post.id 
        ? { ...p, user_has_liked: newHasLiked, likes_count: newLikesCount } 
        : p
    ));

    try {
      if (newHasLiked) {
        await FeedService.likePost(post.id, session.user.id);
      } else {
        await FeedService.unlikePost(post.id, session.user.id);
      }
    } catch (error) {
      setPosts(currentPosts => currentPosts.map(p => 
        p.id === post.id 
          ? { ...p, user_has_liked: !newHasLiked, likes_count: post.likes_count } 
          : p
      ));
      console.error('Failed to toggle like', error);
    }
  };

  const handleQuickAction = async (actionId: string) => {
    switch (actionId) {
      case 'voice':
        if (Platform.OS === 'android') {
          try { await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO); } catch (e) { console.warn(e); }
        }
        router.push({ pathname: '/match/searching', params: { type: 'audio' } });
        break;
      case 'video':
        if (Platform.OS === 'android') {
          try {
            await PermissionsAndroid.requestMultiple([
              PermissionsAndroid.PERMISSIONS.CAMERA,
              PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
            ]);
          } catch (e) { console.warn(e); }
        }
        router.push({ pathname: '/match/searching', params: { type: 'video' } });
        break;
      case 'projects':
        router.push('/(tabs)/projects');
        break;
      case 'events':
        router.push('/(tabs)/campus');
        break;
      case 'challenges':
        router.push('/(tabs)/gamification');
        break;
      case 'students':
        // Future: student discovery screen
        router.push('/(tabs)/campus');
        break;
    }
  };

  const firstName = profile?.name?.split(' ')[0] || 'there';

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <ScreenHeader
        notificationCount={unreadCount}
        onNotificationPress={() => router.push('/notifications')}
      />

      <ScrollView 
        className="flex-1" 
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} colors={[Colors.primary]} />
        }
      >
        <View className="px-5 pt-5 gap-6">

          {/* ── Welcome Section ────────────────────────── */}
          <View className="gap-1">
            <Text className="text-[28px] font-bold text-on-surface leading-tight">
              {getGreeting()}, {firstName} 👋
            </Text>
            <Text className="text-[15px] text-outline leading-relaxed">
              Ready to connect with someone new?
            </Text>
          </View>

          {/* ── Quick Actions Grid ─────────────────────── */}
          <View>
            <View className="flex-row flex-wrap gap-3">
              {QuickActions.map((action) => (
                <QuickActionCard
                  key={action.id}
                  action={action}
                  onPress={() => handleQuickAction(action.id)}
                />
              ))}
            </View>
          </View>

          {/* ── Daily Challenge Card ───────────────────── */}
          {dailyChallenge && (
            <Card variant="default" padding="lg">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center gap-2">
                  <Text style={{ fontSize: 18 }}>🎯</Text>
                  <Text className="text-[15px] font-bold text-on-surface">Today's Challenge</Text>
                </View>
                <View className="bg-primary/10 px-3 py-1 rounded-full">
                  <Text className="text-[12px] font-bold text-primary">+{dailyChallenge.xpReward} XP</Text>
                </View>
              </View>
              <Text className="text-[14px] text-on-surface-variant mb-3">{dailyChallenge.description}</Text>
              <ProgressBar
                progress={dailyChallenge.completed ? 1 : Math.min(dailyChallenge.progress / dailyChallenge.targetValue, 1)}
                color={dailyChallenge.completed ? 'success' : 'primary'}
              />
              <View className="flex-row items-center justify-between mt-2">
                <Text className="text-[12px] font-semibold text-outline">
                  {dailyChallenge.completed ? 'Completed ✓' : `${Math.min(dailyChallenge.progress, dailyChallenge.targetValue)} / ${dailyChallenge.targetValue}`}
                </Text>
                {!dailyChallenge.completed && (
                  <TouchableOpacity onPress={() => handleQuickAction('voice')} activeOpacity={0.7}>
                    <Text className="text-[13px] font-bold text-primary">Start →</Text>
                  </TouchableOpacity>
                )}
              </View>
            </Card>
          )}

          {/* ── Campus Stories ──────────────────────────── */}
          <View>
            <SectionHeader title="Campus Stories" actionLabel="View All" onAction={() => {}} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5 py-1">
              <View className="flex-row gap-4">
                {/* Your Story */}
                <TouchableOpacity onPress={handleAddStory} disabled={isUploadingStory} className="items-center gap-2">
                  <View className="relative">
                    <Avatar
                      uri={profile?.avatar_url}
                      name={profile?.name}
                      size="lg"
                    />
                    <View className="absolute -bottom-0.5 -right-0.5 w-6 h-6 bg-primary rounded-full items-center justify-center border-2 border-white">
                      {isUploadingStory ? (
                        <ActivityIndicator size={10} color="#fff" />
                      ) : (
                        <MaterialIcons name="add" size={14} color="#ffffff" />
                      )}
                    </View>
                  </View>
                  <Text className="text-[11px] font-medium text-outline">Your Story</Text>
                </TouchableOpacity>

                {/* Active Stories */}
                {storyGroups.map(group => (
                  <TouchableOpacity 
                    key={group.user.id} 
                    className="items-center gap-2"
                    onPress={() => router.push(`/story-viewer?userId=${group.user.id}`)}
                  >
                    <Avatar
                      uri={group.user.avatar_url}
                      name={group.user.name}
                      size="lg"
                      status="online"
                      showRing
                    />
                    <Text className="text-[11px] font-medium text-outline" numberOfLines={1}>
                      {group.user.name.split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* ── Create Post ─────────────────────────────── */}
          <Card variant="default" padding="md">
            <View className="flex-row gap-3">
              <Avatar uri={profile?.avatar_url} name={profile?.name} size="md" />
              <View className="flex-1 justify-center">
                <TextInput
                  className="text-[15px] text-on-surface min-h-[24px]"
                  placeholder="What's happening on campus?"
                  placeholderTextColor={Colors.outline}
                  value={postContent}
                  onChangeText={setPostContent}
                  multiline
                />
              </View>
            </View>
            {postImageUri && (
              <View className="mt-3 relative rounded-2xl overflow-hidden aspect-video border border-outline-variant/20 bg-surface-variant">
                <Image source={{ uri: postImageUri }} className="w-full h-full" resizeMode="cover" />
                <TouchableOpacity 
                  className="absolute top-2 right-2 bg-black/50 p-1.5 rounded-full"
                  onPress={() => { setPostImageUri(null); setPostImageBase64(null); }}
                >
                  <MaterialIcons name="close" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            )}
            <View className="mt-3 pt-3 border-t border-outline-variant/15 flex-row items-center justify-between">
              <View className="flex-row gap-3">
                <TouchableOpacity onPress={handlePickImage} className="p-1.5 rounded-lg active:bg-primary/10">
                  <MaterialIcons name="image" size={20} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity className="p-1.5 rounded-lg active:bg-secondary/10">
                  <MaterialIcons name="videocam" size={20} color={Colors.secondary} />
                </TouchableOpacity>
                <TouchableOpacity className="p-1.5 rounded-lg active:bg-accent/10">
                  <MaterialIcons name="poll" size={20} color={Colors.accent} />
                </TouchableOpacity>
              </View>
              <Button
                title="Post"
                onPress={handlePost}
                size="sm"
                disabled={(!postContent.trim() && !postImageUri) || isPosting}
                loading={isPosting}
              />
            </View>
          </Card>

          {/* ── Feed Posts ──────────────────────────────── */}
          <View>
            <SectionHeader title="Campus Feed" />
            {isLoadingFeed ? (
              <SkeletonFeed count={2} />
            ) : posts.length === 0 ? (
              <EmptyState
                emoji="📝"
                title="No posts yet"
                description="Be the first to share something with your campus!"
              />
            ) : (
              posts.map(post => {
                const postDate = new Date(post.created_at);
                const timeString = isNaN(postDate.getTime()) ? '' : postDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                return (
                  <Card key={post.id} variant="default" padding="none" className="mb-4">
                    {/* Post Header */}
                    <View className="p-4 flex-row justify-between items-center">
                      <View className="flex-row gap-3 items-center">
                        <Avatar
                          uri={post.author?.avatar_url}
                          name={post.author?.name}
                          size="sm"
                          status="online"
                        />
                        <View>
                          <Text className="text-[14px] font-bold text-on-surface">{post.author?.name || 'Unknown User'}</Text>
                          <Text className="text-[12px] text-outline">
                            {post.author?.department || 'Student'} • {timeString}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity className="p-1.5 rounded-full" accessibilityLabel="More options">
                        <MaterialIcons name="more-horiz" size={20} color={Colors.outline} />
                      </TouchableOpacity>
                    </View>

                    {/* Post Content */}
                    <View className="px-4 pb-3">
                      {post.content ? (
                        <Text className="text-[15px] text-on-surface mb-3 leading-relaxed">{post.content}</Text>
                      ) : null}
                      {post.image_url ? (
                        <View className="rounded-2xl overflow-hidden aspect-video bg-surface-variant">
                          <Image source={{ uri: post.image_url }} className="w-full h-full" resizeMode="cover" />
                        </View>
                      ) : null}
                    </View>

                    {/* Post Actions */}
                    <View className="px-4 py-3 border-t border-outline-variant/10 flex-row gap-6">
                      <TouchableOpacity 
                        className="flex-row items-center gap-1.5"
                        onPress={() => handleLike(post)}
                        accessibilityLabel={post.user_has_liked ? 'Unlike post' : 'Like post'}
                        accessibilityRole="button"
                      >
                        <MaterialIcons 
                          name={post.user_has_liked ? "favorite" : "favorite-border"} 
                          size={20} 
                          color={post.user_has_liked ? "#ef4444" : Colors.onSurfaceVariant} 
                        />
                        <Text className={`text-[13px] font-semibold ${post.user_has_liked ? "text-[#ef4444]" : "text-on-surface-variant"}`}>
                          {post.likes_count}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity className="flex-row items-center gap-1.5" accessibilityLabel="Comment">
                        <MaterialIcons name="chat-bubble-outline" size={18} color={Colors.onSurfaceVariant} />
                        <Text className="text-[13px] font-semibold text-on-surface-variant">0</Text>
                      </TouchableOpacity>
                      <TouchableOpacity className="flex-row items-center gap-1.5" accessibilityLabel="Share">
                        <MaterialIcons name="share" size={18} color={Colors.onSurfaceVariant} />
                      </TouchableOpacity>
                    </View>
                  </Card>
                );
              })
            )}
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
