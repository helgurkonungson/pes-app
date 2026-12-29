/** Settings → About: version and the store page (updates come from the store), tutorial, reports, error log (ADR-036). */
import { Bug, FileText, Flag, GraduationCap, RefreshCw, ShieldCheck } from "lucide-react";
import { useTutorial } from "../../app/tutorialStore";
import { APP_VERSION, legalUrl, STORE, STORE_URL } from "../../build";
import { Group, MenuRow, openExternal, SectionLabel } from "../../components/ui";
import { useLang, useT } from "../../i18n";
import { useNav } from "../../nav/store";

export function AboutSection() {
  const t = useT();
  const lang = useLang((s) => s.lang);

  return (
    <>
      <section className="stack">
        <SectionLabel>{t("settings.about")}</SectionLabel>
        <Group>
          <MenuRow icon={<RefreshCw size={20} />} label={t("settings.version")} hint={t(STORE === "galaxy" ? "settings.updatesGalaxy" : STORE === "rustore" ? "settings.updatesRuStore" : "settings.updatesPlay")} value={`v${APP_VERSION}`} onClick={() => openExternal(STORE_URL)} />
          <MenuRow icon={<GraduationCap size={20} />} label={t("settings.tutorial")} onClick={() => useTutorial.getState().show()} />
          <MenuRow icon={<Flag size={20} />} label={t("settings.reports")} onClick={() => useNav.getState().push({ name: "reports" })} />
          <MenuRow icon={<Bug size={20} />} label={t("settings.logs")} onClick={() => useNav.getState().push({ name: "logs" })} />
          <MenuRow icon={<ShieldCheck size={20} />} label={t("pro.privacy")} onClick={() => openExternal(legalUrl("privacy", lang))} />
          <MenuRow icon={<FileText size={20} />} label={t("pro.terms")} onClick={() => openExternal(legalUrl("terms", lang))} />
        </Group>
      </section>
      <p className="faint tiny center">{t("settings.footer", { v: APP_VERSION })}</p>
    </>
  );
}
