<div align="center">

# Solvora Chat

### One space. Every conversation.

A real-time messaging web app for open community conversations and private one-to-one chats.

[**Open Solvora Chat**](https://solvorachat.netlify.app/) · [**Source code**](https://github.com/kawsar-inct/Solvora-Chat)

</div>

---

## About

Solvora Chat is a browser-based messaging application designed to make conversations feel simple, fast, and connected. It brings a shared global chat and private direct messages together in one responsive interface, with useful features such as message replies, emoji reactions, image sharing, typing indicators, and online presence.

The application uses vanilla JavaScript ES modules and Firebase Authentication and Cloud Firestore. It runs without a frontend build step and can be installed as a Progressive Web App (PWA).

## Features

- **Google sign-in** – authenticate with a Google account and create a user profile.
- **Global chat** – take part in a shared community conversation.
- **Private messages** – have one-to-one conversations with other users.
- **Message interactions** – reply to, edit, delete, and copy messages.
- **Emoji reactions** – react to messages.
- **Image sharing** – attach, paste, or drag and drop images into a conversation.
- **Live activity** – typing indicators and online presence.
- **Message status** – unread markers and seen indicators in direct messages.
- **Search** – find people and search within conversation history.
- **Formatting** – use lightweight Markdown-style formatting for bold, italic, code, and links.
- **Personalisation** – light, dark, and system themes, plus accent colour options.
- **Notifications** – sound and desktop notifications.
- **Responsive layout** – works across desktop and mobile screen sizes.
- **PWA support** – install the app on supported devices.
- **Offline support** – offline status messaging and Firestore offline caching.

## Tech stack

- HTML5
- CSS3
- Vanilla JavaScript (ES modules)
- Firebase Authentication
- Cloud Firestore
- Progressive Web App technologies (Web App Manifest and Service Worker)

## Getting started

### Requirements

- A modern browser with JavaScript enabled.
- A Firebase project.
- Google sign-in enabled in Firebase Authentication.
- Cloud Firestore configured for the project.

### Run locally

This project uses JavaScript ES modules, so serve it over HTTP rather than opening `index.html` directly with `file://`.

```bash
git clone https://github.com/kawsar-inct/Solvora-Chat.git
cd Solvora-Chat

# Option 1: Python
python3 -m http.server 8080

# Option 2: Node.js
npx serve .
```

Then open:

```text
http://localhost:8080
```

Add `localhost` to the authorised domains in **Firebase Console → Authentication → Settings → Authorized domains**.

### Firebase configuration

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Register a Web app in the Firebase project.
3. Enable **Google** as a sign-in provider under **Authentication → Sign-in method**.
4. Create a **Cloud Firestore** database.
5. Configure the app with your Firebase web-app settings in the project's Firebase configuration module.
6. Review and deploy the Firestore security rules included in `firestore.rules`.
7. Add your local and production domains to Firebase Authentication's authorised domains.

> **Security note:** Firebase web configuration is designed to be present in client-side applications. It is not a substitute for access control. Your Firestore Security Rules must enforce authentication and validate which data each user can read or change. Review and test the rules before making your deployment public.

## Deployment

You can deploy the static frontend to a host such as Netlify or Firebase Hosting.

For Firebase Hosting, install the Firebase CLI and sign in:

```bash
npm install -g firebase-tools
firebase login
```

Configure Firebase Hosting for the project if it has not already been configured, then deploy the hosting files and Firestore rules:

```bash
firebase deploy --only firestore:rules,hosting
```

Make sure your production domain is listed in Firebase Authentication's authorised domains and that the Google sign-in provider is enabled.

For Netlify, connect the repository and publish the project from its root directory. This is a static frontend, so no frontend build command is required.

## Project structure

```text
Solvora-Chat/
├── assets/
│   └── icons/
├── css/
│   ├── base.css
│   ├── layout.css
│   └── messages.css
├── js/
│   ├── main application modules
│   ├── Firebase and authentication modules
│   ├── chat, messages, rooms, and users
│   └── UI, settings, and notifications
├── tests/
├── index.html
├── manifest.json
├── sw.js
├── firebase.json
├── firestore.indexes.json
├── firestore.rules
└── README.md
```

## Testing

The repository includes UI smoke tests that use Playwright and a mock Firebase environment.

Install the test dependency and browser:

```bash
pip install playwright
playwright install chromium
```

Run the tests:

```bash
python tests/run_ui_tests.py
```

For security-rule validation, use the Firebase Emulator Suite before deploying rules to a production project.

## Notes

- Images are compressed in the browser and stored in message documents, with an approximate size limit of 700 KB per image. For larger-scale image sharing, consider moving image storage to Firebase Storage.
- Online presence is based on a periodic Firestore heartbeat. Presence accuracy and Firestore usage should be evaluated for larger communities.
- Offline behaviour depends on browser connectivity and Firestore's offline capabilities.
- Review Firebase usage limits and security rules before inviting a large number of users.

## Contributing

Contributions, bug reports, and ideas are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes and test them.
4. Open a pull request with a clear explanation of the changes.

## License

No license is currently specified in this repository. Unless a license is added, the project should be treated as having all rights reserved by its copyright holder.
