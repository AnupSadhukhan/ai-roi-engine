# Deploy Your Demo for FREE — 5 Minutes, Zero Cost

## Option 1: GitHub Pages (Recommended — Free Forever)

### Step-by-step:

```bash
# 1. Create a GitHub repo
Go to https://github.com/new
Name it: ai-roi-engine
Make it PUBLIC
Do NOT initialize with README

# 2. Push your code
cd ai-roi-engine
git init
git add .
git commit -m "AI ROI Engine - launch"
git remote add origin https://github.com/YOUR_USERNAME/ai-roi-engine.git
git branch -M main
git push -u origin main

# 3. Enable GitHub Pages
Go to: https://github.com/YOUR_USERNAME/ai-roi-engine/settings/pages
Source: Deploy from branch
Branch: main
Folder: / (root)
Click Save

# 4. Wait 2 minutes, then visit:
# https://YOUR_USERNAME.github.io/ai-roi-engine/index-landing.html
```

Your live URLs will be:
- **Landing page**: `https://YOUR_USERNAME.github.io/ai-roi-engine/index-landing.html`
- **Interactive demo**: `https://YOUR_USERNAME.github.io/ai-roi-engine/demo-dashboard.html`

### Pro tip: Use a custom domain (optional, still free)
1. Buy a domain like `airoiengine.com` (~$12/year on Namecheap)
2. In GitHub repo Settings → Pages → Custom domain → enter your domain
3. Add a CNAME record pointing to `YOUR_USERNAME.github.io`
4. Now your demo lives at `https://airoiengine.com`

---

## Option 2: Netlify (Also Free, Slightly Easier)

1. Go to https://app.netlify.com/drop
2. Drag your entire `ai-roi-engine` folder onto the page
3. Done. You get a URL like `https://random-name.netlify.app`
4. Rename to something like `ai-roi-engine.netlify.app` in site settings

---

## Option 3: Vercel (Free, Best for Later When You Add the Backend)

```bash
npm i -g vercel
cd ai-roi-engine
vercel
# Follow prompts — deploys in 30 seconds
```

---

## What Each URL Shows

| URL | What it shows | Use it for |
|-----|--------------|------------|
| `/index-landing.html` | Full landing page with value prop, metrics, investor section, embedded demo | LinkedIn shares, investor outreach, cold emails |
| `/demo-dashboard.html` | Interactive dashboard with charts, calculator, 5 pages | Live demos, deep-dive meetings, "try it yourself" |

---

## For LinkedIn Sharing

When you share the link on LinkedIn:
1. Use the landing page URL (not the demo directly)
2. LinkedIn will auto-generate a preview card
3. Add a compelling first line before the link

To make the LinkedIn preview card look great, add this Open Graph image:
- Create a screenshot of your dashboard
- Save as `og-image.png` in the root folder
- The landing page already has the meta tags set up for it

---

## Quick Checklist Before Sharing

- [ ] Deploy to GitHub Pages
- [ ] Test both URLs on mobile
- [ ] Test the demo-dashboard.html iframe loads correctly
- [ ] Update the LinkedIn posts with your real URL
- [ ] Replace placeholder URLs in DM templates
