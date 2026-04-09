#!/bin/bash
# ============================================
# INVOCAL CRM - Automated Setup Script
# ============================================
# This script sets up everything with one command
# Usage: ./setup.sh

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo ""
echo -e "${CYAN}============================================${NC}"
echo -e "${CYAN}  INVOCAL CRM - Automated Setup${NC}"
echo -e "${CYAN}============================================${NC}"
echo ""

# Check if .env exists
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        echo -e "${YELLOW}[1/6] Creating .env from .env.example...${NC}"
        cp .env.example .env
        echo -e "${RED}      Please edit .env with your API keys before continuing.${NC}"
        echo -e "${RED}      Then run this script again.${NC}"
        echo ""
        exit 1
    else
        echo -e "${RED}ERROR: .env.example not found!${NC}"
        exit 1
    fi
fi

# Load .env file
echo -e "${YELLOW}[1/6] Loading environment variables...${NC}"
export $(grep -v '^#' .env | xargs)
echo -e "${GREEN}      Done!${NC}"

# Check required variables
if [ -z "$VITE_SUPABASE_URL" ] || [ -z "$VITE_SUPABASE_PUBLISHABLE_KEY" ]; then
    echo -e "${RED}ERROR: Missing required environment variables:${NC}"
    echo -e "${RED}  - VITE_SUPABASE_URL${NC}"
    echo -e "${RED}  - VITE_SUPABASE_PUBLISHABLE_KEY${NC}"
    echo -e "${RED}Please edit .env and add these values.${NC}"
    exit 1
fi

# Install dependencies
echo ""
echo -e "${YELLOW}[2/6] Installing dependencies...${NC}"
if command -v bun &> /dev/null; then
    bun install
elif command -v pnpm &> /dev/null; then
    pnpm install
elif command -v npm &> /dev/null; then
    npm install
else
    echo -e "${RED}ERROR: No package manager found (npm, pnpm, or bun)${NC}"
    exit 1
fi
echo -e "${GREEN}      Done!${NC}"

# Check for Supabase CLI
echo ""
echo -e "${YELLOW}[3/6] Checking Supabase CLI...${NC}"
if ! command -v supabase &> /dev/null; then
    echo -e "${YELLOW}      Installing Supabase CLI...${NC}"
    if command -v brew &> /dev/null; then
        brew install supabase/tap/supabase
    elif command -v npm &> /dev/null; then
        npm install -g supabase
    else
        echo -e "${RED}ERROR: Please install Supabase CLI manually:${NC}"
        echo -e "${RED}  https://supabase.com/docs/guides/cli/getting-started${NC}"
        exit 1
    fi
fi
echo -e "${GREEN}      Supabase CLI ready!${NC}"

# Link to Supabase project
echo ""
echo -e "${YELLOW}[4/6] Linking to Supabase project...${NC}"
PROJECT_REF=$(echo $VITE_SUPABASE_URL | sed 's/https:\/\///' | sed 's/.supabase.co//')
echo -e "${YELLOW}      Linking to project: $PROJECT_REF${NC}"
echo -e "${YELLOW}      You may need to login: supabase login${NC}"
supabase link --project-ref $PROJECT_REF || {
    echo -e "${RED}      Please run 'supabase login' first, then run this script again.${NC}"
    exit 1
}
echo -e "${GREEN}      Done!${NC}"

# Run migrations
echo ""
echo -e "${YELLOW}[5/6] Running database migrations...${NC}"
supabase db push
echo -e "${GREEN}      Done!${NC}"

# Set Supabase secrets
echo ""
echo -e "${YELLOW}[6/6] Setting Supabase Edge Function secrets...${NC}"

SECRETS=""
[ -n "$RETELL_API_KEY" ] && [[ ! "$RETELL_API_KEY" =~ ^your_ ]] && SECRETS="$SECRETS RETELL_API_KEY=$RETELL_API_KEY"
[ -n "$RETELL_AGENT_ID" ] && [[ ! "$RETELL_AGENT_ID" =~ ^your_ ]] && SECRETS="$SECRETS RETELL_AGENT_ID=$RETELL_AGENT_ID"
[ -n "$TWILIO_ACCOUNT_SID" ] && [[ ! "$TWILIO_ACCOUNT_SID" =~ ^your_ ]] && SECRETS="$SECRETS TWILIO_ACCOUNT_SID=$TWILIO_ACCOUNT_SID"
[ -n "$TWILIO_AUTH_TOKEN" ] && [[ ! "$TWILIO_AUTH_TOKEN" =~ ^your_ ]] && SECRETS="$SECRETS TWILIO_AUTH_TOKEN=$TWILIO_AUTH_TOKEN"
[ -n "$TWILIO_PHONE_NUMBER" ] && [[ ! "$TWILIO_PHONE_NUMBER" =~ ^\+1234 ]] && SECRETS="$SECRETS TWILIO_PHONE_NUMBER=$TWILIO_PHONE_NUMBER"
[ -n "$RESEND_API_KEY" ] && [[ ! "$RESEND_API_KEY" =~ ^your_ ]] && SECRETS="$SECRETS RESEND_API_KEY=$RESEND_API_KEY"
[ -n "$LOVABLE_API_KEY" ] && [[ ! "$LOVABLE_API_KEY" =~ ^your_ ]] && SECRETS="$SECRETS LOVABLE_API_KEY=$LOVABLE_API_KEY"
[ -n "$ALLOWED_ORIGINS" ] && SECRETS="$SECRETS ALLOWED_ORIGINS=$ALLOWED_ORIGINS"

if [ -n "$SECRETS" ]; then
    supabase secrets set $SECRETS
    echo -e "${GREEN}      Secrets set!${NC}"
else
    echo -e "${YELLOW}      No secrets to set (all values are placeholders)${NC}"
fi

# Deploy Edge Functions
echo ""
echo -e "${YELLOW}[BONUS] Deploying Edge Functions...${NC}"
supabase functions deploy --no-verify-jwt
echo -e "${GREEN}      Done!${NC}"

echo ""
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  Setup Complete!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo -e "${CYAN}Next steps:${NC}"
echo "  1. Start dev server:  npm run dev"
echo "  2. Open browser:      http://localhost:8080"
echo "  3. Create account and start using INVOCAL!"
echo ""
