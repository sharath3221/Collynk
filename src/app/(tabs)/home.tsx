import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState, useEffect, useCallback } from 'react';
import { Image, ScrollView, Text, TextInput, TouchableOpacity, View, ActivityIndicator, Alert, RefreshControl, PermissionsAndroid, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { FeedService, FeedPost } from '../../services/feed.service';
import { StoryService, UserStoryGroup } from '../../services/story.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';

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
      await loadFeedAndStories(); // Refresh feed
    } catch (error) {
      Alert.alert('Error', 'Failed to publish post. Please try again.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLike = async (post: FeedPost) => {
    if (!session?.user?.id) return;

    // Optimistic UI update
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
      // Revert if failed
      setPosts(currentPosts => currentPosts.map(p => 
        p.id === post.id 
          ? { ...p, user_has_liked: !newHasLiked, likes_count: post.likes_count } 
          : p
      ));
      console.error('Failed to toggle like', error);
    }
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* TopAppBar */}
      <View className="flex-row justify-between items-center px-4 w-full h-16 bg-surface/80 border-b border-surface-variant z-50">
        <View className="flex-row items-center gap-3">
          <Image 
            source={require('../../../assets/images/logo.png')} 
            style={{ width: 32, height: 32, borderRadius: 16 }}
            resizeMode="contain"
          />
          <Text className="text-[22px] font-bold text-primary">Campus Connect</Text>
        </View>
        <TouchableOpacity className="w-10 h-10 items-center justify-center rounded-full bg-surface-container-low text-primary">
          <MaterialIcons name="notifications" size={24} color="#4648d4" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        className="flex-1" 
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4648d4" colors={['#4648d4']} />
        }
      >
        <View className="px-5 mt-4 space-y-6">

          {/* Campus Stories / Active Clubs */}
          <View>
            <View className="flex-row items-center justify-between mb-2 px-1">
              <Text className="text-[22px] font-bold text-on-surface">Campus Feed</Text>
              <TouchableOpacity>
                <Text className="text-[14px] font-semibold text-primary">View All</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-2">
              <View className="flex-row gap-4">
                {/* Your Story */}
                <TouchableOpacity onPress={handleAddStory} disabled={isUploadingStory} className="items-center gap-2">
                  <View className="w-16 h-16 rounded-3xl bg-primary-container items-center justify-center shadow-md border-2 border-transparent overflow-hidden">
                    {isUploadingStory ? (
                      <ActivityIndicator color="#4648d4" />
                    ) : profile?.avatar_url ? (
                       <Image source={{ uri: profile.avatar_url }} className="w-full h-full opacity-50" />
                    ) : (
                      <MaterialIcons name="add" size={32} color="#4648d4" style={{ position: 'absolute' }} />
                    )}
                    {!isUploadingStory && <MaterialIcons name="add" size={32} color={profile?.avatar_url ? '#fff' : '#4648d4'} style={{ position: 'absolute' }} />}
                  </View>
                  <Text className="text-[12px] font-medium text-on-surface-variant">Your Story</Text>
                </TouchableOpacity>

                {/* Render Active Stories */}
                {storyGroups.map(group => (
                  <TouchableOpacity 
                    key={group.user.id} 
                    className="items-center gap-2"
                    onPress={() => router.push(`/story-viewer?userId=${group.user.id}`)}
                  >
                    <View className="w-16 h-16 rounded-3xl p-[2px] bg-primary">
                      <View className="w-full h-full rounded-[22px] overflow-hidden border-2 border-surface bg-surface-variant items-center justify-center">
                        {group.user.avatar_url ? (
                          <Image
                            source={{ uri: group.user.avatar_url }}
                            className="w-full h-full"
                            resizeMode="cover"
                          />
                        ) : (
                          <Text className="font-bold text-on-surface-variant text-[18px]">{group.user.name.charAt(0).toUpperCase()}</Text>
                        )}
                      </View>
                    </View>
                    <Text className="text-[12px] font-medium text-on-surface-variant" numberOfLines={1}>
                      {group.user.name.split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Create Post Section */}
          <View className="bg-surface rounded-[24px] p-4 shadow-sm border border-surface-variant">
            <View className="flex-row gap-4">
              <View className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary/10 flex-shrink-0 bg-surface-variant items-center justify-center">
                {profile?.avatar_url ? (
                  <Image
                    source={{ uri: profile.avatar_url }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-[18px] text-on-surface-variant font-bold">{profile?.name?.charAt(0)?.toUpperCase() || 'U'}</Text>
                )}
              </View>
              <View className="flex-1 justify-center">
                <TextInput
                  className="text-[16px] text-on-surface"
                  placeholder="What's happening on campus?"
                  placeholderTextColor="#767586"
                  value={postContent}
                  onChangeText={setPostContent}
                  multiline
                />
              </View>
            </View>
            {postImageUri && (
              <View className="mt-4 relative rounded-xl overflow-hidden aspect-video border border-surface-variant">
                <Image source={{ uri: postImageUri }} className="w-full h-full" resizeMode="cover" />
                <TouchableOpacity 
                  className="absolute top-2 right-2 bg-black/50 p-1 rounded-full"
                  onPress={() => {
                    setPostImageUri(null);
                    setPostImageBase64(null);
                  }}
                >
                  <MaterialIcons name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            )}
            <View className="mt-4 pt-4 border-t border-surface-variant flex-row items-center justify-between">
              <View className="flex-row gap-4">
                <TouchableOpacity onPress={handlePickImage} className="flex-row items-center gap-1.5 p-1">
                  <MaterialIcons name="image" size={20} color="#4648d4" />
                </TouchableOpacity>
                <TouchableOpacity className="flex-row items-center gap-1.5 p-1">
                  <MaterialIcons name="videocam" size={20} color="#6b38d4" />
                </TouchableOpacity>
                <TouchableOpacity className="flex-row items-center gap-1.5 p-1">
                  <MaterialIcons name="poll" size={20} color="#00628d" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity 
                className={`px-6 py-2 rounded-full shadow-sm ${(!postContent.trim() && !postImageUri) || isPosting ? 'bg-surface-variant' : 'bg-primary'}`}
                onPress={handlePost}
                disabled={(!postContent.trim() && !postImageUri) || isPosting}
              >
                {isPosting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className={`font-bold text-[14px] ${(!postContent.trim() && !postImageUri) ? 'text-outline' : 'text-white'}`}>Post</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Announcements Section */}
          <View className="rounded-[24px] p-6 bg-primary-container border border-primary/20 overflow-hidden relative">
            <MaterialIcons name="campaign" size={80} color="#ffffff" style={{ position: 'absolute', right: 10, top: 10, opacity: 0.2 }} />
            <View className="flex-row items-center gap-2 mb-1">
              <MaterialIcons name="campaign" size={16} color="#ffffff" />
              <Text className="text-white font-bold text-[12px] tracking-widest uppercase">Official Announcement</Text>
            </View>
            <Text className="text-[22px] font-bold text-white mb-2">Spring Gala Tickets!</Text>
            <Text className="text-[16px] text-white/90 mb-4">The most awaited event of the year is here. Grab your early bird tickets at the Student Union.</Text>
            <View className="flex-row gap-3">
              <TouchableOpacity className="bg-surface-container-lowest px-5 py-2 rounded-[16px]">
                <Text className="text-primary font-bold text-[14px]">Get Tickets</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Feed Posts */}
          {isLoadingFeed ? (
            <ActivityIndicator size="large" color="#4648d4" className="mt-10" />
          ) : posts.length === 0 ? (
            <View className="items-center mt-10">
              <Text className="text-on-surface-variant">No posts yet. Be the first to post!</Text>
            </View>
          ) : (
            posts.map(post => {
              const postDate = new Date(post.created_at);
              const timeString = isNaN(postDate.getTime()) ? '' : postDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

              return (
                <View key={post.id} className="bg-surface rounded-[32px] overflow-hidden shadow-sm border border-surface-variant mb-4">
                  <View className="p-4 flex-row justify-between items-center">
                    <View className="flex-row gap-3 items-center">
                      <View className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary bg-surface-variant items-center justify-center">
                        {post.author?.avatar_url ? (
                          <Image source={{ uri: post.author.avatar_url }} className="w-full h-full" resizeMode="cover" />
                        ) : (
                          <Text className="text-primary font-bold text-[16px]">{post.author?.name?.charAt(0)?.toUpperCase() || 'U'}</Text>
                        )}
                      </View>
                      <View>
                        <Text className="text-[14px] font-bold text-on-surface">{post.author?.name || 'Unknown User'}</Text>
                        <Text className="text-[12px] text-outline">
                          {post.author?.department || 'Student'} • {timeString}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity>
                      <MaterialIcons name="more-horiz" size={24} color="#767586" />
                    </TouchableOpacity>
                  </View>
                  <View className="px-4 pb-4">
                    {post.content ? (
                      <Text className="text-[16px] text-on-surface mb-3">{post.content}</Text>
                    ) : null}
                    {post.image_url ? (
                      <View className="rounded-[16px] overflow-hidden aspect-video border border-surface-variant bg-surface-variant">
                        <Image source={{ uri: post.image_url }} className="w-full h-full" resizeMode="cover" />
                      </View>
                    ) : null}
                  </View>
                  <View className="px-4 py-3 bg-surface-container-low border-t border-surface-variant flex-row justify-between">
                    <View className="flex-row gap-6">
                      <TouchableOpacity 
                        className="flex-row items-center gap-1.5"
                        onPress={() => handleLike(post)}
                      >
                        <MaterialIcons 
                          name={post.user_has_liked ? "favorite" : "favorite-border"} 
                          size={20} 
                          color={post.user_has_liked ? "#e91e63" : "#464554"} 
                        />
                        <Text className={`text-[14px] font-semibold ${post.user_has_liked ? "text-[#e91e63]" : "text-on-surface-variant"}`}>
                          {post.likes_count}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity className="flex-row items-center gap-1.5">
                        <MaterialIcons name="chat-bubble-outline" size={20} color="#464554" />
                        <Text className="text-[14px] font-semibold text-on-surface-variant">0</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* FAB - Connect / Match Buttons */}
      <View className="absolute bottom-28 right-6 flex-col gap-4 z-50">
        
        {/* Video Match */}
        <TouchableOpacity 
          className="w-16 h-16 rounded-[24px] bg-[#6b38d4] items-center justify-center shadow-xl border-2 border-white/20"
          onPress={async () => {
            if (Platform.OS === 'android') {
              try {
                await PermissionsAndroid.requestMultiple([
                  PermissionsAndroid.PERMISSIONS.CAMERA,
                  PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
                ]);
              } catch (e) {
                console.warn(e);
              }
            }
            router.push({ pathname: '/match/searching', params: { type: 'video' } });
          }}
        >
          <MaterialIcons name="videocam" size={32} color="#ffffff" />
        </TouchableOpacity>

        {/* Audio Match */}
        <TouchableOpacity 
          className="w-16 h-16 rounded-[24px] bg-[#4648d4] items-center justify-center shadow-xl border-2 border-white/20"
          onPress={async () => {
            if (Platform.OS === 'android') {
              try {
                await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
              } catch (e) {
                console.warn(e);
              }
            }
            router.push({ pathname: '/match/searching', params: { type: 'audio' } });
          }}
        >
          <MaterialIcons name="headset" size={32} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}
