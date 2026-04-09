# 🚀 INVOCAL CRM - Deployment Guide

## Quick Start (One Command Setup)

### Windows (PowerShell)
```powershell
# 1. Copy environment file
cp .env.example .env

# 2. Edit .env with your API keys (use notepad, VS Code, etc.)
notepad .env

# 3. Run setup
.\setup.ps1
```

### Mac/Linux (Bash)
```bash
# 1. Copy environment file
cp .env.example .env

# 2. Edit .env with your API keys
nano .env  # or vim, code, etc.

# 3. Make setup executable and run
chmod +x setup.sh
./setup.sh
```

### Using npm (Cross-platform)
```bash
# 1. Copy environment file
cp .env.example .env

# 2. Edit .env with your API keys

# 3. Run setup
npm run setup
```

---

## What the Setup Script Does

1. ✅ Loads environment variables from `.env`
2. ✅ Installs npm dependencies
3. ✅ Checks/installs Supabase CLI
4. ✅ Links to your Supabase project
5. ✅ Runs all database migrations (creates tables, RLS policies)
6. ✅ Sets Supabase Edge Function secrets
7. ✅ Deploys all Edge Functions

---

## Required API Keys

### Minimum Required
| Service | Key | Get From |
|---------|-----|----------|
| Supabase | `VITE_SUPABASE_URL` | [Supabase Dashboard](https://supabase.com/dashboard) → Settings → API |
| Supabase | `VITE_SUPABASE_PUBLISHABLE_KEY` | Same as above (anon/public key) |

### For Full Functionality
| Service | Key | Purpose | Get From |
|---------|-----|---------|----------|
| Retell AI | `RETELL_API_KEY` | AI Voice Calling | [Retell Dashboard](https://app.retellai.com) |
| Retell AI | `RETELL_AGENT_ID` | Default Agent | Same as above |
| Twilio | `TWILIO_ACCOUNT_SID` | SMS | [Twilio Console](https://console.twilio.com) |
| Twilio | `TWILIO_AUTH_TOKEN` | SMS | Same as above |
| Twilio | `TWILIO_PHONE_NUMBER` | SMS From Number | Same as above |
| Resend | `RESEND_API_KEY` | Email | [Resend Dashboard](https://resend.com) |
| Lovable | `LOVABLE_API_KEY` | AI Features | [Lovable](https://lovable.dev) |

---

## Multi-Tenant Architecture

This CRM supports multiple organizations (tenants) with isolated data.

### How It Works
1. **Each user belongs to an organization**
2. **All data is scoped by `org_id`**
3. **Organizations can have their own API keys** (or use platform defaults)
4. **Row Level Security (RLS)** ensures data isolation

### Organization Features
- Custom branding (logo, colors)
- Per-org API keys (Retell, Twilio, Resend)
- Usage limits and tracking
- Team member management
- Subscription tiers

---

## Deployment Options

### Option 1: Vercel (Recommended for Frontend)
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variables in Vercel dashboard
```

### Option 2: Netlify
```bash
# Install Netlify CLI
npm i -g netlify-cli

# Build
npm run build

# Deploy
netlify deploy --prod --dir=dist
```

### Option 3: Self-Hosted (Docker)
```dockerfile
# Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
RUN npm i -g serve
EXPOSE 3000
CMD ["serve", "-s", "dist", "-l", "3000"]
```

```bash
docker build -t invocal-crm .
docker run -p 3000:3000 invocal-crm
```

---

## Production Checklist

### Security
- [ ] Set `ALLOWED_ORIGINS` to your domain (not `*`)
- [ ] Enable SSL in Supabase Dashboard
- [ ] Enable Network Restrictions in Supabase
- [ ] Enable MFA for admin accounts
- [ ] Set up custom SMTP for auth emails

### Performance
- [ ] Enable connection pooling in Supabase
- [ ] Set up CDN for static assets
- [ ] Configure caching headers

### Monitoring
- [ ] Set up error tracking (Sentry recommended)
- [ ] Set up uptime monitoring
- [ ] Configure alerts for critical errors

---

## Client Onboarding (For White-Label)

### For Each New Client:

1. **Create Supabase Project** (or use shared multi-tenant)
   ```bash
   # If separate project per client:
   supabase projects create "client-name"
   ```

2. **Run Migrations**
   ```bash
   supabase db push
   ```

3. **Set Client's API Keys**
   - Client provides their own Retell, Twilio, Resend keys
   - They enter them in Organization Settings UI
   - Or you set them via Supabase secrets

4. **Configure Branding**
   - Client uploads logo
   - Sets primary/secondary colors
   - Customizes email templates

5. **Invite Team Members**
   - Client admin invites their team
   - Roles: Owner, Admin, Manager, Member

---

## Pricing Tiers (Configured in Database)

| Tier | Users | Leads | Calls/mo | SMS/mo | Price |
|------|-------|-------|----------|--------|-------|
| Trial | 3 | 1,000 | 500 | 1,000 | Free (14 days) |
| Starter | 3 | 1,000 | 500 | 1,000 | $99/mo |
| Growth | 10 | 10,000 | 2,000 | 5,000 | $249/mo |
| Business | 25 | 50,000 | 10,000 | 20,000 | $499/mo |
| Enterprise | Unlimited | Unlimited | Unlimited | Unlimited | Custom |

To change limits, update the `organizations` table:
```sql
UPDATE organizations 
SET max_users = 10, max_leads = 10000, max_calls_per_month = 2000
WHERE id = 'org-uuid';
```

---

## Troubleshooting

### "Supabase CLI not found"
```bash
# Install via npm
npm install -g supabase

# Or via Homebrew (Mac)
brew install supabase/tap/supabase
```

### "Please run supabase login first"
```bash
supabase login
# Opens browser for authentication
```

### "Migration failed"
```bash
# Check migration status
supabase db status

# Reset and re-run (WARNING: deletes data)
supabase db reset
```

### "Edge Function deployment failed"
```bash
# Check function logs
supabase functions logs send-sms

# Deploy single function
supabase functions deploy send-sms --no-verify-jwt
```

### "CORS error in browser"
1. Check `ALLOWED_ORIGINS` in Supabase secrets
2. Should be your frontend domain (e.g., `https://app.invocal.com`)

---

## Support

For issues with:
- **Setup/Deployment**: Check this guide first
- **Supabase**: [Supabase Docs](https://supabase.com/docs)
- **Retell AI**: [Retell Docs](https://docs.retellai.com)
- **Twilio**: [Twilio Docs](https://www.twilio.com/docs)

---

## File Structure

```
invocal-crm/
├── .env.example          # Environment template
├── setup.ps1             # Windows setup script
├── setup.sh              # Mac/Linux setup script
├── scripts/
│   └── setup.js          # Node.js setup script
├── src/
│   ├── components/       # React components
│   ├── pages/            # Page components
│   ├── hooks/            # Custom hooks
│   └── integrations/     # Supabase client
├── supabase/
│   ├── config.toml       # Supabase config
│   ├── migrations/       # Database migrations
│   └── functions/        # Edge Functions
└── package.json          # Dependencies & scripts
```

---

*Last updated: April 2026*
