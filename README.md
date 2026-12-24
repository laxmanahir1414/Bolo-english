# Bolo — website + app, ready to host

## Deploy on Cloudflare (Workers — recommended)

The project is set up as a Cloudflare **Worker**, so Cloudflare's "Import a repository" deploys it as it is:
- `public/` holds the website and app
- `src/worker.js` runs the AI partner at `/api/chat`
- `wrangler.jsonc` has the settings

1. In Cloudflare: **Workers & Pages → Create → Import a repository →** choose `Bolo-english`.
2. Leave the build command empty. The deploy command is `npx wrangler deploy` (the default).
3. Your Worker's name must match `"name"` in `wrangler.jsonc` (currently `bolo-english`). If your Worker has a different name, change that line.
4. AI keys: open the Worker, then **Settings → Variables and Secrets**, and add `GROQ_API_KEY` + `GROQ_MODEL` (and/or the Gemini or OpenRouter pair). Choose **Secret** for keys. Without keys, the app uses its built-in offline partner.

Your site will be at `https://bolo-english.<your-subdomain>.workers.dev`.

*Using Cloudflare **Pages** instead?* Set **Build output directory** to `public` and leave the build command empty. The `functions` folder is picked up automatically.


This folder is the **complete website**:

| Address | What it is |
|---|---|
| `/` (`public/index.html`) | Home page for Indian learners, in English + Hindi: problem, method, 30-day course, features, sentence-pattern demo, install steps, FAQ |
| `/app/` (`public/app/`) | The Bolo app itself (installable on phones) |
| `/privacy.html` | Privacy page in plain words. **Add your contact email at the bottom.** |
| `/404.html` | Friendly "page not found" |
| `/api/chat` | The free AI partner (`functions/api/chat.js`) |
| `robots.txt`, `sitemap.xml` | For Google. **Replace `YOUR-DOMAIN` with your address.** |
| `assets/social.png` | Picture shown when someone shares your link on WhatsApp / Facebook |

**Live at https://bolo-english.laxmanahir.workers.dev** — the sitemap, robots file and share picture already use this address. If you add your own domain later, replace it in those three places.

**Before you launch, check these:**
1. In `sitemap.xml` and `robots.txt`, replace `YOUR-DOMAIN` with your real address (e.g. `bolo.pages.dev` or `boloenglish.in`).
2. In `privacy.html`, replace "add your contact email here" with your email.
3. In `index.html`, change `og:image` to the full address: `https://YOUR-DOMAIN/assets/social.png`. Without the full address, WhatsApp can't show the picture.

Then follow **Put it online** below. Upload this whole folder, not just the `app` folder.

**Your own .in domain (optional, about ₹500–₹900 a year):** buy one from any registrar (or from Cloudflare itself). Then in Cloudflare Pages open your project, go to **Custom domains**, then **Set up a domain**, and follow the steps. HTTPS is set up automatically. The microphone only works on https.

**After launch:** add your site to Google Search Console (https://search.google.com/search-console) and submit `https://YOUR-DOMAIN/sitemap.xml`, so people searching "spoken English app free" can find you.

---

# About the app

Bolo is for people who **understand English but get stuck when they speak**.
It doesn't teach grammar. It makes learners speak, every day:

- **Bolo Path, a 30-day speaking course for Hindi speakers.** It teaches the way children learn a language. There are 6 stages: listen & copy, then ask for what you need, my world, yesterday & tomorrow, feelings & opinions, and real life. Every lesson (about 15 minutes) follows the same steps:
  1. **Just listen**: hear a short conversation twice before you can read it (Hindi meaning on tap).
  2. **Sound focus** (some days): English sounds Hindi doesn't have, such as V/W, TH and -ed endings.
  3. **Copy the phrases**: 5 ready-made chunks with Hindi meaning. Hear one, say it, get a match score.
  4. **Swap one word**: one sentence frame and 4 words to swap in ("more milk, more ball"), so you build sentences without grammar rules.
  5. **About you**: 3 questions about your own life, answered out loud.
  6. **Real conversation**: a short role-play with the AI partner using today's phrases.
  7. **Remember**: earlier phrases come back as Hindi, and you say the English from memory (after 1, 3, 7, 14 and 30 days).
  8. **Today's mission**: one real-life task in Hindi, e.g. "say thank you in English 3 times today".
  All lessons are in `public/app/js/course-data.js`, so you can edit them or add more.

- **Sentence patterns**: 78 patterns and 390 everyday sentences, each with a Hindi meaning:
  - all 12 tenses, plus *going to*, *about to* and future plans
  - every modal, including *should have*, *could have*, *must have* and *would have*
  - phrasal modals: *have to*, *had to*, *don't have to*, *have got to*, *be able to*, *be supposed to*, *be allowed to*, *had better*, *would rather*, *need to*, *used to*
  - every common use of **get**: receive, become, reach, get married, get it done, get to, get used to, and the phrasal verbs
  - *have / make / let*, all 4 *if* sentences, *unless*, *I wish*, passive voice, questions (tag, indirect, how long…), reported speech, *too / enough*, *since / for / ago*, and more

  Each pattern explains when to use it in Hindi and shows the shape of the sentence. Learners hear each sentence, say it and get a match score, then **say all 5 from the Hindi** and can add them to their daily review. Search works in English or Hindi ("had been", "get", "काश"). Edit the content in `public/app/js/patterns-data.js`.
- **Talk**: real conversations with an AI partner in 15 situations (job interview, calling your manager, customer care, restaurant, airport and more). The partner speaks, the learner answers by voice. There are no grammar corrections, only an occasional "more natural way to say it" tip. If the learner gets stuck, they tap **I'm stuck**. Hands-free mode works like a phone call.
- **Speak 60**: talk on one topic for 30, 60 or 90 seconds without stopping. The app shows words per minute, the longest silence and filler sounds, and compares the result with your personal best.
- **Phrases**: hear a natural phrase, say it back, and get a match score. **Lifelines** are phrases for when your mind goes blank, and **My phrases** holds tips saved from conversations.
- **Daily mission, streaks, badges, 7-day chart.** There's no account and no ads. Progress stays on the phone.
- It installs like an app on Android, iPhone and desktop, and opens without internet.

Everything that costs money in other apps is free here:

| Part | What it uses | Cost |
|---|---|---|
| Hearing the learner | The browser's built-in speech recognition | Free |
| Speaking to the learner | The browser's built-in voices | Free |
| AI partner | Free tiers of Groq, Google Gemini and OpenRouter, tried one after another | Free (within their daily limits) |
| If all AI is busy | A built-in offline partner with scripted questions | Free, always works |
| Hosting | Cloudflare Pages | Free |

---

## Put it online (about 20 minutes, no coding)

### 1. Get free AI keys (do at least one, two or three is better)

- **Groq**: sign up at https://console.groq.com, go to **API Keys**, then **Create**. Open **Models** and copy the ID of a chat model that is available on the free plan.
- **Google Gemini**: go to https://aistudio.google.com, then **Get API key**. Copy the ID of a "Flash" or "Flash-Lite" model from the model list (these have the biggest free limits).
- **OpenRouter**: sign up at https://openrouter.ai, go to **Keys**. On the models page, filter by **Free** and copy a model ID ending in `:free`.

Free plans change often. If a model stops working, Bolo simply moves on to the next provider. If you set up two or three providers, learners rarely notice.

### 2. Put the code on GitHub

1. Make a free account at https://github.com.
2. Click **New repository**, name it `bolo`, then click **Create**.
3. Click **uploading an existing file** and drag in **everything inside this folder**: `index.html`, `app`, `functions`, `assets`, `_headers` and the rest. Click **Commit**. (GitHub's web upload accepts folders. If a folder doesn't upload, use GitHub Desktop.)

### 3. Host it free on Cloudflare Pages

1. Make a free account at https://dash.cloudflare.com.
2. Go to **Workers & Pages**, then **Create**, then **Pages**, then **Connect to Git**, and pick your `bolo` repository.
3. Build settings: **Framework: None**, **Build command: (leave empty)**, **Output directory: `/`**. Click **Deploy**.
4. Open the project's **Settings**, then **Variables and secrets**, and add the keys you got. Choose **Secret** for each key:

| Name | Value |
|---|---|
| `GROQ_API_KEY` | your Groq key |
| `GROQ_MODEL` | the Groq model ID you copied |
| `GEMINI_API_KEY` | your Gemini key |
| `GEMINI_MODEL` | the Gemini model ID you copied |
| `OPENROUTER_API_KEY` | your OpenRouter key |
| `OPENROUTER_MODEL` | the `:free` model ID you copied |
| `ALLOWED_ORIGIN` | your site address, e.g. `https://bolo.pages.dev` (if you add your own domain later, change this to it) (stops other websites using your keys) |

5. Go to **Deployments**, then **Retry deployment**, so the keys take effect.

Your app is live at `https://<your-project>.pages.dev`. Share that link. On a phone, people tap **Install app** (Android) or **Share → Add to Home Screen** (iPhone).

> Note: Cloudflare's drag-and-drop upload does not run the `functions` folder, so use the GitHub method above (or `npx wrangler deploy` if you use a terminal).

### 4. Protect your free quota (recommended)

In Cloudflare, go to your domain, then **Security**, then **WAF**, then **Rate limiting rules**. Add a rule for the path `/api/chat`, for example 20 requests per minute per IP. This stops one person or a bot from using up everyone's free AI.

---

## Which browsers work

| | Voice input | Voice output |
|---|---|---|
| Chrome / Edge (Android, Windows, Mac) | Yes | Yes |
| Safari (iPhone, iPad, Mac) | Yes | Yes |
| Samsung Internet | Usually | Yes |
| Firefox | No, typing only | Yes |

Speech recognition is done by the browser maker's service (Google in Chrome, Apple in Safari). It needs internet and the site must be **https** (Cloudflare does this for you).

## Growing to many users

- The free AI limits are shared by all your users. When many people practise at once, some replies come from the offline partner. To scale, add more providers, or move one provider to its paid plan (small models cost very little per conversation).
- Want it in the Play Store? Use https://www.pwabuilder.com: enter your site address and it builds an Android package from this same app, for free.

## Change the content

Everything is in `public/app/js/data.js`: situations, topics, phrases, lifelines and badges. Add a new situation by copying one block and changing the text. No other file needs to change.

## Files

```
wrangler.jsonc, src/worker.js        Cloudflare Worker settings + entry
public/index.html, privacy.html, 404.html   the website
public/assets/social.png             share picture
public/app/index.html                       app shell
public/app/css/app.css                      app design
public/app/js/app.js                        screens and logic
public/app/js/data.js                       Talk situations, Speak 60 topics, phrases
public/app/js/course-data.js                the 30-day course
public/app/js/patterns-data.js              the 78 sentence patterns
public/app/js/speech.js                     free browser speech in/out
public/app/js/ai.js                         AI partner + offline partner
public/app/sw.js, app/manifest.webmanifest, app/icons/   installable app + offline
functions/api/chat.js                free AI providers with automatic fallback (Cloudflare)
public/_headers                      allows the microphone
```
