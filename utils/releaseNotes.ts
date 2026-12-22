import { CloudOff, Coffee, Download, Orbit, Palette, Receipt, Share2, Sparkles, Wifi, Wrench, type LucideIcon } from 'lucide-react-native';

export type Note = { icon: LucideIcon; title: string; detail: string };

/** Shown in the welcome sheet's "What's new" tab. Update with every release. */
export const WHATS_NEW: { version: string; notes: Note[] } = {
  version: '2.2.0',
  notes: [
    { icon: Sparkles, title: 'Pull down to sync', detail: 'Pull any screen down to uncover the galaxy and refresh your portal data.' },
    { icon: Orbit, title: 'Your week, wrapped', detail: 'A Home card that steps through your week: the busiest day, the earliest class, your second home and more.' },
    { icon: Coffee, title: 'Free time today', detail: 'See the breaks between your classes, and how long you have left in the one you’re in.' },
    { icon: CloudOff, title: 'Works offline', detail: 'Your saved attendance, timetable and fees stay readable with no signal, and Sirius syncs itself once you’re back.' },
    { icon: Wifi, title: 'Ready for campus Wi-Fi', detail: 'If the Wi-Fi is connected but has no internet yet, Sirius tells you instead of just failing.' },
    { icon: Receipt, title: 'Clearer fee bills', detail: 'Overdue bills are marked as overdue, with the date they were due.' },
    { icon: Share2, title: 'Share admit cards', detail: 'Send a saved admit card straight from the app.' },
    { icon: Download, title: 'One-tap updates', detail: 'Update buttons now download the new version directly.' },
    { icon: Palette, title: 'Cleaner light mode', detail: 'The sync pill no longer flashes dark, and the app’s background stays in its theme between screens.' },
    { icon: Wrench, title: 'Steadier syncing', detail: 'Faster recovery when the portal misbehaves, and many small fixes.' },
  ],
};

