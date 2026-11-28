# FieldBrief

A Chrome web app that turns a field visit note into an editable summary and checklist. The included examples are fictional.

## Configure Firebase

1. Register a Web app in Firebase and enable Firebase AI Logic with the Gemini Developer API provider.
2. Register the web app with Firebase App Check using reCAPTCHA Enterprise. Authorize your HTTPS deployment domain in the reCAPTCHA configuration and enable enforcement for Firebase AI Logic after the deployment has been verified.
3. Copy .env.example to .env.local and fill in the Firebase Web app configuration and reCAPTCHA Enterprise site key. Set the same variables in the hosting environment before building. Never include a service-account private key, Gemini API secret, or App Check debug token in this repo.
4. Run npm ci and npm run dev. For deployment, run npm run build and serve dist over HTTPS. For local cloud-path testing use the official App Check debug provider instructions in a private local setup, or test against the authorized HTTPS deployment.

- [Firebase AI Logic for hybrid web apps](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)
- [App Check with reCAPTCHA Enterprise](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)
- [App Check local debug setup](https://firebase.google.com/docs/app-check/web/debug-provider)

The app requires configuration for both inference modes. It does not send notes to an application server or persist them in browser storage. General mode can transmit the note to Google's cloud model. Sensitive mode is the default and uses Firebase ONLY_ON_DEVICE.

## Judge walkthrough

1. On desktop Chrome with Prompt API support, open the authorized deployment and click **Prepare local model**. Follow the Firebase setup guide if Chrome reports that the model is unavailable. Wait until it is ready. Keep the loaded tab open for the offline test.
2. Load **Sensitive example**, disconnect the device from the internet, then generate. Expect an **On-device** result. On a browser without the local model, the same mode should fail without generating a cloud result.
3. On a browser without the local model available, stay online, load **General example**, and generate. Expect a **Cloud** result. The badge reports the inference source returned by the Firebase SDK.
4. Edit the summary or follow-up actions, mark an action complete, and download the brief as Markdown.

Review generated actions against the input note before using them. This prototype uses English fictional examples. Local language and hardware availability depend on the browser model.

## Deploy to the FieldBrief Firebase project

The included firebase.json serves the Vite build from dist and targets the
fieldbrief-841fa Hosting site. Confirm the site ID in Firebase Hosting before
deploying. If it differs, update the site value and authorize the actual
Hosting domain in Fraud Defense. Configure App Check and populate .env.local
before building the public demo.

```sh
npm ci
npm run build
npx firebase-tools login
npx firebase-tools deploy --only hosting --project fieldbrief-841fa
```
