# ============================================
# INVOCAL CRM - Automated Setup Script
# ============================================
# This script sets up everything with one command
# Usage: .\setup.ps1

param(
    [switch]$SkipDeps,
    [switch]$SkipMigrations,
    [switch]$SkipFunctions,
    [switch]$SkipSecrets,
    [switch]$Production
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  INVOCAL CRM - Automated Setup" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# Check if .env exists
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Write-Host "[1/6] Creating .env from .env.example..." -ForegroundColor Yellow
        Copy-Item ".env.example" ".env"
        Write-Host "      Please edit .env with your API keys before continuing." -ForegroundColor Red
        Write-Host "      Then run this script again." -ForegroundColor Red
        Write-Host ""
        exit 1
    } else {
        Write-Host "ERROR: .env.example not found!" -ForegroundColor Red
        exit 1
    }
}

# Load .env file
Write-Host "[1/6] Loading environment variables..." -ForegroundColor Yellow
Get-Content ".env" | ForEach-Object {
    if ($_ -match "^\s*([^#][^=]+)=(.*)$") {
        $name = $matches[1].Trim()
        $value = $matches[2].Trim()
        [Environment]::SetEnvironmentVariable($name, $value, "Process")
    }
}
Write-Host "      Done!" -ForegroundColor Green

# Check required variables
$requiredVars = @("VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY")
$missing = @()
foreach ($var in $requiredVars) {
    if (-not [Environment]::GetEnvironmentVariable($var, "Process")) {
        $missing += $var
    }
}
if ($missing.Count -gt 0) {
    Write-Host "ERROR: Missing required environment variables:" -ForegroundColor Red
    $missing | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    Write-Host "Please edit .env and add these values." -ForegroundColor Red
    exit 1
}

# Install dependencies
if (-not $SkipDeps) {
    Write-Host ""
    Write-Host "[2/6] Installing dependencies..." -ForegroundColor Yellow
    
    # Check for package manager
    if (Get-Command "bun" -ErrorAction SilentlyContinue) {
        bun install
    } elseif (Get-Command "pnpm" -ErrorAction SilentlyContinue) {
        pnpm install
    } elseif (Get-Command "npm" -ErrorAction SilentlyContinue) {
        npm install
    } else {
        Write-Host "ERROR: No package manager found (npm, pnpm, or bun)" -ForegroundColor Red
        exit 1
    }
    Write-Host "      Done!" -ForegroundColor Green
} else {
    Write-Host "[2/6] Skipping dependencies (--SkipDeps)" -ForegroundColor Gray
}

# Check for Supabase CLI
Write-Host ""
Write-Host "[3/6] Checking Supabase CLI..." -ForegroundColor Yellow
if (-not (Get-Command "supabase" -ErrorAction SilentlyContinue)) {
    Write-Host "      Installing Supabase CLI..." -ForegroundColor Yellow
    if (Get-Command "scoop" -ErrorAction SilentlyContinue) {
        scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
        scoop install supabase
    } elseif (Get-Command "winget" -ErrorAction SilentlyContinue) {
        winget install Supabase.CLI
    } else {
        Write-Host "ERROR: Please install Supabase CLI manually:" -ForegroundColor Red
        Write-Host "  https://supabase.com/docs/guides/cli/getting-started" -ForegroundColor Red
        exit 1
    }
}
Write-Host "      Supabase CLI ready!" -ForegroundColor Green

# Link to Supabase project
Write-Host ""
Write-Host "[4/6] Linking to Supabase project..." -ForegroundColor Yellow
$supabaseUrl = [Environment]::GetEnvironmentVariable("VITE_SUPABASE_URL", "Process")
$projectRef = ($supabaseUrl -replace "https://", "" -replace ".supabase.co", "")

# Check if already linked
$configPath = "supabase/.temp/project-ref"
if (Test-Path $configPath) {
    $currentRef = Get-Content $configPath -Raw
    if ($currentRef.Trim() -eq $projectRef) {
        Write-Host "      Already linked to $projectRef" -ForegroundColor Green
    } else {
        supabase link --project-ref $projectRef
    }
} else {
    Write-Host "      Linking to project: $projectRef" -ForegroundColor Yellow
    Write-Host "      You may need to login: supabase login" -ForegroundColor Yellow
    try {
        supabase link --project-ref $projectRef
    } catch {
        Write-Host "      Please run 'supabase login' first, then run this script again." -ForegroundColor Red
        exit 1
    }
}
Write-Host "      Done!" -ForegroundColor Green

# Run migrations
if (-not $SkipMigrations) {
    Write-Host ""
    Write-Host "[5/6] Running database migrations..." -ForegroundColor Yellow
    supabase db push
    Write-Host "      Done!" -ForegroundColor Green
} else {
    Write-Host "[5/6] Skipping migrations (--SkipMigrations)" -ForegroundColor Gray
}

# Set Supabase secrets
if (-not $SkipSecrets) {
    Write-Host ""
    Write-Host "[6/6] Setting Supabase Edge Function secrets..." -ForegroundColor Yellow
    
    $secrets = @(
        "RETELL_API_KEY",
        "RETELL_AGENT_ID",
        "TWILIO_ACCOUNT_SID",
        "TWILIO_AUTH_TOKEN",
        "TWILIO_PHONE_NUMBER",
        "RESEND_API_KEY",
        "RESEND_FROM_EMAIL",
        "LOVABLE_API_KEY",
        "GOOGLE_CLIENT_ID",
        "GOOGLE_CLIENT_SECRET",
        "ALLOWED_ORIGINS"
    )
    
    $secretsToSet = @()
    foreach ($secret in $secrets) {
        $value = [Environment]::GetEnvironmentVariable($secret, "Process")
        if ($value -and $value -notmatch "^your_") {
            $secretsToSet += "$secret=$value"
        }
    }
    
    if ($secretsToSet.Count -gt 0) {
        $secretsString = $secretsToSet -join " "
        Invoke-Expression "supabase secrets set $secretsString"
        Write-Host "      Set $($secretsToSet.Count) secrets" -ForegroundColor Green
    } else {
        Write-Host "      No secrets to set (all values are placeholders)" -ForegroundColor Yellow
    }
} else {
    Write-Host "[6/6] Skipping secrets (--SkipSecrets)" -ForegroundColor Gray
}

# Deploy Edge Functions (optional)
if (-not $SkipFunctions) {
    Write-Host ""
    Write-Host "[BONUS] Deploying Edge Functions..." -ForegroundColor Yellow
    supabase functions deploy --no-verify-jwt
    Write-Host "      Done!" -ForegroundColor Green
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Setup Complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "  1. Start dev server:  npm run dev" -ForegroundColor White
Write-Host "  2. Open browser:      http://localhost:8080" -ForegroundColor White
Write-Host "  3. Create account and start using INVOCAL!" -ForegroundColor White
Write-Host ""

if ($Production) {
    Write-Host "Production deployment:" -ForegroundColor Cyan
    Write-Host "  1. Build:    npm run build" -ForegroundColor White
    Write-Host "  2. Deploy:   Upload 'dist' folder to your hosting" -ForegroundColor White
    Write-Host "  3. Set ALLOWED_ORIGINS in Supabase to your domain" -ForegroundColor White
    Write-Host ""
}
