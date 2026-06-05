# 🚀 Netlify Deployment Checklist

## ✅ Files Created (All Ready to Push)

```
✓ package.json          — Dependencies & build scripts
✓ index.html            — HTML entry point
✓ vite.config.js        — Vite configuration
✓ tailwind.config.js    — Tailwind theming
✓ postcss.config.js     — PostCSS processing
✓ netlify.toml          — Netlify build config
✓ .gitignore            — Git ignore rules
✓ README.md             — Full documentation
✓ src/
  ✓ main.jsx            — React entry point
  ✓ App.jsx             — Your app (parcel-wala-light.jsx)
  ✓ index.css           — Global styles
```

---

## 📋 Pre-Deployment Checklist

### Local Setup (One-time)
- [ ] You have Node.js v18+ installed (`node --version`)
- [ ] You have a GitHub account
- [ ] Repository is created: https://github.com/varindergehri14-source/parcelwala

### API Keys
- [ ] Ola Maps API key from https://www.olamaps.io
  - Copy: `Your-API-Key-Here`
- [ ] (Optional) Razorpay Key ID from https://razorpay.com
  - Copy: `Your-Key-ID-Here`

---

## 🎯 Step-by-Step Deployment

### **Step 1: Push to GitHub**

```bash
# Go to your repo directory
cd ~/parcelwala

# Add all files
git add .

# Commit
git commit -m "Add Vite build config and deployment setup"

# Push to GitHub
git push origin main
```

✅ **Check:** Go to https://github.com/varindergehri14-source/parcelwala  
Verify these files are visible in the root:
- package.json ✓
- index.html ✓
- vite.config.js ✓
- netlify.toml ✓
- src/ folder ✓

---

### **Step 2: Connect to Netlify**

1. Go to https://app.netlify.com/login
2. Sign in or create free account
3. Click **"Add new site"**
4. Select **"Import an existing project"**
5. Choose **"GitHub"**
6. Authorize Netlify to access your GitHub
7. **Search** for `parcelwala` repository
8. Click it to select
9. Click **"Deploy"**

**Status:** Building... (⏳ 1–2 minutes)

---

### **Step 3: Add Environment Variables**

While Netlify is building:

1. Go to **Site settings** (top menu)
2. Go to **Build & deploy** → **Environment**
3. Click **"Edit variables"**
4. Add these:

| Key | Value |
|-----|-------|
| `VITE_OLA_MAPS_API_KEY` | `paste-your-ola-api-key-here` |

5. Click **"Save"**

⚠️ **IMPORTANT:** Do NOT commit `.env` or API keys to Git. Only set them in Netlify.

---

### **Step 4: Redeploy Site**

1. Go to **Deploys** tab
2. Click **"Trigger deploy"** → **"Deploy site"**
3. Watch the build logs (should take 30–60 seconds)
4. When complete, you'll see a **Live URL**:
   ```
   https://parcel-wala-xyz.netlify.app
   ```

✅ **Live!** Click the URL to see your app running.

---

## 🧪 Testing After Deploy

### Test These Features:
- [ ] **Browse Tab** — Load trip list, verify map works
- [ ] **Autocomplete** — Type city name (e.g., "Mumbai"), see suggestions
- [ ] **Carrier Plan** — Click "Activate Plan", see price options
- [ ] **KYC** — Click "Start KYC", upload mock files
- [ ] **Navigation** — All 6 tabs work (Browse, Offer, Track, Wallet, Profile)

### If Autocomplete Doesn't Work:
1. Open DevTools (F12)
2. Go to **Network** tab
3. Type a city name
4. Look for API calls to `api.olamaps.io`
5. If you see **403 Forbidden**:
   - Your API key might be invalid
   - Go back to Netlify → Site settings → Environment
   - Re-enter your Ola Maps API key
   - Redeploy the site

---

## 🌍 Custom Domain (Optional)

To use your own domain (e.g., `parcelbala.com`):

1. In Netlify dashboard, go to **Site settings**
2. Go to **Domain management**
3. Click **"Add domain"**
4. Enter your domain name
5. Follow DNS instructions to point your domain to Netlify

---

## 🔄 Making Changes

After deployment, if you make code changes:

```bash
# Make your changes to src/App.jsx or other files

# Push to GitHub
git add .
git commit -m "Your changes here"
git push origin main

# Netlify will auto-redeploy (1–2 minutes)
```

No need to run `npm run build` locally — Netlify does it automatically.

---

## ❌ Common Issues & Fixes

### **Issue:** "npm run build failed"
**Fix:**
- ✓ Check package.json is in repo root
- ✓ Check src/main.jsx imports App correctly
- ✓ Re-trigger deploy from Netlify

### **Issue:** "Autocomplete shows 'Suggestions unavailable'"
**Fix:**
- ✓ Check Netlify environment has `VITE_OLA_MAPS_API_KEY`
- ✓ Verify key is valid from https://www.olamaps.io
- ✓ Redeploy after updating key

### **Issue:** "Build succeeded but app shows blank"
**Fix:**
- ✓ Check index.html has `<div id="root"></div>`
- ✓ Check src/main.jsx imports react-dom correctly
- ✓ Open DevTools console (F12) for errors
- ✓ Clear browser cache (Ctrl+Shift+Delete)

### **Issue:** "Page shows 404 when I refresh"
**Fix:**
- This is normal for SPAs. Netlify.toml has a redirect rule.
- ✓ Verify `netlify.toml` is in repo root
- ✓ Redeploy site

---

## 📞 Need Help?

**Netlify Build Failed?**
- Check the deploy logs in Netlify UI
- Common causes: missing package.json, wrong build command
- Docs: https://docs.netlify.com/troubleshooting/troubleshooting-netlify-builds/

**Autocomplete Not Working?**
- Verify Ola Maps API key in Netlify environment variables
- Check API key permissions on https://www.olamaps.io dashboard
- Test key locally: `echo $VITE_OLA_MAPS_API_KEY`

**Still Stuck?**
- Google: "Netlify [your issue]"
- Stack Overflow: https://stackoverflow.com/questions/tagged/netlify
- Netlify Support: https://support.netlify.com

---

## ✨ You're Done!

Your app is now live on Netlify. Every push to GitHub will auto-deploy.

**Your Live URL:**
```
https://parcel-wala-yoursite.netlify.app
```

Share it with anyone in the world! 🚀

---

**Next Steps:**
- Test on mobile (responsive design)
- Share with friends/beta testers
- Set up custom domain (optional)
- Add real Razorpay integration (production)
- Build backend API (database, auth, payments)

Enjoy! 🚚💚
