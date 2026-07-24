import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Image, TouchableOpacity, Dimensions, Animated, ActivityIndicator, SafeAreaView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MaterialIcons } from '@expo/vector-icons';
import { StoryService, UserStoryGroup, Story } from '../services/story.service';

const { width, height } = Dimensions.get('window');
const STORY_DURATION = 5000; // 5 seconds for images

function StoryVideoPlayer({ url, onReady, onFinish, isActive }: { url: string, onReady: (duration: number) => void, onFinish: () => void, isActive: boolean }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    p.muted = false;
    if (isActive) {
      p.play();
    }
  });

  useEffect(() => {
    if (!player) return;
    const playToEndSub = player.addListener('playToEnd', () => {
      onFinish();
    });
    const statusSub = player.addListener('statusChange', (event) => {
      if (event.status === 'readyToPlay') {
        onReady(player.duration ? player.duration * 1000 : 5000);
      }
    });

    if (isActive) {
      player.play();
    } else {
      player.pause();
    }

    return () => {
      playToEndSub.remove();
      statusSub.remove();
    };
  }, [player, isActive, onFinish, onReady]);

  return (
    <VideoView
      player={player}
      style={styles.media}
      nativeControls={false}
      allowsFullscreen={false}
      contentFit="cover"
    />
  );
}

export default function StoryViewerScreen() {
  const router = useRouter();
  const { userId } = useLocalSearchParams();
  
  const [storyGroup, setStoryGroup] = useState<UserStoryGroup | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loadStories = async () => {
      try {
        const groups = await StoryService.getActiveStories();
        const group = groups.find(g => g.user.id === userId);
        if (group && group.stories.length > 0) {
          setStoryGroup(group);
        } else {
          router.back();
        }
      } catch (error) {
        console.error(error);
        router.back();
      } finally {
        setIsLoading(false);
      }
    };
    loadStories();
  }, [userId]);

  const startAnimation = (duration: number = STORY_DURATION) => {
    progressAnim.setValue(0);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: duration,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        handleNext();
      }
    });
  };

  useEffect(() => {
    if (!storyGroup) return;
    
    const currentStory = storyGroup.stories[currentIndex];
    
    if (currentStory.media_type === 'image') {
      startAnimation(STORY_DURATION);
    } else {
      // For video, we wait for it to be ready to play before starting the animation
      progressAnim.setValue(0);
    }

    return () => {
      progressAnim.stopAnimation();
    };
  }, [currentIndex, storyGroup]);

  const handleNext = () => {
    if (!storyGroup) return;
    if (currentIndex < storyGroup.stories.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      router.back(); // End of stories
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    } else {
      router.back();
    }
  };

  const handlePress = (evt: any) => {
    const x = evt.nativeEvent.locationX;
    if (x < width / 3) {
      handlePrev();
    } else {
      handleNext();
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  if (!storyGroup) return null;

  const currentStory = storyGroup.stories[currentIndex];

  return (
    <SafeAreaView style={styles.container}>
      {/* Progress Bars */}
      <View style={styles.progressContainer}>
        {storyGroup.stories.map((story, index) => {
          return (
            <View key={story.id} style={styles.progressBarBackground}>
              <Animated.View
                style={[
                  styles.progressBarFill,
                  {
                    width: index === currentIndex
                      ? progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })
                      : index < currentIndex ? '100%' : '0%'
                  }
                ]}
              />
            </View>
          );
        })}
      </View>

      {/* Header Info */}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          {storyGroup.user.avatar_url ? (
            <Image source={{ uri: storyGroup.user.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.fallbackAvatar]}>
              <Text style={styles.fallbackAvatarText}>{storyGroup.user.name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <Text style={styles.userName}>{storyGroup.user.name}</Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <MaterialIcons name="close" size={28} color="#ffffff" />
        </TouchableOpacity>
      </View>

      {/* Media Content */}
      <TouchableOpacity activeOpacity={1} onPress={handlePress} style={styles.mediaContainer}>
        {currentStory.media_type === 'image' ? (
          <Image
            source={{ uri: currentStory.media_url }}
            style={styles.media}
            resizeMode="cover"
          />
        ) : (
          <StoryVideoPlayer
            url={currentStory.media_url}
            isActive={true}
            onReady={(duration) => {
              startAnimation(duration);
            }}
            onFinish={() => {
              // startAnimation finishes and calls handleNext, but just in case:
              handleNext();
            }}
          />
        )}
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingTop: 10,
    gap: 4,
    position: 'absolute',
    top: 50, // rough safe area inset
    left: 0,
    right: 0,
    zIndex: 10,
  },
  progressBarBackground: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'absolute',
    top: 70, // rough safe area inset + progress bar
    left: 10,
    right: 10,
    zIndex: 10,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
  fallbackAvatar: {
    backgroundColor: '#333333',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackAvatarText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  userName: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  closeBtn: {
    padding: 5,
  },
  mediaContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  media: {
    width: '100%',
    height: '100%',
  },
});
