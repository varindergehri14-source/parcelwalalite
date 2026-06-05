# 🚚 Parcel Wala — Peer-to-Peer Parcel Delivery App

A modern React app for connecting senders and carriers for affordable, trustworthy parcel deliveries across India.

---

## ✨ Features

- **Browse Trips** — Search available trips with Ola Maps autocomplete
- **Offer Trips** — List your trips and accept parcels with GPS pinning
- **Carrier Plans** — ₹100 (10), ₹199 (25), ₹299 (unlimited) with Razorpay checkout
- **KYC Verification** — Upload Aadhaar + selfie for "Verified Carrier" badge
- **Live Tracking** — Real-time parcel/trip location updates
- **Price Calculator** — Weight-based, mode-based, distance-based pricing
- **Interactive Map** — 8×6 grid pinning + quick city selection
- **Responsive Design** — Mobile-first Tailwind UI with light sky-blue theme

---

## 🛠️ Tech Stack

- **React 18** — UI framework
- **Vite 5** — Fast build tool & dev server
- **Tailwind CSS 3** — Utility-first styling
- **Ola Maps API** — Geocoding & autocomplete
- **Razorpay** — Payment gateway (simulated in demo)
- **Node.js 18+** — Runtime

---

## 📦 Project Structure

```
parcel-wala/
├── index.html              # HTML entry point
├── package.json           # Dependencies & scripts
├── vite.config.js         # Vite configuration
├── tailwind.config.js     # Tailwind configuration
├── postcss.config.js      # PostCSS for Tailwind
├── netlify.toml           # Netlify deployment config
├── .gitignore             # Git ignore rules
└── src/
    ├── main.jsx           # React entry point
    ├── App.jsx            # Main app component (parcel-wala-light.jsx)
    └── index.css          # Global styles
```

---

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/varindergehri14-source/parcelwala.git
cd parcelwala
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Get Your API Keys

#### Ola Maps API Key
1. Visit https://www.olamaps.io
2. Sign up / log in
3. Create a new API project
4. Copy your **API Key**
5. You'll use it in environment variables (see step 4)

#### Razorpay (Optional — Simulated in Demo)
The app simulates Razorpay payments in demo mode. For real payments:
1. Visit https://razorpay.com
2. Create a merchant account
3. Copy your **Key ID** and **Key Secret**
4. Store in environment variables

### 4. Create `.env.local` File
```bash
cat > .env.local << 'EOF'
VITE_OLA_MAPS_API_KEY=your_ola_maps_api_key_here
VITE_RAZORPAY_KEY_ID=your_razorpay_key_id_here
EOF
```

**Important:** Replace `your_ola_maps_api_key_here` with your actual key from step 3.

### 5. Run Dev Server
```bash
npm run dev
```

Open http://localhost:5173 in your browser.

---

## 📱 Demo Features to Try

### Browse Tab
1. **Browse Trips** — See available trips with carrier info
2. **Ola Maps Autocomplete** — Type city names (e.g., "Mumbai") to get instant suggestions
3. **Filters** — Filter by price, rating, mode, date, insurance
4. **Track Delivery** — Click "Track →" on any parcel to see live map

### Offer Trip Tab
1. **Autocomplete Search** — Find from/to cities
2. **Map Pinning** — Click "Pin on Map" to select exact coordinates
3. **Trip Details** — Set date, mode (car/bike/train), pricing
4. **Submit** — Creates a new trip

### My Parcels Tab
1. **Active Parcels** — See all your sent/booked parcels
2. **Status** — "In Transit", "Out for Delivery", "Delivered"
3. **Real-time Updates** — Live location tracking

### Carrier Dashboard (Profile Tab)
1. **Activate Plan** — Choose ₹100/₹199/₹299 plan
2. **Razorpay Checkout** — Simulated payment flow
3. **Deliveries Counter** — Track remaining deliveries
4. **Use Delivery** — Decrement counter after each delivery

### KYC Verification (Profile Tab)
1. **Start KYC** — Click "Start KYC Verification"
2. **Upload Aadhaar** — Masked (first 8 digits hidden)
3. **Take Selfie** — Live photo
4. **Review & Submit** — Pending status
5. **Admin Approval** — Click "Simulate Admin Approval" (demo only)
6. **Verified Badge** — 🛡️ appears on profile & trip cards

---

## 🌐 Deployment to Netlify

### Prerequisites
- GitHub account with the repo pushed
- Netlify account (free at https://netlify.com)

### Step 1: Push to GitHub
```bash
git add .
git commit -m "Add build config for Netlify"
git push origin main
```

**Ensure these files are in the repo root:**
- ✓ `package.json`
- ✓ `index.html`
- ✓ `vite.config.js`
- ✓ `netlify.toml`
- ✓ `src/main.jsx`
- ✓ `src/App.jsx`
- ✓ `src/index.css`

### Step 2: Connect to Netlify
1. Go to https://app.netlify.com
2. Click "Add new site"
3. Select "Import an existing project"
4. Choose GitHub
5. Authorize Netlify to access your repos
6. Select `parcelwala` repository
7. Click "Deploy"

### Step 3: Configure Environment Variables
1. In Netlify dashboard, go to **Site settings → Build & deploy → Environment**
2. Click "Edit variables"
3. Add:
   ```
   VITE_OLA_MAPS_API_KEY = your_key_here
   VITE_RAZORPAY_KEY_ID = your_key_here (optional)
   ```
4. Save

### Step 4: Trigger Redeploy
1. Go to **Deploys**
2. Click "Trigger deploy → Deploy site"
3. Wait for build to complete (usually 1–2 min)
4. Your live URL will be shown (e.g., https://parcel-wala-123.netlify.app)

---

## 🔐 Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_OLA_MAPS_API_KEY` | ✓ Yes | Ola Maps API key for autocomplete & geocoding |
| `VITE_RAZORPAY_KEY_ID` | ✗ Optional | Razorpay key (demo uses simulation) |

**Local Development:** Add to `.env.local`  
**Netlify:** Add in Site settings → Environment

---

## 📖 API Integration

### Ola Maps Places Autocomplete
The app includes a production-ready autocomplete component:

```jsx
<OlaPlacesAutocomplete
  value={city}
  onChange={setCity}
  onSelect={(place) => {
    console.log(place.description);
    console.log(place.coordinates); // { lat, lng }
  }}
  placeholder="Enter city"
  fetchCoordinates={true}
  label="From"
  icon="📍"
/>
```

**Features:**
- 300ms debounce for API efficiency
- India-biased results
- Keyboard navigation (↑↓ arrows, Enter, Escape)
- Coordinate fetching on selection
- Error handling & retry logic

### Razorpay Payment (Simulated)
The app includes a full payment flow with:
- UPI / Card / Net Banking tabs
- Form validation
- Processing state with animations
- Success confirmation with transaction ID

**In production,** replace simulation with real Razorpay:
```javascript
const options = {
  key: process.env.VITE_RAZORPAY_KEY_ID,
  amount: planPrice * 100, // in paise
  currency: "INR",
  name: "Parcel Wala",
  description: "Carrier Plan",
  handler: (response) => {
    // Verify payment on backend
    console.log('Payment successful:', response.razorpay_payment_id);
  },
};
const rzp = new Razorpay(options);
rzp.open();
```

---

## 🐛 Troubleshooting

### "Ola Maps API key not found"
- Check `.env.local` file exists in project root
- Verify key is spelled correctly: `VITE_OLA_MAPS_API_KEY`
- Restart dev server after adding `.env.local`

### "Map won't load on deploy"
- Go to Netlify dashboard → Site settings → Build & deploy → Environment
- Confirm `VITE_OLA_MAPS_API_KEY` is set
- Trigger a redeploy

### "Autocomplete shows no suggestions"
- Open browser DevTools → Network tab
- Check if API calls to `api.olamaps.io` are successful
- If blocked, verify API key is valid
- Check API key has "Places Autocomplete" permission enabled

### "npm run build fails locally"
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
npm run build
```

### "Vite dev server won't start"
```bash
# Check if port 5173 is in use
lsof -i :5173  # On macOS/Linux
netstat -ano | findstr :5173  # On Windows

# Use a different port if needed
npm run dev -- --port 3000
```

---

## 📝 Available Scripts

```bash
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Build for production (creates ./dist)
npm run preview   # Preview production build locally
npm run serve     # Serve production build
```

---

## 🎨 Customization

### Change Theme Colors
Edit `tailwind.config.js`:
```javascript
extend: {
  colors: {
    // Change sky-blue to your brand color
    primary: { ... }
  }
}
```

### Update App Title
Edit `index.html`:
```html
<title>Your Delivery App Name</title>
```

### Modify API Endpoints
Edit `src/App.jsx` — search for API URLs:
```javascript
const AUTOCOMPLETE_URL = 'https://api.olamaps.io/places/v1/autocomplete';
```

---

## 📄 License

MIT License — Free for personal and commercial use.

---

## 💬 Support

- **Issues?** Open a GitHub issue: https://github.com/varindergehri14-source/parcelwala/issues
- **Ola Maps Help:** https://docs.olamaps.io
- **Razorpay Help:** https://razorpay.com/docs
- **Netlify Help:** https://docs.netlify.com

---

## 🚀 What's Next?

- [ ] Backend API (Node.js + MongoDB)
- [ ] Real Razorpay integration
- [ ] SMS/Email notifications
- [ ] Push notifications
- [ ] Rating & review system
- [ ] Wallet & payouts
- [ ] Admin dashboard
- [ ] iOS/Android apps

---

**Built with ❤️ for India's gig economy**

🚚 Parcel Wala — Making delivery affordable, transparent, and trustworthy.
