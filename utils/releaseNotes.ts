import { ArrowLeftRight, Bug, Download, Gauge, CloudOff, KeyRound, LifeBuoy, ShieldCheck, Sparkles, Wifi, type LucideIcon } from 'lucide-react-native';

export type Note = { icon: LucideIcon; title: string; detail: string };

/** Shown in the welcome sheet's "What's new" tab. Update with every release. */
export const WHATS_NEW: { version: string; notes: Note[] } = {
  version: '2.2.3',
  notes: [
    { icon: Bug, title: 'Crashes get fixed faster', detail: 'If Sirius crashes, it sends an anonymous report so the problem can be found and fixed, along with a count of app opens. Nothing from your portal is sent. Turn it off in Profile.' },
    { icon: Download, title: 'Update inside the app', detail: 'Tap Update and Sirius downloads the new version itself, then Android asks you to confirm. No browser, no hunting through Downloads.' },
    { icon: Gauge, title: 'Quicker on slow internet', detail: 'Sirius loads far less in the background before it syncs, so it’s ready sooner after you open it or get signal back.' },
    { icon: ArrowLeftRight, title: 'Smoother tab swiping', detail: 'Tabs follow your finger and always settle on a tab, and a swipe while a course opens no longer switches tabs behind it.' },
    { icon: Sparkles, title: 'Pull all the way to sync', detail: 'Sync starts only when you pull down to the stop, and the star turns as you pull.' },
    { icon: CloudOff, title: 'Honest sync status', detail: 'If the portal can’t give Sirius one section, like fees, Home says which one didn’t update instead of showing everything as fresh.' },
    { icon: Wifi, title: 'Better on patchy Wi-Fi', detail: 'Brief network drops are retried quietly instead of showing an error.' },
    { icon: KeyRound, title: 'Stay signed in', detail: 'Your sign-in is saved safely even if your phone closes Sirius at the wrong moment.' },
    { icon: ShieldCheck, title: 'Stronger app lock', detail: 'With the lock on, Sirius stays hidden in the app switcher and from screenshots, and tells you why an unlock didn’t work.' },
    { icon: LifeBuoy, title: 'Recovers from problems', detail: 'If a screen runs into trouble, Sirius offers Try again instead of closing.' },
  ],
};
