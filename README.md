<div align="center">
  <img src="https://raw.githubusercontent.com/ashhadahmd/Sirius/main/assets/icon.png" width="128" />
  <h1>Sirius</h1>
  <p><strong>The premium, high-performance attendance & academic tracker for SSUET.</strong></p>
  
  [![Version](https://img.shields.io/github/v/release/ashhadahmd/Sirius?label=Latest%20Release&color=147A5C)](https://github.com/ashhadahmd/Sirius/releases)
  [![Platform](https://img.shields.io/badge/Platform-Android-blue.svg)](https://github.com/ashhadahmd/Sirius)
</div>

---

## ⚡ Overview

**Sirius** (formerly MarkD.) is a third-party student companion app engineered to solve the usability and performance issues of the official SSUET Student Portal. Built entirely from the ground up by a fellow student, it provides a lightning-fast, caching-enabled, and visually stunning interface for tracking attendance, lecture logs, and profile statistics without the friction of the web portal.

> **Note:** This app is neither affiliated with nor officially endorsed by Sir Syed University of Engineering and Technology (SSUET). It serves purely as a quality-of-life upgrade for the SSUET student community.

## ✨ Features

- 📊 **Home at a Glance**: Overall attendance, the class happening now or next, outstanding fees and any course falling below 75%, the moment you open the app.
- 🧾 **Course Attendance & Lecture Logs**: Every course with its percentage, sorted by what needs attention first, plus a class-by-class log you can filter by absent, late or present.
- 🧮 **Can Miss & What If**: See how many classes you can still miss and stay above 75%, or try attending or missing a few to see where you'd land.
- 🗓️ **Timetable**: Your week at a glance, with room numbers, breaks, a live progress bar on the class in progress and a countdown to the next one. Tap a class to open its course.
- 💳 **Fees, Installments & Bill Download**: Outstanding balance, due dates and each installment, plus the official fee bill PDF for your bank (MCB or Meezan), downloaded right in the app. Copy a bill number with one tap.
- 🎫 **Admit Cards**: Download your exam admit cards as soon as they open.
- 💾 **Saved PDFs**: Downloaded fee bills and admit cards open instantly, even offline. They're removed when you sign out.
- 🔐 **Microsoft Sign-In**: Sign in with your SSUET Microsoft account. Sirius never sees or stores your password; if your portal session expires, it renews it silently.
- 🫆 **App Lock**: Optionally unlock Sirius with your fingerprint or face.
- 🔄 **Always Fresh**: Pull down on any screen to sync, and Sirius refreshes by itself while it's open. Your last synced data is always there, even without a connection.
- 🔔 **Update Notifications**: Sirius tells you when a new release is out on GitHub, and you can check anytime from About.

> **Privacy:** Your password and portal data never leave your phone; everything is read from the portal on-device. Sirius sends anonymous app-open counts and crash reports through Firebase, so we know how many students use it and can fix crashes quickly: no portal data, no advertising or device ID. Turn both off in Profile → Share usage & crash reports.

## 🛠️ Technology Stack

Sirius relies on modern, cross-platform technologies to deliver a near-native experience:

- **Framework**: React Native with Expo & Expo Router
- **State Management**: Zustand (Persisted locally)
- **Styling Engine**: NativeWind (Tailwind CSS for React Native)
- **Portal Layer**: React Native WebView (Microsoft sign-in and portal requests), node-html-parser, React Native Cookie Manager, Expo SecureStore
- **Animations**: React Native Reanimated

## 🚀 Getting Started

If you want to contribute, audit the code, or build it yourself:

### Prerequisites
- [Node.js](https://nodejs.org/) (v22 LTS)
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- An Android device or emulator with a Sirius development build (Expo Go is not supported: the app uses native modules)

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

3. **Build and install a development client** (once, or whenever native dependencies change)
   ```bash
   eas build --profile development --platform android
   ```
   Or build it on your own computer with Docker, which doesn't use any EAS build quota. Create an Expo access token (expo.dev → Account settings → Access tokens) and add it to your shell profile once:
   ```bash
   echo 'export EXPO_TOKEN=<your token>' >> ~/.bashrc && source ~/.bashrc
   ```
   Then build an installable APK with `docker compose up`, or a development client with `PROFILE=development docker compose up`. The first build takes a while; later ones reuse the saved Gradle and NDK downloads. The APK lands in the project folder.

4. **Start the bundler and launch**
   ```bash
   npx expo start --dev-client
   ```

## 📥 Download

Download the latest `Sirius.apk` for Android from the [Sirius website](https://ashhadahmd.com/Sirius/) (or the [Releases](https://github.com/ashhadahmd/Sirius/releases) page). The app will automatically notify you when a new release is published.

## 🤝 Report a Bug or Suggest a Feature

Sirius is built for students, so your feedback decides what comes next.
- **Report a bug**: [open a bug report](https://github.com/ashhadahmd/Sirius/issues/new?template=bug_report.yml). In the app, Profile → About & Source → *Copy diagnostic info* gives you details to paste in (nothing personal).
- **Suggest a feature**: [share your idea](https://github.com/ashhadahmd/Sirius/issues/new?template=feature_request.yml).
- **No GitHub account?** Use *Report a bug* or *Suggest a feature* in the app (Profile → About & Source), or email `2023f-bcs-023@ssuet.edu.pk`.

---
<div align="center">
  <p><em>Engineered for the students, by a student.</em></p>
</div>
