# CampusConnect Features Overview

CampusConnect is a comprehensive platform designed to connect students across campus through clubs, events, and collaborative projects. This document outlines all the features implemented.

## 1. Authentication & Onboarding
- **Supabase Authentication**: Secure email and password authentication.
- **Profile Creation**: Users fill out their major, year, interests, skills, and communication style upon first login.
- **Auto-College Assignment**: Automatically assigns the user to a college based on their email domain (e.g., `@stanford.edu` -> `stanford.edu`).

## 2. Campus Feed (Clubs & Events)
- **Club Directory**: Browse all campus clubs. Filter by categories like Academic, Tech, Sports, Arts, etc.
- **Join/Leave Clubs**: Members can join or leave clubs, updating member counts automatically.
- **Event Discovery**: See upcoming events related to your campus and clubs.
- **Interactive Feed**: See a feed of recent activity, announcements, and events in the main "Campus" tab.

## 3. Project Hub
- **Discover Projects**: Browse student projects seeking collaborators. Filter by Hackathon, Startup, Research, etc.
- **AI Matchmaking (Projects)**: Utilizes Google's Gemini AI via our backend to analyze your profile (skills, interests) and recommend the best projects for you.
- **Create Project**: Post your own project, specify roles needed, required skills, and manage recruitment.
- **My Projects**: Manage projects you've created and track projects you've requested to join.
- **Project Workspaces**: Dedicated chat and workspace area for project team members to collaborate in real-time.
- **Portfolio**: Showcase your completed projects to potential employers or future teammates.

## 4. Teammate Finder
- **Skill-Based AI Matching**: Employs Gemini AI to analyze all student profiles and recommend teammates who have complementary skills and shared interests.
- **Direct Messaging**: Connect instantly with recommended teammates via email links to begin collaborating.

## 5. Gamification & Rewards
- **Points System**: Earn points for engaging with the app (joining projects, attending events).
- **Leaderboard**: Compete with other students for the top spot on the campus leaderboard.
- **Badges/Achievements**: Unlock badges as you hit milestones (e.g., "First Project", "Hackathon Winner").

## 6. Messaging & Chat
- **Real-time Chat**: Powered by Supabase Realtime, enabling live messaging in Project Workspaces.
- **Club/Event Groups**: Browse available group chats connected to the clubs and events you are part of.

## System Architecture Highlights
- **Frontend**: React Native with Expo and NativeWind (Tailwind CSS) for cross-platform, natively styled UI.
- **Backend Services**: Node.js Express server to handle AI prompt generation securely.
- **Database & Auth**: Supabase (PostgreSQL) with Row Level Security (RLS) to ensure data isolation between campuses and users.
- **Dark Mode**: Fully implemented responsive dark mode and dynamic theming using a customized Tailwind config.
