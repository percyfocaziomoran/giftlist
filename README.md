# 🎁 Gift Book

A private site for keeping gift ideas for everyone in your life, plus an archive of gifts you've already given.

- **Ideas:** one page per person, with gift ideas (link, price, occasion, notes). Mark an idea as *Bought it* when you buy it, then *Given ✓* when you hand it over.
- **Archive:** given gifts are grouped by year with totals spent. Each person's page also shows what you've given them before, so you don't repeat a gift.
- **People:** each person can have a relationship, birthday (with countdowns) and notes such as sizes, likes and dislikes.
- **Password-protected and synced:** your data lives in Netlify Blobs, so it's the same on your phone and laptop. You get a backup automatically each day, and you can download your own backup from Settings (⋯).

## Deploy to Netlify

The site uses a small Netlify Function for saving, so it has to be deployed through **Git** or the **Netlify CLI**. A drag-and-drop deploy (Netlify Drop) won't include the function. If you use drag-and-drop, the site falls back to preview mode and only saves in one browser.

### Option A: from GitHub (easiest to keep updated)

1. Create a new **private** GitHub repository and upload everything in this folder to it.
2. In Netlify, go to **Add new project → Import an existing project**, then choose the repository. The settings in `netlify.toml` fill themselves in, so just click **Deploy**.
3. Go to **Project configuration → Environment variables → Add a variable**:
   - Key: `GIFTS_PASSWORD`
   - Value: a password of your choice
4. Go to **Deploys → Trigger deploy → Deploy project** so the password takes effect.
5. Open your site and enter the password. Each device remembers it until you log out.

### Option B: Netlify CLI

```bash
cd gift-book
npm install
npx netlify-cli login
npx netlify-cli init                                 # create or link a project
npx netlify-cli env:set GIFTS_PASSWORD "your-password"
npx netlify-cli deploy --build --prod
```

## Preview locally

Open `public/index.html` in a browser. It runs in preview mode and saves to that browser only. To run the real backend locally, use `npx netlify-cli dev` after linking the project.

## Customising

- **Currency:** change `CURRENCY` and `LOCALE` near the top of the `<script>` in `public/index.html`. They are currently set to `EUR` and `en-IE`.
- **Occasion suggestions:** edit the `<datalist id="occasions">` list.
- **Changing the password:** update `GIFTS_PASSWORD` in Netlify and redeploy. Every device will ask for the new password.

## Privacy notes

- The site sends `noindex` headers and has a `robots.txt` that blocks search engines.
- Anyone who has the password can see and edit everything, so don't share it with the people you're buying for 😉
# giftlist
