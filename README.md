<div align="center">
  <img src="https://raw.githubusercontent.com/ashhadahmd/Sirius/main/assets/icon.png" width="128" />
  <h1>Sirius</h1>
  <p><strong>The premium, high-performance attendance & academic tracker for SSUET.</strong></p>
  
  [![Version](https://img.shields.io/github/v/release/ashhadahmd/Sirius?label=Latest%20Release&color=147A5C)](https://github.com/ashhadahmd/Sirius/releases)
  [![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20iOS-blue.svg)](https://github.com/ashhadahmd/Sirius)
</div>

---

## ⚡ Overview

**Sirius** (formerly MarkD.) is a third-party student companion app engineered to solve the usability and performance issues of the official SSUET Student Portal. Built entirely from the ground up by a fellow student, it provides a lightning-fast, caching-enabled, and visually stunning interface for tracking attendance, lecture logs, and profile statistics without the friction of the web portal.

> **Note:** This app is neither affiliated with nor officially endorsed by Sir Syed University of Engineering and Technology (SSUET). It serves purely as a quality-of-life upgrade for the SSUET student community.

## ✨ Features

- 📊 **Home at a Glance**: Overall attendance, your next class, outstanding fees and any course falling below 75%, the moment you open the app.
- 🧾 **Course Attendance & Lecture Logs**: Every course with its percentage, how many classes you need to recover, and a class-by-class log of every lecture.
- 🗓️ **Timetable**: Your week at a glance, with the class in progress and the next one highlighted.
- 💳 **Fees & Bill Download**: Outstanding balance, due date and bill status, plus the official fee bill PDF for your bank (MCB or Meezan), downloaded right in the app.
- 🔐 **Microsoft Sign-In**: Sign in with your SSUET Microsoft account. Sirius never sees or stores your password; if your portal session expires, it renews it silently.
- 🫆 **App Lock**: Optionally unlock Sirius with your fingerprint or Face ID.
- 📴 **Works Offline**: Your last synced data is always available, even without a connection.
- 🔄 **Update Notifications**: Sirius tells you when a new release is out on GitHub.

> **Privacy:** Your password and portal data never leave your phone; everything is read from the portal on-device. Sirius shows a banner ad from Google AdMob on Home, which is served by Google.

## 🛠️ Technology Stack

Sirius relies on modern, cross-platform technologies to deliver a near-native experience:

- **Framework**: React Native with Expo & Expo Router
- **State Management**: Zustand (Persisted locally)
- **Styling Engine**: NativeWind (Tailwind CSS for React Native)
- **Portal Layer**: React Native WebView (Microsoft sign-in and portal requests), node-html-parser, React Native Cookie Manager, Expo SecureStore
- **Ads**: Google Mobile Ads (AdMob)
- **Animations**: React Native Reanimated

## 🚀 Getting Started

If you want to contribute, audit the code, or build it yourself:

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- An Android/iOS device or emulator with a Sirius development build (Expo Go is not supported: the app uses native modules)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/ashhadahmd/Sirius.git
   cd Sirius
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

   Optionally copy `.env.example` to `.env.local` to use your own AdMob IDs; without it, Google's test ads are shown.

3. **Build and install a development client** (once, or whenever native dependencies change)
   ```bash
   eas build --profile development --platform android
   ```
   Or build locally with Docker: `PROFILE=development docker compose up`.

4. **Start the bundler and launch**
   ```bash
   npx expo start --dev-client
   ```

## 📥 Download

The latest `.apk` for Android can always be found on the [Releases](https://github.com/ashhadahmd/Sirius/releases) page. The app will automatically notify you when a new release is published.

## 🤝 Support & Engineering

Found a bug or want to request a feature?
- **Bug Tracker**: Open an issue on this [GitHub Repository](https://github.com/ashhadahmd/Sirius/issues).
- **Direct Mail**: Reach out to `2023f-bcs-023@ssuet.edu.pk` with the subject "Sirius Support Request".

---
<div align="center">
  <p><em>Engineered for the students, by a student.</em></p>
</div>
