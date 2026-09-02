import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Switch, Image, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CampusService, Club } from '../../services/campus.service';
import { useAuthStore } from '../../store/useAuthStore';

export default function CreateEventScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  
  const [clubs, setClubs] = useState<Club[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState('');
  
  const [isCollegeExclusive, setIsCollegeExclusive] = useState(false);
  
  const [teamRegistrationRequired, setTeamRegistrationRequired] = useState(false);
  const [minTeamSize, setMinTeamSize] = useState('1');
  const [maxTeamSize, setMaxTeamSize] = useState('1');
  
  const [eventDate, setEventDate] = useState(new Date(Date.now() + 86400000)); // Default to tomorrow
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadClubs() {
      if (!session?.user.id) return;
      try {
        const approvedClubs = await CampusService.getUserApprovedClubs(session.user.id);
        setClubs(approvedClubs);
        if (approvedClubs.length > 0) {
          setSelectedClubId(approvedClubs[0].id);
        } else {
          Alert.alert('Access Denied', 'You do not own any approved clubs to create events for.', [
            { text: 'OK', onPress: () => router.back() }
          ]);
        }
      } catch (error) {
        console.error(error);
        Alert.alert('Error', 'Failed to load your clubs.');
      } finally {
        setIsLoading(false);
      }
    }
    loadClubs();
  }, [session?.user.id]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      setImageBase64(result.assets[0].base64 || null);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      setEventDate(selectedDate);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || !location.trim() || !selectedClubId) {
      Alert.alert('Error', 'Please fill in the title and location.');
      return;
    }

    setIsSubmitting(true);
    try {
      const parsedPrice = isPaid ? parseFloat(price) : 0;
      if (isPaid && (isNaN(parsedPrice) || parsedPrice <= 0)) {
        Alert.alert('Error', 'Please enter a valid price.');
        setIsSubmitting(false);
        return;
      }

      const minSize = teamRegistrationRequired ? parseInt(minTeamSize) : 1;
      const maxSize = teamRegistrationRequired ? parseInt(maxTeamSize) : 1;

      if (teamRegistrationRequired && (isNaN(minSize) || isNaN(maxSize) || minSize < 1 || maxSize < minSize)) {
        Alert.alert('Error', 'Please enter valid minimum and maximum team sizes.');
        setIsSubmitting(false);
        return;
      }

      await CampusService.createEvent(
        selectedClubId, 
        title, 
        description, 
        eventDate, 
        location, 
        imageBase64, 
        parsedPrice, 
        isCollegeExclusive,
        teamRegistrationRequired,
        minSize,
        maxSize
      );
      
      Alert.alert(
        'Event Created!',
        'Your event is now live on the campus feed.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to create event. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator size="large" color="#4648d4" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-5 py-4 border-b border-surface-variant">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
          <MaterialIcons name="close" size={24} color="#1b1b1f" />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface">Post an Event</Text>
        <View className="w-10" />
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
        
        <Text className="text-[14px] font-bold text-on-surface mb-2">Hosting Club</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6 -mx-5 px-5">
          <View className="flex-row gap-2">
            {clubs.map(club => (
              <TouchableOpacity
                key={club.id}
                onPress={() => setSelectedClubId(club.id)}
                className={`px-5 py-2 rounded-full border ${selectedClubId === club.id ? 'bg-primary border-primary' : 'bg-white border-outline-variant/30'}`}
              >
                <Text className={`font-bold text-[14px] ${selectedClubId === club.id ? 'text-white' : 'text-on-surface-variant'}`}>
                  {club.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <View className="mb-6">
          <Text className="text-[14px] font-bold text-on-surface mb-2">Event Cover Photo</Text>
          <TouchableOpacity 
            onPress={pickImage}
            className="w-full h-40 bg-surface-variant rounded-xl items-center justify-center overflow-hidden border border-outline-variant/30"
          >
            {imageUri ? (
              <Image source={{ uri: imageUri }} className="w-full h-full" resizeMode="cover" />
            ) : (
              <>
                <MaterialIcons name="add-photo-alternate" size={32} color="#767586" />
                <Text className="text-[14px] text-on-surface-variant mt-2 font-medium">Upload Cover Photo</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View className="mb-6">
          <Text className="text-[14px] font-bold text-on-surface mb-2">Event Title *</Text>
          <TextInput
            className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
            placeholder="e.g. Intro to Robotics Workshop"
            placeholderTextColor="#767586"
            value={title}
            onChangeText={setTitle}
          />
        </View>

        <View className="mb-6">
          <Text className="text-[14px] font-bold text-on-surface mb-2">Location *</Text>
          <TextInput
            className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
            placeholder="e.g. Student Union Hall B"
            placeholderTextColor="#767586"
            value={location}
            onChangeText={setLocation}
          />
        </View>

        <View className="mb-6">
          <Text className="text-[14px] font-bold text-on-surface mb-2">Date & Time *</Text>
          
          {Platform.OS === 'ios' ? (
            <View className="w-full bg-surface-variant rounded-xl p-2 items-start justify-center">
              <DateTimePicker
                value={eventDate}
                mode="datetime"
                display="default"
                onChange={onDateChange}
                style={{ width: 250, height: 40 }}
              />
            </View>
          ) : (
            <>
              <TouchableOpacity 
                className="w-full bg-surface-variant rounded-xl p-4 flex-row items-center justify-between"
                onPress={() => setShowDatePicker(true)}
              >
                <Text className="text-[16px] text-on-surface">
                  {eventDate.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </Text>
                <MaterialIcons name="edit" size={20} color="#767586" />
              </TouchableOpacity>

              {showDatePicker && (
                <DateTimePicker
                  value={eventDate}
                  mode="datetime"
                  display="default"
                  onChange={onDateChange}
                />
              )}
            </>
          )}
        </View>

        <View className="mb-6">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-[14px] font-bold text-on-surface">Paid Event?</Text>
            <Switch
              value={isPaid}
              onValueChange={setIsPaid}
              trackColor={{ false: '#767586', true: '#4648d4' }}
              thumbColor="#ffffff"
            />
          </View>
          {isPaid && (
            <View>
              <Text className="text-[14px] font-bold text-on-surface mb-2 mt-2">Ticket Price (₹) *</Text>
              <TextInput
                className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
                placeholder="e.g. 500"
                placeholderTextColor="#767586"
                keyboardType="numeric"
                value={price}
                onChangeText={setPrice}
              />
            </View>
          )}
        </View>

        <View className="mb-6">
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-1 mr-4">
              <Text className="text-[14px] font-bold text-on-surface">Restrict to My College Only?</Text>
              <Text className="text-[12px] text-on-surface-variant mt-1">If enabled, students from other colleges will not be able to see or join this event.</Text>
            </View>
            <Switch
              value={isCollegeExclusive}
              onValueChange={setIsCollegeExclusive}
              trackColor={{ false: '#767586', true: '#4648d4' }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        <View className="mb-6">
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-1 mr-4">
              <Text className="text-[14px] font-bold text-on-surface">Team Registration Required?</Text>
              <Text className="text-[12px] text-on-surface-variant mt-1">Participants will register as a team. The Team Lead pays the full fee.</Text>
            </View>
            <Switch
              value={teamRegistrationRequired}
              onValueChange={setTeamRegistrationRequired}
              trackColor={{ false: '#767586', true: '#4648d4' }}
              thumbColor="#ffffff"
            />
          </View>
          {teamRegistrationRequired && (
            <View className="flex-row gap-4 mt-2">
              <View className="flex-1">
                <Text className="text-[14px] font-bold text-on-surface mb-2">Min Team Size</Text>
                <TextInput
                  className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
                  placeholder="e.g. 2"
                  placeholderTextColor="#767586"
                  keyboardType="numeric"
                  value={minTeamSize}
                  onChangeText={setMinTeamSize}
                />
              </View>
              <View className="flex-1">
                <Text className="text-[14px] font-bold text-on-surface mb-2">Max Team Size</Text>
                <TextInput
                  className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
                  placeholder="e.g. 4"
                  placeholderTextColor="#767586"
                  keyboardType="numeric"
                  value={maxTeamSize}
                  onChangeText={setMaxTeamSize}
                />
              </View>
            </View>
          )}
        </View>

        <View className="mb-6">
          <Text className="text-[14px] font-bold text-on-surface mb-2">Description</Text>
          <TextInput
            className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
            placeholder="What will happen at this event?"
            placeholderTextColor="#767586"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <TouchableOpacity 
          className={`w-full py-4 rounded-xl items-center mt-2 ${(!title.trim() || !location.trim()) ? 'bg-surface-variant' : 'bg-primary'}`}
          onPress={handleSubmit}
          disabled={!title.trim() || !location.trim() || isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className={`font-bold text-[16px] ${(!title.trim() || !location.trim()) ? 'text-on-surface-variant' : 'text-white'}`}>
              Publish Event
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
