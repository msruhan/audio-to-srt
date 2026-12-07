# Audio → SRT (Vercel / Next.js)

Web app that converts audio to timed `.srt` using **Deepgram** (server-side). API key stays in env — never in the browser.

## Local

```powershell
cd web
copy .env.example .env.local
# edit .env.local → DEEPGRAM_API_KEY=...

npm install
npm run dev
```

Open http://localhost:3000

## Deploy to Vercel

1. Import repo https://github.com/msruhan/audio-to-srt  
2. Set **Root Directory** to `web`  
3. Add env: `DEEPGRAM_API_KEY` = your key  
4. Deploy  

Or CLI:

```powershell
cd web
npx vercel
# then set env in dashboard / `vercel env add DEEPGRAM_API_KEY`
```

## Limits

- Vercel serverless body ≈ **4.5 MB** → keep uploads under ~4 MB (or compress).
- Function `maxDuration` = 60s (Pro; Hobby may be lower).
- For large files, use the Streamlit app (`../`) on a VPS/Railway instead.
