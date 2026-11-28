import { Capacitor } from "@capacitor/core";
import { ArrowLeft, ArrowRight, Bell, Check, CloudOff, X } from "lucide-react";
import { liveQuery } from "dexie";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AiError } from "../ai/client";
import { useAiState } from "../ai/status";
import { confirmDialog } from "../components/ui";
import { Mascot } from "../components/Mascot";
import { WormGame } from "../components/WormGame";
import { ReportButton } from "../components/ReportLesson";
import { SendLogButton } from "../components/SendLogButton";
import { BuildProgress } from "../components/BuildProgress";
import { canAdvance, lessonPages, type Page, placementPages, stepsOf } from "../core/flow";
import { nowIso } from "../core/ids";
import { OfflineError } from "../core/offline";
import type { Session, SessionProgress, SessionResult } from "../core/types";
import { db, getProfile } from "../data/db";
import { useProfile } from "../data/hooks";
import { completeSession, skipPlacement } from "../data/repo";
import { writeSnapshot } from "../data/safety";
import { continueWriting, CourseFinishedError, isWriting, prefetchNext, prepareAhead, prepareSession, restartReading, stopPreparation, watchPreparation } from "../data/sessionService";
import { type Key, useT } from "../i18n";
import { scheduleReminders, setReminder } from "../native/reminders";
import { useNav } from "../nav/store";
import { keepScreenOn } from "../native/awake";
import { askToNotify, clearLessonReady } from "../native/background";
import { aiErrorDetail, aiErrorText } from "./aiText";
import { haptic } from "../native/haptics";
import { Congrats } from "./session/Congrats";
import { LoadingStatus } from "./session/LoadingStatus";
import { PageView, PendingWait, stepLabel } from "./session/PageView";

type Phase = "loading" | "error" | "countdown" | "run" | "finishing" | "done";

export function SessionScreen({ skillsetId, minutes, offline }: { skillsetId: string; minutes: number; offline?: boolean }) {
  const t = useT();
  // a lapsed Pro is "renew Pro", not "top up your AI account" (ADR-037)
  const proProvider = useProfile()?.provider === "chompbook";
  const { pop, push, setTab } = useNav();
  const [phase, setPhase] = useState<Phase>("loading");
  const [stage, setStage] = useState<Key>("session.preparing");
  const [error, setError] = useState<unknown>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [progress, setProgress] = useState<SessionProgress>({ page: 0, mcq: {}, seconds: 0 });
  const [result, setResult] = useState<SessionResult | null>(null);
  const [count, setCount] = useState(3);
  const [attempt, setAttempt] = useState(0);
  const [forceOffline, setForceOffline] = useState(!!offline);
  /** The lesson is prepared but the learner is still playing the waiting game: the phase to go to after the round. */
  const [readyPhase, setReadyPhase] = useState<Phase | null>(null);
  /** The page whose part arrived while a round of the waiting game was still on: it opens after the round. */
  const [gamePage, setGamePage] = useState<number | null>(null);
  const [genSteps, setGenSteps] = useState<{ done: number; total: number } | null>(null);
  const [sectionOf, setSectionOf] = useState({ i: 1, n: 1 });
  const abortRef = useRef<AbortController | null>(null);
  /** The learner left with "Notify me when it's ready": preparing goes on without the screen (2.1.0). */
  const detachedRef = useRef(false);
  /** The app went to the background (phone asleep, switched away) while the lesson was being written. */
  const wasHiddenRef = useRef(false);
  const autoResumesRef = useRef(0);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  /** The session with its live progress, for the result screen (the Pro offer needs the open answer's grade). */
  const doneSession = useMemo(() => (session ? { ...session, progress } : null), [session, progress]);

  // ---- load / generate ----
  useEffect(() => {
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setPhase("loading");
    setReadyPhase(null);
    setError(null);
    // keep the phone awake while an AI lesson is written; finished steps are saved either way
    const release = forceOffline ? () => undefined : keepScreenOn();
    const onHide = () => {
      if (document.visibilityState === "hidden") wasHiddenRef.current = true;
    };
    document.addEventListener("visibilitychange", onHide);
    // while this screen shows the preparation, no "lesson ready" notification is needed
    const unwatch = watchPreparation(skillsetId);
    detachedRef.current = false;
    prepareSession(skillsetId, minutes, {
      offline: forceOffline,
      signal: ctrl.signal,
      notify: !forceOffline,
      onProgress: (s, detail, st) => {
        if (st) setGenSteps(st);
        if (s === "research") return setStage("session.researching");
        if (s === "grading") return setStage("session.grading");
        if (detail === "plan") return setStage("session.stepPlan");
        if (detail === "review") return setStage("session.stepReview");
        if (detail === "quiz") return setStage("session.stepQuiz");
        const m = detail?.match(/^section (\d+)\/(\d+)$/);
        if (m) {
          setSectionOf({ i: Number(m[1]), n: Number(m[2]) });
          return setStage("session.stepSection");
        }
        setStage("session.writing");
      },
    })
      .then((s) => {
        unwatch();
        if (ctrl.signal.aborted || detachedRef.current) return;
        clearLessonReady();
        autoResumesRef.current = 0;
        setSession(s);
        setProgress(s.progress);
        // the waiting game hands over when its round ends (at once if nobody is playing)
        setReadyPhase(s.status === "active" ? "run" : "countdown");
      })
      .catch((e) => {
        unwatch();
        if (ctrl.signal.aborted || detachedRef.current) return;
        // a request cut off by sleep / background: continue from the saved steps on return
        const kind = e instanceof AiError ? e.kind : undefined;
        const resumable = kind === "network" || kind === "overloaded" || (kind === "api" && (e.status ?? 0) >= 500);
        if (resumable && (wasHiddenRef.current || document.visibilityState === "hidden") && autoResumesRef.current < 3) {
          autoResumesRef.current++;
          wasHiddenRef.current = false;
          setStage("session.paused");
          const go = () => {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", go);
            setStage("session.resuming");
            setAttempt((a) => a + 1);
          };
          document.addEventListener("visibilitychange", go);
          go();
          return;
        }
        setError(e);
        setPhase("error");
      });
    return () => {
      unwatch();
      if (!detachedRef.current) ctrl.abort();
      release();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [skillsetId, minutes, attempt, forceOffline]);

  // ---- back on a prepared lesson: its "ready" notification is no longer needed ----
  useEffect(() => {
    if (phase === "loading") return;
    const clear = () => {
      if (document.visibilityState === "visible") clearLessonReady();
    };
    clear();
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  }, [phase]);

  // ---- the placement test is on: write the first lesson meanwhile (2.1.0) ----
  const placementOn = phase === "run" && session?.kind === "placement";
  useEffect(() => {
    if (placementOn) void prepareAhead(skillsetId, minutes).catch(() => undefined);
  }, [placementOn, skillsetId, minutes]);

  /** Leave the loading screen; the lesson keeps being prepared and a notification says when it is ready. */
  const leaveAndNotify = async () => {
    await askToNotify();
    detachedRef.current = true;
    pop();
  };

  // ---- countdown ----
  useEffect(() => {
    if (phase !== "countdown") return;
    if (count <= 0) {
      if (session) {
        const s = { ...session, status: "active" as const, startedAt: session.startedAt ?? nowIso() };
        setSession(s);
        // only these fields: the lesson itself may be updated by its background writer meanwhile
        db.sessions.update(s.id, { status: s.status, startedAt: s.startedAt }).catch(() => undefined);
      }
      setPhase("run");
      return;
    }
    const tm = setTimeout(() => setCount((c) => c - 1), 700);
    return () => clearTimeout(tm);
  }, [phase, count, session]);

  // ---- a lesson still being written: take each new part as it is saved; resume stalled writing ----
  const sessionId = session?.id;
  const building = !!session?.lesson?.building;
  useEffect(() => {
    if (!sessionId || !building) return;
    const sub = liveQuery(() => db.sessions.get(sessionId)).subscribe({
      next: (rec) => {
        if (rec?.lesson) setSession((prev) => (prev && prev.id === rec.id ? { ...prev, lesson: rec.lesson } : prev));
      },
      error: () => undefined,
    });
    const resume = () => {
      if (document.visibilityState === "visible" && !isWriting(sessionId)) void continueWriting(sessionId).catch(() => undefined);
    };
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      sub.unsubscribe();
      document.removeEventListener("visibilitychange", resume);
    };
  }, [sessionId, building]);

  // ---- persist progress ----
  const persist = useCallback(
    (p: SessionProgress) => {
      if (!session) return;
      db.sessions.update(session.id, { progress: p, status: "active" }).catch(() => undefined);
    },
    [session],
  );

  const updateProgress = useCallback(
    (patch: Partial<SessionProgress>) => {
      setProgress((prev) => {
        const next = { ...prev, ...patch };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  // ---- active-time counter ----
  useEffect(() => {
    if (phase !== "run") return;
    const tm = setInterval(() => {
      if (document.visibilityState === "visible") setProgress((p) => ({ ...p, seconds: p.seconds + 1 }));
    }, 1000);
    const save = setInterval(() => persist(progressRef.current), 10_000);
    return () => {
      clearInterval(tm);
      clearInterval(save);
      persist(progressRef.current);
    };
  }, [phase, persist]);

  // ---- hardware back ----
  useEffect(() => {
    const onBack = async () => {
      if (phase === "run") {
        if (await confirmDialog(t("session.leave"), { text: t("session.leaveText"), ok: t("session.leaveOk") })) pop();
      } else {
        abortRef.current?.abort();
        // leaving the preparation stops it everywhere (a retry or a job started elsewhere too, 2.1.2)
        if (phase === "loading") stopPreparation(skillsetId);
        pop();
      }
    };
    window.addEventListener("pes:session-back", onBack);
    return () => window.removeEventListener("pes:session-back", onBack);
  }, [phase, pop, t, skillsetId]);

  const aiNow = useAiState();
  const pages: Page[] = useMemo(() => {
    if (!session) return [];
    if (session.kind !== "lesson" && session.placement) return placementPages(session.placement);
    // the open question needs an AI to grade it; without AI the step is left out
    return session.lesson ? lessonPages(session.lesson, { open: aiNow === "ok" }) : [];
  }, [session, aiNow]);

  const finish = async () => {
    if (!session) return;
    setPhase("finishing");
    persist(progressRef.current);
    await db.sessions.update(session.id, { progress: progressRef.current });
    const r = await completeSession(session.id);
    setResult(r);
    setPhase("done");
    haptic("ok");
    writeSnapshot();
    void scheduleReminders(); // today is done: no reminder tonight
    // after the first finished session, offer daily reminders once
    if (Capacitor.isNativePlatform() && !(await getProfile()).reminder) {
      const yes = await confirmDialog(t("reminder.ask"), { text: t("reminder.askText"), ok: t("reminder.yes"), cancel: t("reminder.no") });
      await setReminder(yes);
    }
    const sk = await db.skillsets.get(session.skillsetId);
    if (sk) prefetchNext(sk.id, sk.minutes);
  };

  const close = () => window.dispatchEvent(new CustomEvent("pes:session-back"));

  // ---------- views ----------

  if (phase === "loading" || phase === "error") {
    const kind = error instanceof AiError ? error.kind : undefined;
    const canOffline = phase === "error" && !forceOffline && !(error instanceof OfflineError) && !(error instanceof CourseFinishedError) && kind !== "aborted";
    return (
      <div className="session">
        <div className="session-top">
          <button className="round-btn" aria-label={t("common.close")} onClick={close}>
            <X size={20} />
          </button>
        </div>
        <div className="preparing">
          {phase === "loading" ? (
            <>
              <WormGame ready={readyPhase !== null} onDone={() => readyPhase && session && setPhase(readyPhase)} />
              {readyPhase === null && (
                <>
                  <LoadingStatus stage={stage} stageText={stage === "session.stepSection" ? t(stage, sectionOf) : t(stage)} steps={forceOffline ? null : genSteps} />
                  <p className="muted small" style={{ maxWidth: 300 }}>
                    {forceOffline ? t("session.offlineFast") : Capacitor.isNativePlatform() ? t("session.leaveHint") : t("session.slowHint")}
                  </p>
                  {!forceOffline && Capacitor.isNativePlatform() && (
                    <button className="btn ghost" onClick={leaveAndNotify}>
                      <Bell size={18} /> {t("bg.notifyMe")}
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <Mascot name={error instanceof CourseFinishedError ? "onb-goal" : "worm-error"} size={150} />
              <h2 className="section-title">{error instanceof CourseFinishedError ? t("course.finishedTitle") : t("session.cantPrepare")}</h2>
              <p className="muted small" style={{ maxWidth: 320 }} role="alert">
                {aiErrorText(error, t)}
              </p>
              {aiErrorDetail(error, t) && (
                <p className="muted small err-detail" style={{ maxWidth: 320 }}>
                  {aiErrorDetail(error, t)}
                </p>
              )}
              <div className="stack" style={{ width: "100%", maxWidth: 340 }}>
                {canOffline && (
                  <button className="btn primary block" onClick={() => setForceOffline(true)}>
                    <CloudOff size={18} /> {t("session.studyOffline")}
                  </button>
                )}
                {error instanceof OfflineError && error.code === "finished" && (
                  <button
                    className="btn primary block"
                    onClick={async () => {
                      await restartReading(skillsetId);
                      setAttempt((a) => a + 1);
                    }}
                  >
                    {t("skillset.restart")}
                  </button>
                )}
                {error instanceof OfflineError && error.code === "no-sources" && (
                  <button className="btn primary block" onClick={() => push({ name: "sources", id: skillsetId })}>
                    {t("session.addSources")}
                  </button>
                )}
                {(kind === "network" || kind === "overloaded" || kind === "rate" || kind === "bad-response" || kind === "garbled" || kind === "api" || !kind) && !(error instanceof OfflineError) && !(error instanceof CourseFinishedError) && (
                  <button className={`btn ${canOffline ? "dark" : "primary"} block`} onClick={() => setAttempt((a) => a + 1)}>
                    {t("common.retry")}
                  </button>
                )}
                {(kind === "auth" || kind === "no-key") && (
                  <button
                    className="btn dark block"
                    onClick={() => {
                      useNav.getState().reset();
                      setTab("settings");
                    }}
                  >
                    {t("session.openSettings")}
                  </button>
                )}
                {error instanceof CourseFinishedError && (
                  <button className="btn primary block" onClick={pop}>
                    {t("common.close")}
                  </button>
                )}
                {!(error instanceof CourseFinishedError) && !(error instanceof OfflineError && (error.code === "finished" || error.code === "no-sources")) && (
                  <SendLogButton className="btn ghost block" what={`lesson could not be prepared — ${aiErrorText(error, t)}`} detail={[error instanceof Error ? error.message : String(error), aiErrorDetail(error, t)].filter(Boolean).join("\n")} />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (phase === "countdown") {
    return (
      <button className="full-accent" onClick={() => setCount(0)}>
        <p className="bold" style={{ opacity: 0.75 }}>
          {session?.kind === "placement" ? t("step.placement") : session?.kind === "final" ? t("step.final") : session?.lesson?.title}
        </p>
        {count > 0 ? <div className="countdown">{count}</div> : null}
        <div className="display">{t("session.getReady")}</div>
        <p className="small" style={{ opacity: 0.75 }}>
          {t("session.tapToSkip")}
        </p>
      </button>
    );
  }

  if ((phase === "done" || phase === "finishing") && doneSession) {
    return <Congrats session={doneSession} result={result} onClose={pop} onPro={() => useNav.getState().replace({ name: "pro" })} />;
  }

  if (!session || !pages.length) return <div className="session" />;

  const pageIndex = Math.min(progress.page, pages.length - 1);
  const page = pages[pageIndex];
  const steps = stepsOf(pages);
  const stepIdx = steps.findIndex((s, i) => pageIndex >= s.first && (i === steps.length - 1 || pageIndex < steps[i + 1].first));
  const isLast = pageIndex === pages.length - 1;
  const ok = canAdvance(page, progress);
  // a test counts its questions (the intro page is not one); a lesson counts its pages
  const isTest = session.kind !== "lesson";
  const pageCounter =
    isTest && page.kind !== "mcq" ? null : isTest && page.kind === "mcq" ? { test: true, i: page.index + 1, n: page.of } : { test: false, i: pageIndex + 1, n: pages.length };

  const go = (d: number) => {
    haptic("tap");
    updateProgress({ page: Math.max(0, Math.min(pages.length - 1, pageIndex + d)) });
    document.querySelector(".session-body")?.scrollTo({ top: 0 });
  };

  return (
    <div className="session">
      <div className="session-top">
        <div className="row-between">
          <button className="round-btn" aria-label={t("session.leaveAria")} onClick={close}>
            <X size={20} />
          </button>
          <span className="pill accent">{t(stepLabel(page, session))}</span>
          <span className="row top-right">
            {/* a small position counter instead of the clock (1.1.0): time still counts, it just doesn't rush you */}
            {pageCounter && (
              <span className="page-count" aria-label={t(pageCounter.test ? "session.questionAria" : "session.pageAria", { i: pageCounter.i, n: pageCounter.n })}>
                {pageCounter.i}
                <small>/ {pageCounter.n}</small>
              </span>
            )}
            <ReportButton session={session} page={page} />
          </span>
        </div>
        {session.lesson?.building && page.kind !== "pending" && (
          <div className="build-strip">
            <BuildProgress building={session.lesson.building} compact />
          </div>
        )}
        <div className="steps" role="progressbar" aria-label={t("session.progressAria")} aria-valuemin={1} aria-valuemax={pages.length} aria-valuenow={pageIndex + 1}>
          {steps.map((s, i) => {
            const end = i === steps.length - 1 ? pages.length : steps[i + 1].first;
            const fill = i < stepIdx ? 1 : i > stepIdx ? 0 : (pageIndex - s.first + 1) / (end - s.first);
            return (
              <i key={s.step}>
                <b style={{ width: `${fill * 100}%` }} />
              </i>
            );
          })}
        </div>
      </div>

      <div className="session-body" tabIndex={0} role="region" aria-label={t(stepLabel(page, session))}>
        {pageIndex === 0 && session.lesson?.mode === "offline" && session.lesson.fallback && session.lesson.fallback !== "offline-mode" && (
          <div className="banner warn small" style={{ marginBottom: 14 }}>
            <CloudOff size={18} /> <span className="grow">{t(session.lesson.fallback === "credits" && proProvider ? "session.fallback.proInactive" : session.lesson.fallback === "credits" ? "session.fallback.credits" : session.lesson.fallback === "auth" ? "session.fallback.auth" : "session.fallback.noKey")}</span>
          </div>
        )}
        {page.kind === "pending" || gamePage === pageIndex ? (
          <PendingWait
            session={session}
            step={page.kind === "pending" ? page.step : undefined}
            pending={page.kind === "pending"}
            onPlay={() => setGamePage(pageIndex)}
            onDone={() => setGamePage(null)}
          />
        ) : (
          <PageView
            page={page}
            session={session}
            progress={progress}
            update={updateProgress}
            onSkipPlacement={async () => {
              if (!(await confirmDialog(t("placement.skipConfirm"), { text: t("placement.skipConfirmText"), ok: t("placement.skip") }))) return;
              await skipPlacement(session.skillsetId);
              setSession(null);
              // 2.1.1: drop the test's "ready" too, or the waiting game hands over to an empty screen
              setReadyPhase(null);
              setPhase("loading");
              setAttempt((a) => a + 1); // prepare the first lesson instead
            }}
          />
        )}
      </div>

      <div className="cta-bar">
        <button className="btn dark" onClick={() => go(-1)} disabled={pageIndex === 0}>
          <ArrowLeft size={20} /> {t("common.prev")}
        </button>
        {isLast ? (
          <button className="btn primary" onClick={finish} disabled={!ok}>
            {t("session.finish")} <Check size={20} />
          </button>
        ) : (
          <button className="btn primary" onClick={() => go(1)} disabled={!ok}>
            {t("common.next")} <ArrowRight size={20} />
          </button>
        )}
      </div>
    </div>
  );
}
