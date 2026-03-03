

## Plan: Merge Recordings into Call History & Remove Recordings Page

### What changes

1. **Enhance `src/pages/CallHistory.tsx`**
   - Add a "Recordings" stat card (count of calls with a recording_url) and a "Total Recording Time" stat to the top stats row
   - Add a "Recording" column to the call log table showing a play icon for calls that have recordings
   - In the detail dialog, add a download button for the recording (currently missing from CallHistory but present in Recordings)
   - Add sentiment score display in the detail dialog

2. **Remove Recordings page & route**
   - Delete `src/pages/Recordings.tsx`
   - Remove `/recordings` route from `src/App.tsx`
   - Remove the Recordings import from `src/App.tsx`
   - Remove "Recordings" nav item from `src/components/AppSidebar.tsx`

### Files changed

| File | Change |
|---|---|
| `src/pages/CallHistory.tsx` | Add recording stats, download button in dialog, sentiment in dialog |
| `src/App.tsx` | Remove `/recordings` route and Recordings import |
| `src/components/AppSidebar.tsx` | Remove "Recordings" sidebar item |
| `src/pages/Recordings.tsx` | Delete file |

