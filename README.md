# Ramadan Data App (RDA)

A mobile-first digital services platform for purchasing airtime, data bundles, electricity tokens, TV subscriptions, and exam pins in Nigeria.

## Features

- 💳 **Virtual Account** - Fund wallet via bank transfer
- 📱 **Airtime & Data** - Purchase for MTN, Airtel, Glo, 9Mobile
- ⚡ **Electricity** - Buy prepaid/postpaid tokens
- 📺 **TV Subscriptions** - DSTV, GOtv, Startimes
- 📝 **Exam Pins** - WAEC, NECO, NABTEB, JAMB
- 👥 **Referral System** - Earn bonuses for referrals
- 🔐 **Secure** - Transaction PIN & biometric authentication
- 📲 **Push Notifications** - Real-time transaction alerts

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS
- **UI Components**: shadcn/ui
- **Backend**: Supabase (Database, Auth, Edge Functions)
- **Mobile**: Capacitor (Android/iOS)

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or bun

### Installation

```bash
# Clone the repository
git clone <YOUR_GIT_URL>

# Navigate to project directory
cd ramadan-data-app

# Install dependencies
npm install

# Start development server
npm run dev
```

### Building for Android

```bash
# Build the web app
npm run build

# Sync with Capacitor
npx cap sync

# Open in Android Studio
npx cap open android
```

### Updating icons in an existing Android project

Keep the existing `android` folder, application ID, Firebase configuration and
signing key. Do not run `cap add android` for an existing app.

The launcher source is `public/icon.png` (updated full-colour RM logo). Generate
Android launcher resources from the project root:

```bash
npm install --save-dev @capacitor/assets
npx @capacitor/assets generate --android --assetPath public --iconBackgroundColor "#000000" --iconBackgroundColorDark "#000000" --splashBackgroundColor "#000000" --splashBackgroundColorDark "#000000"
```

Notifications use a different image: `public/ic-stat-icon.png` is a 96×96 white
RM silhouette on transparency, not the coloured launcher logo. Copy it into
`android/app/src/main/res/drawable/ic_stat_icon.png` (create `drawable` if needed).
Inside the `<application>` element of
`android/app/src/main/AndroidManifest.xml`, add or update the existing entry:

```xml
<meta-data
    android:name="com.google.firebase.messaging.default_notification_icon"
    android:resource="@drawable/ic_stat_icon" />
```

Do not duplicate this entry. Local notifications already select `ic_stat_icon`
in `capacitor.config.ts`; this manifest entry selects it for Firebase push
notifications too. Then run `npm run build`, `npx cap sync android` and
`npx cap open android`. Test both notification types on a phone before releasing
a signed bundle with the existing signing key and an increased version code.
Copying an image into `public` alone does not update Android's native resources.

## Project Structure

```
src/
├── components/     # Reusable UI components
├── pages/          # Route pages
├── hooks/          # Custom React hooks
├── lib/            # Utility functions
├── integrations/   # External service integrations
└── assets/         # Images and static assets

supabase/
└── functions/      # Edge functions for API calls
```

## Environment Variables

The app requires the following environment variables:

- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` - Supabase anon key

## Support

- 📧 Email: ramadandataapp@gmail.com
- 📞 Phone: 09068502050
- 💬 WhatsApp: +2347032168097

## License

This project is proprietary software. All rights reserved.
