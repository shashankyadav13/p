# If You Could See What I See — film edition

The complete supplied letter appears before and after a continuous portrait sequence. Each whole sentence stays together on screen, wrapping across lines as needed. The film lasts approximately 4 minutes 45 seconds, followed automatically by the supplied 57.6-second video and two optional forms. Actual running time varies with device loading and rendering. The supplied piano audio loops during the film and the final forms; it fades and pauses for the video, then resumes if allowed by the browser. The opening explicitly says that Begin starts music. A subtle progress bar has three unlabeled, noninteractive dots marking portrait, bouquet and video; there is no pause button. The background music has a mute control, and the video has a sound control.

## Privacy before sharing

This project is **not encrypted or password-protected**. A public deployment or public repository exposes the photograph, personal text, audio and video. Obtain appropriate consent and choose a privacy solution before publishing. The original photograph is processed locally in the visitor's browser but is still a downloadable asset. The service worker caches the photo and film assets, including the piano track, on the visitor's device. Clear the site's browser storage to remove the cache. Video and wish submissions require the network unless the browser has otherwise cached the video; the service worker intentionally does not intercept MP4 or range requests.

## Open locally on Windows

Extract the ZIP, open PowerShell inside the extracted `if-you-could-see-color` folder, and run:

```
py -m http.server 8005 --bind 127.0.0.1 --directory public
```

Visit http://localhost:8005 and keep PowerShell open; press Ctrl+C to stop. A new port avoids a previously installed service worker showing the old version. Do not open as a `file://` URL: canvas image loading can be restricted. The local static server cannot send wishes or messages.

## Video autoplay and sound

The video automatically fills the page's viewport after the final line. This is an in-page full-screen presentation, not a promise to enter the browser/OS full-screen API: iPhone Safari and other browsers restrict programmatic full screen and sound autoplay. If audible autoplay is blocked, the site tries muted playback and displays **Tap for sound**. If playback itself is blocked, it displays **Tap to play video**. A retry/continue fallback appears only if the video cannot load or play. The video’s sound can be muted independently. If the browser blocks automatic resumption of the piano track, the music control offers a tap-to-play fallback. Audio playback and mixing policies vary by browser and device.

## Personalisation and components

Edit `public/js/config.js` to change the name, signature, complete before-portrait and after-portrait letter, final line, portrait path, eye position, density, brightness, contrast and zoom. It contains no credentials. The source photo is `public/assets/images/portrait.png`; do not replace the renderer. The portrait is built from repeated `I LOVE YOU` letters, with each letter’s color and opacity sampled from the image; the original image is not overlaid. Words start scattered across the screen and converge toward the portrait before the slow eye-focused push. The music control is hidden during the portrait so no controls surround it. Fidelity depends on the input, display and selected settings. The supplied bouquet is isolated in a sandboxed iframe; a still is used for reduced-motion preferences.

The project uses the supplied React Bits Lightfall and SplitFlapText JS+CSS components. Component source and React Bits MIT + Commons Clause license are in `components/`. Prebuilt JS/CSS are included, so no build is needed to view the site. To rebuild after editing components, install Node.js, then run `npm install` and `npm run build:components`. React licenses are also included. Lightfall requires WebGL2; the film retains a dark fallback when unavailable.

The song is `public/assets/audio/dooron-dooron.mp3`; the video is `public/assets/video/lag-jaa-gale.mp4`. Both are the supplied media, renamed to match their real formats. Obtain necessary permission before distributing or publishing media. No external audio service is used.

## Configure background email delivery

Neither form will send in a static local preview or on GitHub Pages alone. Deploy the site and included function to Netlify, or adapt the function for another backend. Keep the repository private, but note that a public Netlify site still exposes frontend assets.

1. Verify a domain in Resend and create a sending address and API key.
2. Create an Upstash Redis database and obtain its REST URL/token for persistent rate limiting.
3. In Netlify's private environment variables set `RESEND_API_KEY`, `WISH_TO_EMAIL` (the confirmed creator Gmail), `WISH_FROM_EMAIL` (the verified sender), `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and a long random `RATE_LIMIT_SECRET`. See `.env.example`. Never put secrets in frontend files or Git.
4. Redeploy and send real tests from both forms; check the Gmail inbox, spam folder and provider logs. A success response means the provider accepted the message, not guaranteed delivery.

Both forms stay on the page, ask for no account, and keep text after failure. The email body identifies whether it is a wish or a message. Same-origin checks, input limits, a honeypot and a five-submissions-per-IP-per-hour Redis limit provide basic protection; shared connections share a limit. Redis stores an expiring HMAC of the platform-derived IP. Avoid logging submitted messages. Resend, Upstash and Netlify process data under their own policies.

## Testing checklist

- Test the entire film and the full viewport video on a real iPhone 17 Pro/Safari and desktop; verify actual autoplay, audio mixing and fallback prompts on that device.
- Confirm that the four-corner words build the portrait and the eye focus looks right on the target screen. Confirm the supplied bouquet completes.
- Check that the piano fades for the video and resumes/loops at the final forms; try both mute buttons.
- On a configured deployment submit both a wish and a message, verify inbox delivery and test retry with preserved text.
- Test reduced motion, background/foreground behavior, keyboard access, WebGL failure and a missing media file.
- Confirm no credentials are in frontend assets and decide on privacy before deployment.
