import { ObjectId } from 'mongodb';

// User types
export interface User {
  _id: ObjectId;
  id: number;
  email: string;
  password: string;
  username: string;
  full_name: string;
  profile_pic: string;
  is_admin: boolean;
  region: string;
  subscription_status: string;
  subscription_expiry: Date;
  created_at: Date;
  updated_at: Date;
}

// Movie types
export interface Movie {
  _id: ObjectId;
  id: number;
  title: string;
  description: string;
  thumbnail: string;
  video_url: string;
  duration: number;
  release_date: Date;
  region: string;
  category: string;
  language: string;
  is_live: boolean;
  is_premium: boolean;
  created_at: Date;
  updated_at: Date;
}

// Song types
export interface Song {
  _id: ObjectId;
  id: number;
  title: string;
  artist: string;
  album: string;
  cover_image: string;
  audio_url: string;
  duration: number;
  genre: string;
  release_date: Date;
  region: string;
  is_premium: boolean;
  created_at: Date;
  updated_at: Date;
}

// Playlist types
export interface Playlist {
  _id: ObjectId;
  id: number;
  user_id: number;
  name: string;
  description: string;
  cover_image: string;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface PlaylistItem {
  _id: ObjectId;
  id: number;
  playlist_id: number;
  content_id: number;
  content_type: 'song' | 'movie';
  added_at: Date;
}

// Social types
export interface Friend {
  _id: ObjectId;
  id: number;
  user_id: number;
  friend_id: number;
  created_at: Date;
}

export interface FriendRequest {
  _id: ObjectId;
  id: number;
  sender_id: number;
  receiver_id: number;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: Date;
  updated_at: Date;
}

// Rating & Comments
export interface Rating {
  _id: ObjectId;
  id: number;
  user_id: number;
  content_id: number;
  content_type: 'song' | 'movie';
  rating: number;
  created_at: Date;
}

export interface Comment {
  _id: ObjectId;
  id: number;
  user_id: number;
  content_id: number;
  content_type: 'song' | 'movie';
  text: string;
  created_at: Date;
}

// Subscription
export interface Subscription {
  _id: ObjectId;
  id: number;
  user_id: number;
  plan_type: string;
  price: number;
  start_date: Date;
  end_date: Date;
  status: string;
  created_at: Date;
}

// Messages & Chat
export interface Message {
  _id: ObjectId;
  id: number;
  sender_id: number;
  room_id: number;
  text: string;
  created_at: Date;
}

export interface ChatRoom {
  _id: ObjectId;
  id: number;
  participants: number[];
  created_at: Date;
}

// Notifications
export interface Notification {
  _id: ObjectId;
  id: number;
  user_id: number;
  type: string;
  message: string;
  is_read: boolean;
  created_at: Date;
}

// Watch Together & Live Movies
export interface MovieRoom {
  _id: ObjectId;
  id: number;
  movie_id: number;
  creator_id: number;
  room_code: string;
  current_time: number;
  is_playing: boolean;
  created_at: Date;
}

export interface MovieSession {
  _id: ObjectId;
  id: number;
  room_id: number;
  status: string;
  created_at: Date;
}

export interface MovieParticipant {
  _id: ObjectId;
  id: number;
  session_id: number;
  user_id: number;
  joined_at: Date;
}

// Activity tracking
export interface UserActivity {
  _id: ObjectId;
  id: number;
  user_id: number;
  action: string;
  content_id: number;
  content_type: 'song' | 'movie';
  created_at: Date;
}

// Other collections
export interface Category {
  _id: ObjectId;
  id: number;
  name: string;
  description: string;
}

export interface Region {
  _id: ObjectId;
  id: number;
  name: string;
  code: string;
}

export interface CarouselImage {
  _id: ObjectId;
  id: number;
  image_url: string;
  link: string;
  position: number;
}

export interface Counter {
  _id: string;
  seq: number;
}

// Session
export interface SessionData {
  user_id: number;
  email: string;
  username: string;
}
