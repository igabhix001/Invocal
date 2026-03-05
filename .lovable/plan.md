

## Plan: Replace Retell AI with ElevenLabs Conversational AI

### The Reality Check

You **cannot fully eliminate a telephony provider** for real phone calls (PSTN). Someone has to connect to the phone network. But you can drastically cut costs by replacing Retell's AI brain, STT, and TTS with cheaper alternatives.

**Two tiers of replacement:**

| Feature | Current (Retell) | Replacement | Cost Impact |
|---------|-----------------|-------------|-------------|
| Browser voice calls (WebRTC) | Retell SDK + API | ElevenLabs Conversational AI | No telephony cost at all |
| AI brain (LLM) | Retell's built-in | Lovable AI (already free/included) | Eliminates Retell per-minute AI fee |
| Text-to-Speech | Retell's built-in | ElevenLabs TTS (via connector) | Pay ElevenLabs directly (cheaper) |
| Speech-to-Text | Retell's built-in | ElevenLabs Scribe (via connector) | Included with ElevenLabs |
| Outbound phone calls (PSTN) | Retell + their number | Still needs a provider (Twilio ~$0.01/min) | Much cheaper than Retell |

### What We Can Build Now (No Extra Account Needed for Browser Calls)

**Phase A: Browser-to-AI Voice Agent (replaces WebCallTab + softphone web calls)**

This uses ElevenLabs Conversational AI — available as a Lovable connector. It handles STT + TTS + WebRTC in one package. The AI brain uses Lovable AI (already configured).

1. **Connect ElevenLabs** via Lovable connector
2. **Create edge function** `elevenlabs-conversation-token/index.ts` — generates single-use WebRTC tokens
3. **Create new component** `src/components/retell/ElevenLabsCallTab.tsx` — replaces `WebCallTab` using `@elevenlabs/react` `useConversation` hook
4. **Update softphone** (`InboundCallAlert.tsx`) — browser "web call" button uses ElevenLabs instead of Retell

**Phase B: Outbound Phone Calls (requires Twilio account)**

For actual phone number dialing, you'd need Twilio (~$1/mo per number + $0.01/min). This would require:
- A Twilio account + API key
- New edge function `twilio-call/index.ts` to initiate calls via Twilio
- ElevenLabs handles the voice AI conversation, Twilio handles the phone line
- This is a separate phase and requires you to set up a Twilio account

### Implementation Plan (Phase A — Browser Voice AI)

**Step 1: Connect ElevenLabs**
- Use the ElevenLabs connector to link API credentials

**Step 2: Create token edge function**
- `supabase/functions/elevenlabs-conversation-token/index.ts`
- Fetches a single-use WebRTC conversation token from ElevenLabs API
- Uses `ELEVENLABS_API_KEY` from connector

**Step 3: Create ElevenLabs voice agent component**
- Install `@elevenlabs/react` package
- New `src/components/retell/ElevenLabsCallTab.tsx`
- Uses `useConversation` hook for WebRTC voice chat
- Microphone permission handling, mute/unmute, live transcript display
- Connects to Lovable AI for the conversational brain

**Step 4: Update AI Voice Agent dashboard**
- Add "ElevenLabs Call" tab to `RetellDashboard.tsx`
- Keep Retell tabs available as fallback (user can choose)

**Step 5: Update softphone browser call**
- Modify `InboundCallAlert.tsx` to use ElevenLabs for browser-based calls instead of Retell SDK

### Files to Create/Edit

| File | Action |
|------|--------|
| `supabase/functions/elevenlabs-conversation-token/index.ts` | New — token generation |
| `src/components/retell/ElevenLabsCallTab.tsx` | New — browser voice AI component |
| `src/pages/RetellDashboard.tsx` | Add ElevenLabs tab |
| `src/components/InboundCallAlert.tsx` | Update browser call to use ElevenLabs |
| `package.json` | Add `@elevenlabs/react` |

### Important Notes

- **ElevenLabs Agent ID**: You'll need to create a voice agent in the ElevenLabs dashboard and provide the agent ID. This is configured once in your backend settings.
- **Phone calls still need Twilio**: Browser-to-browser is free of telephony costs, but calling real phone numbers requires a carrier. We can add Twilio integration as a follow-up.
- **You can run both systems side by side** — keep Retell for phone calls while using ElevenLabs for browser calls to save money immediately.

