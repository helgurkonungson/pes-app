/**
 * Lesson preparation in the background (2.1.0).
 * - While a lesson is being written, Android keeps the app running through the app's own
 *   LessonWork foreground service ("Preparing your lesson" in the notification shade);
 *   without it the app is frozen seconds after the learner switches away.
 * - When the lesson is ready and nobody is looking at the loading screen, a local
 *   notification says so; tapping it opens the lesson.
 * Best effort everywhere: a lesson that stopped half-way continues from its saved steps.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { t } from "../i18n";

interface LessonWorkPlugin {
  start(o: { title: string; text: string; channelName: string }): Promise<void>;
  stop(): Promise<void>;
}

const LessonWork = registerPlugin<LessonWorkPlugin>("LessonWork");

let holders = 0;

/** Keeps the app alive while long work runs (counted; returns the release function). */
export function holdBackgroundWork(): () => void {
  holders++;
  // every new piece of work (re)starts it: that also restarts the service's give-up timer
  if (Capacitor.getPlatform() === "android") {
    LessonWork.start({ title: t("bg.title"), text: t("bg.text"), channelName: t("bg.channel") }).catch(() => undefined);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders--;
    if (holders === 0 && Capacitor.getPlatform() === "android") LessonWork.stop().catch(() => undefined);
  };
}

/** Notification id of "your lesson is ready" (reminders use 1000–1100). */
const READY_ID = 1200;

export async function canNotify(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    return (await LocalNotifications.checkPermissions()).display === "granted";
  } catch {
    return false;
  }
}

/** Asks for the notification permission (Android 13+) when it isn't granted yet. */
export async function askToNotify(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  if (await canNotify()) return true;
  try {
    return (await LocalNotifications.requestPermissions()).display === "granted";
  } catch {
    return false;
  }
}

/**
 * "Your lesson is ready" — or, with `failed`, "Couldn't prepare the lesson" (a tap tries again).
 * Shown at once and never as an exact alarm: asking for an exact alarm made the plugin open the
 * "Alarms & reminders" settings, and the notification waited behind that screen (2.1.1).
 */
export async function notifyLessonReady(o: { skillsetId: string; minutes: number; name: string; test: boolean; failed?: boolean }): Promise<void> {
  if (!(await canNotify())) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: READY_ID }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: READY_ID,
          title: t(o.failed ? "bg.failedTitle" : o.test ? "bg.readyTestTitle" : "bg.readyTitle"),
          body: t(o.failed ? "bg.failedBody" : "bg.readyBody", { name: o.name }),
          smallIcon: "ic_stat_notify",
          isExactNotification: false,
          extra: { kind: "lesson-ready", skillsetId: o.skillsetId, minutes: o.minutes },
        },
      ],
    });
  } catch {
    /* best effort */
  }
}

/** Removes "your lesson is ready" once the learner is back on the lesson. */
export function clearLessonReady(): void {
  if (!Capacitor.isNativePlatform()) return;
  LocalNotifications.cancel({ notifications: [{ id: READY_ID }] }).catch(() => undefined);
}

/** Calls `open` when the learner taps "your lesson is ready". */
export function onLessonReadyTap(open: (skillsetId: string, minutes: number) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  const h = LocalNotifications.addListener("localNotificationActionPerformed", (a) => {
    const x = a.notification.extra as { kind?: string; skillsetId?: string; minutes?: number } | undefined;
    if (x?.kind === "lesson-ready" && x.skillsetId) open(x.skillsetId, Number(x.minutes) || 10);
  });
  return () => {
    void h.then((l) => l.remove()).catch(() => undefined);
  };
}
