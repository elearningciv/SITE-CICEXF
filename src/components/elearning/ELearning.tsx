import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Award, BadgeCheck, Ban, BookOpen, CheckCircle2, ChevronDown, ClipboardCheck, ClipboardList, Clock, Download, FolderUp, GraduationCap, Library, Loader2, Lock, LogOut, Mail, PauseCircle, Play, Search, ShieldCheck, UserRound } from 'lucide-react';
import {
  CATALOG, COMING_SOON, PASS, courseStatus, isExam, loadCourse, passOf, statsLine, stepQuestionCount,
  type Course, type CourseMeta, type CourseStatus, type CourseStep
} from '../../data/elearning';
import {
  CERTIFICATE_EXAMPLE, CERTIFICATE_RE, EMPTY_PROGRESS, getElearningApi, isAnswerViewerEmail, isReviewerEmail, learnerErrorMessage, noteText, stepCleared, unreadMessages,
  type Certificate, type Draft, type ElearningApi, type Enrollment, type LearnerProfile, type LearnerSession, type Progress
} from '../../lib/elearningApi';
import { LoginForm, SignupForm } from './ElearningForms';
import { hasPractice, PRACTICE_WEIGHTS, PRACTICE_PASS } from '../../data/elearning/practice';

const ElearningPlayer = lazy(() => import('./ElearningPlayer'));
const PracticeView = lazy(() => import('./PracticeView'));
const DepotExercice = lazy(() => import('./DepotExercice'));

/**
 * E-learning tab (/e-learning): free online certifications built on the CICEXF themes.
 * Views are kept in the URL hash: #inscription (account), #connexion, #espace, #certifications,
 * #inscrire/<course>, #parcours/<course>, #etape/<course>/<step>, #certificat/<course>, #verifier/<n°>,
 * #pratique/<course>[/<exercise>] (practical work of the courses that have some),
 * #messages (inbox: messages of the CICEXF to the learner),
 * #depot and #depot/<exercice> (ZIP files sent by the participants of the training sessions, no account).
 */

const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-brand-emerald hover:bg-brand-emerald-dark disabled:opacity-50 text-white px-5 py-3 font-extrabold text-sm transition-colors';
const ghost = 'inline-flex items-center justify-center gap-2 rounded-xl border-2 border-brand-blue text-brand-blue dark:border-sky-300 dark:text-sky-300 px-4 py-2.5 font-extrabold text-sm hover:bg-brand-blue hover:text-white transition-colors';
const card = 'rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm';

const readHash = () => decodeURIComponent(window.location.hash.replace(/^#/, ''));
const metaOf = (id: string) => CATALOG.find((c) => c.id === id);
const DEFAULT_COURSE = CATALOG[0]?.id || '';

/** Reads the course (and step) of a route; old links without a course open the first course */
function parseRoute(route: string): { view: string; courseId?: string; stepId?: string } {
  const [view, a, b] = route.split('/');
  if (view === 'etape') return b ? { view, courseId: a, stepId: b } : { view, courseId: DEFAULT_COURSE, stepId: a };
  if (view === 'parcours' || view === 'certificat' || view === 'inscrire') return { view, courseId: a || DEFAULT_COURSE };
  if (view === 'pratique') return { view, courseId: a || DEFAULT_COURSE, stepId: b };
  if (view === 'depot') return { view, stepId: a };
  return { view: route.startsWith('verifier') ? 'verifier' : view };
}

export default function ELearning() {
  const [route, setRoute] = useState(readHash);
  const [api, setApi] = useState<ElearningApi | null>(null);
  const [session, setSession] = useState<LearnerSession | null | undefined>(undefined);
  const [profile, setProfile] = useState<LearnerProfile | null | undefined>(undefined);
  const [progressMap, setProgressMap] = useState<Record<string, Progress>>({});
  const [draftMap, setDraftMap] = useState<Record<string, Draft | null>>({});
  const [enrollments, setEnrollments] = useState<Record<string, Enrollment>>({});
  const [courses, setCourses] = useState<Record<string, Course>>({});
  const [statuses, setStatuses] = useState<Record<string, CourseStatus> | null>(null);
  // Administrator (control account): every certification and every step open, without the 80 % condition
  const [reviewer, setReviewer] = useState(false);
  // Right answers of the practical work: administrators and the authorised accounts only
  const [answerViewer, setAnswerViewer] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const go = useCallback((h: string) => {
    if (readHash() === h) setRoute(h);
    else window.location.hash = h;
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [route]);

  useEffect(() => {
    let unsub = () => {};
    getElearningApi()
      .then((a) => {
        setApi(a);
        unsub = a.onSession(setSession);
        // Opening status chosen in the administration (if unreadable, the course defaults apply)
        a.getCourseStatuses().then(setStatuses).catch(() => setStatuses({}));
      })
      .catch(() => setLoadError("L'e-learning n'a pas pu se charger. Vérifiez votre connexion puis rechargez la page."));
    return () => unsub();
  }, []);

  // The full course is downloaded when the learner opens it
  const { view, courseId, stepId } = parseRoute(route);
  useEffect(() => {
    if (!courseId || courses[courseId] || !metaOf(courseId)) return;
    loadCourse(courseId)
      .then((c) => setCourses((m) => ({ ...m, [c.id]: c })))
      .catch(() => setLoadError("Ce parcours n'a pas pu se charger. Vérifiez votre connexion puis rechargez la page."));
  }, [courseId, courses]);

  // Registrations followed live: a learner blocked by the administrator leaves the course at once, and a message shows
  // without reloading. Declared before the first loading, which then uses the same database read.
  useEffect(() => {
    if (!api || !session) return;
    return api.watchEnrollments((e) => setEnrollments((m) => (JSON.stringify(m) === JSON.stringify(e) ? m : e)));
  }, [api, session]);

  // Profile, registrations and progress of the signed-in learner (every course)
  const request = useRef(0);
  const refresh = useCallback(async () => {
    if (!api) return;
    const id = ++request.current;
    if (!session) { setProfile(null); setProgressMap({}); setDraftMap({}); setEnrollments({}); return; }
    try {
      // Progress and saved work are read only for the certifications the learner registered for
      // (to save database reads); a newly started course is updated by the player itself
      const [p, en] = await Promise.all([api.getProfile(), api.getEnrollments()]);
      const ids = CATALOG.map((c) => c.id).filter((c) => en[c]);
      const [progresses, drafts] = await Promise.all([
        Promise.all(ids.map((c) => api.getProgress(c))),
        Promise.all(ids.map((c) => api.getDraft(c)))
      ]);
      if (id !== request.current) return; // a newer request has been made since
      setProfile(p);
      setEnrollments(en);
      setProgressMap(Object.fromEntries(ids.map((c, i) => [c, progresses[i]])));
      setDraftMap(Object.fromEntries(ids.map((c, i) => [c, drafts[i]])));
    } catch (e) {
      setLoadError(learnerErrorMessage(e));
    }
  }, [api, session]);
  useEffect(() => { setProfile(undefined); refresh(); }, [refresh]);
  useEffect(() => {
    let live = true;
    isReviewerEmail(session?.email).then((r) => live && setReviewer(r)).catch(() => live && setReviewer(false));
    isAnswerViewerEmail(session?.email).then((r) => live && setAnswerViewer(r)).catch(() => live && setAnswerViewer(false));
    return () => { live = false; };
  }, [session]);

  // Exercises of the training sessions: opened with the link sent to the participants, without an account
  if (view === 'depot') {
    return (
      <Shell bar={<SousOnglets actif="depot" go={go} />}>
        <Suspense fallback={<p className="flex justify-center py-24"><Loader2 className="w-5 h-5 animate-spin" /></p>}>
          <DepotExercice id={stepId || ''} go={go} profil={profile} />
        </Suspense>
      </Shell>
    );
  }
  if (loadError) return (
    <Shell>
      <div className="py-16 text-center">
        <p className="font-bold text-brand-emerald">{loadError}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-brand-blue px-5 py-2.5 text-sm font-extrabold text-white">Réessayer</button>
      </div>
    </Shell>
  );
  // Verification is public and shown at once (QR code scanned on a certificate): it does not wait
  // for the learner's account or the list of certifications
  if (view === 'verifier' && api) {
    return <Shell simulated={api.simulated}><VerifyView api={api} initial={route.slice(9)} onBack={() => go('')} /></Shell>;
  }
  if (!api || !statuses || session === undefined || (session && profile === undefined)) {
    return <Shell><p className="flex justify-center items-center gap-2 py-24 text-slate-500"><Loader2 className="w-5 h-5 animate-spin" /> Chargement de l'e-learning…</p></Shell>;
  }

  const progressOf = (id: string) => progressMap[id] || EMPTY_PROGRESS;
  const draftOf = (id: string) => draftMap[id] || null;
  const setProgressFor = (id: string, p: Progress) => setProgressMap((m) => ({ ...m, [id]: p }));
  const setDraftFor = (id: string, d: Draft | null) => setDraftMap((m) => ({ ...m, [id]: d }));
  const signedIn = !!session && !!profile;
  // A message about all the certifications is in each registration, with the same id: it counts once
  const unread = new Set((Object.values(enrollments) as Enrollment[]).flatMap((e) => unreadMessages(e).map((m) => m.id))).size;
  // Registered: confirmed registration (or a course already started before registrations existed)
  const isEnrolled = (id: string) => reviewer || !!enrollments[id] || Object.keys(progressOf(id).scores).length > 0 || !!draftOf(id);
  // Blocked on all the certifications: no new registration either (said in the registrations, with a message if there is one)
  const barred = (Object.values(enrollments) as Enrollment[]).filter((e) => e.enrollBlocked);
  const noNew = barred.find((e) => e.messages?.length) || barred[0];
  const isBlocked = (id: string) => (enrollments[id] ? !!enrollments[id].blocked : !!noNew);
  const blockedTag = (id: string) => <BlockedTag enrollment={enrollments[id] || noNew} go={go} />;
  // Certifications closed by the administrator are hidden (progress kept); deleted ones disappear,
  // except for learners who already passed them (their certificate stays available)
  const statusOf = (id: string): CourseStatus => { const m = metaOf(id); return m ? courseStatus(m, statuses) : 'deleted'; };
  const openMetas = CATALOG.filter((c) => (reviewer ? statusOf(c.id) !== 'deleted' : statusOf(c.id) === 'open'));
  const noteOf = (id: string) => (reviewer && statusOf(id) !== 'open' ? 'Fermée au public : visible en mode contrôle administrateur' : undefined);
  const finishedCourse = (id: string) => stepCleared(progressOf(id), 'FINAL', passOf(metaOf(id)));
  const mySpace = CATALOG.filter((c) => isEnrolled(c.id) && (statusOf(c.id) !== 'deleted' || finishedCourse(c.id)));
  // Sub-tabs on the entry pages only (a course in progress keeps the whole screen)
  const entree = !courseId && !['inscription', 'connexion', 'profil'].includes(view);
  const bar = (
    <>
      {entree && <SousOnglets actif="certifications" go={go} />}
      {signedIn && <LearnerBar api={api} profile={profile!} go={go} unread={unread} />}
    </>
  );
  const shell = (children: ReactNode, wide?: boolean) => <Shell simulated={api.simulated} bar={bar} wide={wide}>{children}</Shell>;
  const spinner = shell(<p className="flex justify-center items-center gap-2 py-24 text-slate-500"><Loader2 className="w-5 h-5 animate-spin" /> Chargement du parcours…</p>);

  // Signed in without a profile (rare: interrupted sign-up): complete it first
  if (session && !profile) {
    return (
      <Shell simulated={api.simulated}>
        <SignupForm api={api} completeFor={session.email} onDone={async () => { await refresh(); go('certifications'); }} onLogin={() => {}} />
        <p className="mt-4 text-center"><button className="text-sm underline text-slate-600" onClick={() => api.signOut()}>Me déconnecter</button></p>
      </Shell>
    );
  }

  // Account creation first, then the choice of a certification
  if (view === 'inscription' && !signedIn) return shell(<SignupForm api={api} onDone={() => go('certifications')} onLogin={() => go('connexion')} />);
  if (view === 'connexion' && !signedIn) return shell(<LoginForm api={api} onDone={() => go('espace')} onSignup={() => go('inscription')} />);

  const needAccount = ['espace', 'messages', 'certifications', 'parcours', 'certificat', 'profil', 'etape', 'inscrire', 'pratique'].includes(view);
  if (needAccount && !signedIn) return shell(<LoginForm api={api} onDone={() => go(route)} onSignup={() => go('inscription')} />);

  if (signedIn && view === 'profil') {
    return shell(<SignupForm api={api} initial={profile} onDone={async () => { await refresh(); go('espace'); }} onLogin={() => {}} />);
  }
  const certificationsView = <CertificationsView metas={openMetas} noteOf={noteOf} isEnrolled={isEnrolled} isBlocked={isBlocked} blockedTag={blockedTag} go={go} />;
  if (signedIn && view === 'certifications') return shell(certificationsView);

  if (signedIn && view === 'messages') {
    return shell(
      <MessagesView api={api} enrollments={enrollments} go={go}
        onRead={(ids, at) => setEnrollments((m) => ({ ...m, ...Object.fromEntries(ids.filter((c) => m[c]).map((c) => [c, { ...m[c], messagesReadAt: at }])) }))} />
    );
  }
  if (signedIn && view === 'espace') {
    return shell(
      <EspaceView unread={unread} api={api} metas={mySpace} statusOf={statusOf} isBlocked={isBlocked} blockedTag={blockedTag} enrollments={enrollments} progressOf={progressOf} draftOf={draftOf}
        profile={profile!} go={go} onCertificate={(id, number) => setProgressFor(id, { ...progressOf(id), certificate: number })} />
    );
  }

  // Course views: registration, path, chapter player, certificate
  if (signedIn && courseId) {
    const meta = metaOf(courseId);
    const status = statusOf(courseId);
    // Unknown or deleted certification (unless already passed): back to the open certifications
    if (!meta || (status === 'deleted' && !finishedCourse(courseId))) return shell(certificationsView);
    // Access blocked by the administrator: only a certificate already issued stays available
    if (isBlocked(courseId) && !(view === 'certificat' && progressOf(courseId).certificate)) return shell(<BlockedNotice meta={meta} enrollment={enrollments[courseId] || noNew} isNew={!enrollments[courseId]} go={go} />);
    if (!isEnrolled(courseId)) {
      if (status !== 'open') return shell(<ClosedNotice meta={meta} go={go} />);
      return shell(
        <EnrollView api={api} meta={meta} profile={profile!} go={go}
          onEnrolled={(e) => { setEnrollments((m) => ({ ...m, [e.courseId]: e })); go(`parcours/${e.courseId}`); }} />
      );
    }
    const course = courses[courseId];
    if (!course) return spinner;
    const progress = progressOf(courseId), draft = draftOf(courseId);
    const passed = (id: string) => stepCleared(progress, id, passOf(course));
    const closedNotice = status === 'open' || reviewer ? undefined
      : passed('FINAL') ? 'Cette certification est fermée aux nouvelles inscriptions. Votre certificat reste disponible.'
      : 'Cette certification est momentanément fermée. Votre progression est conservée : vous pourrez la reprendre dès sa réouverture.';
    const path = (notice?: string) => shell(<PathView course={course} meta={meta} progress={progress} draft={draft} go={go} notice={notice || closedNotice} locked={status !== 'open' && !reviewer} reviewer={reviewer} />);

    if (view === 'etape') {
      if (status !== 'open' && !reviewer) return path();
      const i = course.steps.findIndex((s) => s.id === stepId);
      if (i < 0 || (!reviewer && !course.steps.slice(0, i).every((s) => passed(s.id)))) return path("Cette étape n'est pas encore débloquée : validez d'abord les étapes précédentes.");
      return (
        <Suspense fallback={<p className="flex justify-center py-24"><Loader2 className="w-5 h-5 animate-spin" /></p>}>
          <ElearningPlayer
            key={`${course.id}-${course.steps[i].id}-${attempt}`}
            api={api}
            course={course}
            step={course.steps[i]}
            resume={draft}
            reviewer={reviewer}
            onNavigate={(id) => go(`etape/${course.id}/${id}`)}
            onProgress={(p) => { setProgressFor(course.id, p); setDraftFor(course.id, null); }}
            onExit={async () => { setDraftFor(course.id, await api.getDraft(course.id)); go(`parcours/${course.id}`); }}
            onCertificate={() => go(`certificat/${course.id}`)}
            onRestart={async () => { await api.clearDraft(course.id); setDraftFor(course.id, null); setAttempt((n) => n + 1); }}
          />
        </Suspense>
      );
    }
    if (view === 'pratique') {
      if (!hasPractice(course.id)) return path();
      return shell(
        <Suspense fallback={<p className="flex justify-center py-24"><Loader2 className="w-5 h-5 animate-spin" /></p>}>
          <PracticeView api={api} courseId={course.id} courseTitle={course.title} exerciseId={stepId} reviewer={reviewer} showAnswers={reviewer || answerViewer} learnerName={profile ? `${profile.prenom} ${profile.nom.toLocaleUpperCase('fr-FR')}` : undefined} go={go} />
        </Suspense>,
        true
      );
    }
    if (view === 'certificat') {
      if (!passed('FINAL') && !(reviewer && progress.scores.FINAL !== undefined)) return path("Le certificat se débloque après la réussite de l'examen final.");
      return shell(<CertificateView api={api} course={course} profile={profile!} progress={progress} onProgress={(p) => setProgressFor(course.id, p)} go={go} />);
    }
    return path();
  }

  const startFor = (id: string) => (!signedIn ? 'inscription' : isEnrolled(id) ? `parcours/${id}` : `inscrire/${id}`);
  return shell(<HomeView metas={openMetas} noteOf={noteOf} signedIn={signedIn} go={go} startFor={startFor} isEnrolled={isEnrolled} isBlocked={isBlocked} blockedTag={blockedTag} />);
}

/** Sub-tabs of the e-learning: online certifications, exercises to hand in */
function SousOnglets({ actif, go }: { actif: 'certifications' | 'depot'; go: (h: string) => void }) {
  const onglets = [
    { id: 'certifications', vers: '', titre: 'Certifications en ligne', icon: GraduationCap },
    { id: 'depot', vers: 'depot', titre: 'Déposer un exercice', icon: FolderUp }
  ];
  return (
    <nav aria-label="E-learning" className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
      {onglets.map(({ id, vers, titre, icon: Icon }) => (
        <button key={id} onClick={() => go(vers)} aria-current={actif === id ? 'page' : undefined}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold cursor-pointer ${actif === id ? 'bg-brand-blue text-white' : 'text-slate-700 ring-1 ring-slate-300 hover:bg-white dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800'}`}>
          <Icon className="h-4 w-4" />{titre}
        </button>
      ))}
    </nav>
  );
}

/** A certification that is closed (or no longer offered) cannot be joined */
function ClosedNotice({ meta, go }: { meta: CourseMeta; go: (h: string) => void }) {
  return (
    <div className={`${card} max-w-2xl mx-auto p-7 text-center`}>
      <PauseCircle className="w-10 h-10 mx-auto text-amber-500" />
      <h1 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">{meta.title}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">Cette certification n'est pas ouverte aux inscriptions pour le moment.</p>
      <button onClick={() => go('certifications')} className={`${primary} mt-5`}><ClipboardCheck className="w-4 h-4" />Voir les certifications ouvertes</button>
    </div>
  );
}

/** Access of this learner to this certification blocked by the administrator */
function BlockedNotice({ meta, enrollment, isNew, go }: { meta: CourseMeta; enrollment?: Enrollment; isNew: boolean; go: (h: string) => void }) {
  const count = enrollment?.messages?.length || 0;
  return (
    <div className={`${card} max-w-2xl mx-auto p-7 text-center`} role="alert">
      <Ban className="w-10 h-10 mx-auto text-red-600" />
      <h1 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">Accès bloqué</h1>
      <p className="mt-1 font-bold text-slate-700 dark:text-slate-300">{meta.title}</p>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{isNew ? 'Le CICEXF a bloqué votre accès aux formations : vous ne pouvez pas vous inscrire à une nouvelle formation.' : 'Le CICEXF a bloqué votre accès à cette formation. Votre progression est conservée.'} Pour en savoir plus, contactez-nous.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {count > 0 && <button onClick={() => go('messages')} className={primary}><Mail className="w-4 h-4" />{count > 1 ? 'Lire mes messages' : 'Lire le message du CICEXF'}</button>}
        <a href={`https://wa.me/2250701970065?text=${encodeURIComponent(`Bonjour, mon accès à la formation « ${meta.title} » est bloqué. Pouvez-vous m'aider ?`)}`} target="_blank" rel="noopener noreferrer" className={count ? ghost : primary}>Contacter le CICEXF</a>
        <button onClick={() => go('espace')} className={ghost}>Mon espace e-learning</button>
      </div>
    </div>
  );
}

/** « Accès bloqué » on a certification card, with the message of the CICEXF when there is one */
function BlockedTag({ enrollment, go }: { enrollment?: Enrollment; go: (h: string) => void }) {
  const count = enrollment?.messages?.length || 0;
  const unread = enrollment ? unreadMessages(enrollment).length : 0;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800 dark:bg-red-950/60 dark:text-red-300"><Ban className="w-3.5 h-3.5" />Accès bloqué par le CICEXF</span>
      {count > 0 && (
        <button onClick={() => go('messages')} className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-sm font-extrabold text-white hover:bg-red-800 cursor-pointer">
          <Mail className="w-4 h-4" />{count > 1 ? 'Lire les messages du CICEXF' : 'Lire le message du CICEXF'}{unread > 0 && <span className="rounded-full bg-white px-1.5 text-[11px] text-red-800">Nouveau</span>}
        </button>
      )}
    </div>
  );
}

const NoOpenCourse = () => (
  <p className={`${card} p-6 text-center text-slate-600 dark:text-slate-400 sm:col-span-2 lg:col-span-3`}>
    Aucune certification n'est ouverte pour le moment. Revenez bientôt : de nouvelles sessions seront annoncées.
  </p>
);

function Shell({ children, simulated, bar, wide }: { children: ReactNode; simulated?: boolean; bar?: ReactNode; wide?: boolean }) {
  // Practical work (wide tables): the whole width of the screen
  return (
    <div className={wide ? 'w-full px-3 sm:px-5 lg:px-8 py-6 sm:py-8' : 'max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8'}>
      {simulated && (
        <p className="mb-4 rounded-xl bg-amber-100 text-amber-900 text-center text-xs font-bold px-3 py-2">
          Mode test local : comptes, notes et certificats sont simulés dans ce navigateur (rien n'est enregistré en ligne).
        </p>
      )}
      {bar}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------
function HomeView({ metas, noteOf, signedIn, go, startFor, isEnrolled, isBlocked, blockedTag }: {
  metas: CourseMeta[]; noteOf?: (id: string) => string | undefined; signedIn: boolean; go: (h: string) => void; startFor: (id: string) => string; isEnrolled: (id: string) => boolean; isBlocked: (id: string) => boolean; blockedTag: (id: string) => ReactNode;
}) {
  return (
    <>
      <section className="relative overflow-hidden rounded-3xl p-7 sm:p-10 text-white bg-gradient-to-r from-[#001B38] via-brand-blue to-brand-blue-light">
        <div aria-hidden className="absolute -right-20 -top-20 w-80 h-80 rounded-full border-2 border-white/20 shadow-[0_0_0_30px_rgba(79,179,255,.08),0_0_0_60px_rgba(255,255,255,.05)]" />
        <p className="relative text-xs font-extrabold tracking-[.18em] uppercase text-amber-300">E-learning CICEXF · 100 % gratuit</p>
        <h1 className="relative mt-2 text-3xl sm:text-4xl font-extrabold text-white max-w-2xl leading-tight">Apprenez à votre rythme et obtenez une certification gratuite</h1>
        <p className="relative mt-3 max-w-2xl text-sky-100">
          Des parcours en ligne construits sur les thématiques du cabinet. Créez votre compte, inscrivez-vous à une certification, étudiez chaque
          module, répondez aux quiz et validez chaque étape avec {PASS} % au moins pour obtenir votre certificat.
        </p>
        <div className="relative mt-6 flex flex-wrap gap-3">
          <button onClick={() => go(signedIn ? 'espace' : 'inscription')} className={primary}><GraduationCap className="w-4 h-4" />{signedIn ? 'Mon espace e-learning' : 'Créer mon compte gratuit'}</button>
          {!signedIn && <button onClick={() => go('connexion')} className="inline-flex items-center gap-2 rounded-xl border-2 border-white/70 px-5 py-2.5 font-extrabold text-sm text-white hover:bg-white hover:text-brand-blue transition-colors">J'ai déjà un compte</button>}
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
        {[
          ['Créez votre compte', 'Gratuit, quelques informations suffisent.'],
          ['Inscrivez-vous', 'Choisissez une certification et confirmez.'],
          ['Étudiez et répondez', 'Textes de cours, quiz et examens.'],
          ['Certifiez-vous', `${PASS} % à chaque étape, certificat en PDF.`]
        ].map(([t, d], i) => (
          <div key={t} className={`${card} p-4 border-t-4 border-t-brand-blue-light`}>
            <b className="inline-flex w-7 h-7 items-center justify-center rounded-full bg-brand-blue text-white text-sm">{i + 1}</b>
            <strong className="block mt-2 mb-1 text-slate-900 dark:text-white">{t}</strong>
            <span className="text-sm text-slate-600 dark:text-slate-400">{d}</span>
          </div>
        ))}
      </div>

      <h2 className="mt-10 mb-4 text-xl font-extrabold text-slate-900 dark:text-white">Certifications disponibles</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {!metas.length && <NoOpenCourse />}
        {metas.map((c) => (
          <CourseCard key={c.id} meta={c} note={noteOf?.(c.id)}>
            {isBlocked(c.id) ? <div className="mt-4">{blockedTag(c.id)}</div> : (
              <button onClick={() => go(startFor(c.id))} className={`${primary} mt-4`}>
                <Play className="w-4 h-4" />{!signedIn ? 'Commencer gratuitement' : isEnrolled(c.id) ? 'Continuer' : "S'inscrire"}
              </button>
            )}
          </CourseCard>
        ))}
        {COMING_SOON.map((t) => <SoonCard key={t} title={t} />)}
      </div>

      <div className={`${card} mt-8 p-5 flex flex-wrap items-center gap-4`}>
        <ShieldCheck className="w-8 h-8 text-brand-blue dark:text-sky-300 shrink-0" />
        <div className="flex-1 min-w-[220px]">
          <strong className="text-slate-900 dark:text-white">Vérifier un certificat</strong>
          <p className="text-sm text-slate-600 dark:text-slate-400">Employeurs et partenaires : contrôlez l'authenticité d'un certificat e-learning CICEXF à partir de son numéro.</p>
        </div>
        <button onClick={() => go('verifier')} className={ghost}><Search className="w-4 h-4" />Vérifier un numéro</button>
      </div>
    </>
  );
}

/** Illustration of a certification (original drawings in public/elearning/illustrations) */
const illustrationOf = (id: string) => `/elearning/illustrations/${id}.svg`;
/** Full-bleed banner: `bleed` holds the negative margins matching the card padding, `ratio` the aspect ratio */
function Illustration({ id, bleed, ratio }: { id: string; bleed: string; ratio: string }) {
  return (
    <div className={bleed}>
      <img src={illustrationOf(id)} alt="" loading="lazy" decoding="async" className={`block w-full object-cover ${ratio}`}
        onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }} />
    </div>
  );
}

function CourseCard({ meta, note, children }: { meta: CourseMeta; note?: string; children: ReactNode; key?: string }) {
  return (
    <div className={`${card} p-5 flex flex-col border-2 border-brand-emerald/70 overflow-hidden`}>
      <Illustration id={meta.id} bleed="-mx-5 -mt-5 mb-4" ratio="aspect-[16/7]" />
      <span className="self-start text-[11px] font-extrabold tracking-wider uppercase px-2.5 py-1 rounded-full bg-sky-50 text-brand-blue dark:bg-sky-950 dark:text-sky-300">{meta.domain}</span>
      <h3 className="mt-3 mb-1.5 text-lg font-extrabold text-slate-900 dark:text-white">{meta.title}</h3>
      <p className="flex-1 text-sm text-slate-600 dark:text-slate-400">{meta.summary}</p>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{statsLine(meta.stats, meta.hours)}</p>
      {note && <p className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-amber-100 text-amber-900 px-2.5 py-1 text-xs font-bold"><PauseCircle className="w-3.5 h-3.5" />{note}</p>}
      {children}
    </div>
  );
}

function SoonCard({ title }: { title: string; key?: string }) {
  return (
    <div className={`${card} p-5 flex flex-col`}>
      <span className="self-start text-[11px] font-extrabold tracking-wider uppercase px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">Bientôt</span>
      <h3 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">Parcours en préparation.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Learner bar: the learner's name in the top-left corner; a click shows the account details
// ---------------------------------------------------------------------------
function LearnerBar({ api, profile, go, unread }: { api: ElearningApi; profile: LearnerProfile; go: (h: string) => void; unread: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const goTo = (h: string) => { setOpen(false); go(h); };
  const row = 'grid grid-cols-[92px_1fr] gap-2 py-1';

  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div ref={ref} className="relative">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true"
          className="inline-flex items-center gap-2.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 pl-1.5 pr-3.5 py-1.5 shadow-sm hover:border-brand-blue">
          <span className="w-8 h-8 rounded-full bg-brand-blue text-white flex items-center justify-center"><UserRound className="w-4 h-4" /></span>
          <span className="text-sm font-extrabold text-slate-900 dark:text-white">{profile.prenom} {profile.nom.toLocaleUpperCase('fr-FR')}</span>
          <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && (
          <div role="menu" className="absolute left-0 top-full mt-2 z-30 w-[min(92vw,340px)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-4">
            <p className="text-[11px] font-extrabold tracking-widest uppercase text-slate-500">Mes informations</p>
            <dl className="mt-2 text-sm">
              <div className={row}><dt className="text-slate-500">E-mail</dt><dd className="font-bold break-all text-slate-800 dark:text-slate-200">{profile.email}</dd></div>
              <div className={row}><dt className="text-slate-500">Téléphone</dt><dd className="font-bold text-slate-800 dark:text-slate-200">{profile.telephone}</dd></div>
              <div className={row}><dt className="text-slate-500">Pays</dt><dd className="font-bold text-slate-800 dark:text-slate-200">{profile.pays}</dd></div>
              <div className={row}><dt className="text-slate-500">Activité</dt><dd className="font-bold text-slate-800 dark:text-slate-200">{profile.activite}</dd></div>
              <div className={row}><dt className="text-slate-500">Formation</dt><dd className="font-bold text-slate-800 dark:text-slate-200">{profile.formation}</dd></div>
              {profile.niveau && <div className={row}><dt className="text-slate-500">Niveau</dt><dd className="font-bold text-slate-800 dark:text-slate-200">{profile.niveau}</dd></div>}
              <div className={row}><dt className="text-slate-500">Expérience</dt><dd className="font-bold text-slate-800 dark:text-slate-200">{profile.experience}</dd></div>
            </dl>
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 grid gap-1 text-sm font-bold">
              <button role="menuitem" onClick={() => goTo('espace')} className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-brand-blue dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800"><GraduationCap className="w-4 h-4" />Mon espace e-learning</button>
              <button role="menuitem" onClick={() => goTo('messages')} className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"><Mail className="w-4 h-4" />Messagerie{unread > 0 && <UnreadBadge n={unread} />}</button>
              <button role="menuitem" onClick={() => goTo('certifications')} className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"><ClipboardCheck className="w-4 h-4" />S'inscrire à une certification</button>
              <button role="menuitem" onClick={() => goTo('profil')} className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"><UserRound className="w-4 h-4" />Modifier mes informations</button>
              <button role="menuitem" onClick={() => { setOpen(false); api.signOut(); go(''); }} className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"><LogOut className="w-4 h-4" />Déconnexion</button>
            </div>
          </div>
        )}
      </div>
      <button onClick={() => go('messages')} className="ml-auto inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue dark:text-sky-300 hover:underline"><Mail className="w-4 h-4" />Messagerie{unread > 0 && <UnreadBadge n={unread} />}</button>
      <button onClick={() => go('espace')} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue dark:text-sky-300 hover:underline"><GraduationCap className="w-4 h-4" />Mon espace e-learning</button>
    </div>
  );
}

const UnreadBadge = ({ n }: { n: number }) => (
  <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-extrabold text-white no-underline" aria-label={`${n} non lu${n > 1 ? 's' : ''}`}>{n}</span>
);

/** Inbox: messages of the CICEXF to the learner, most recent first (marked as read when the inbox is opened) */
function MessagesView({ api, enrollments, go, onRead }: {
  api: ElearningApi; enrollments: Record<string, Enrollment>; go: (h: string) => void; onRead: (courseIds: string[], at: string) => void;
}) {
  const list = Object.values(enrollments) as Enrollment[];
  // One line per message, with every certification it is about
  const byId = new Map<string, { id: string; text: string; at: string; courseIds: string[] }>();
  for (const e of list) for (const m of e.messages || []) byId.set(m.id, { ...m, courseIds: [...(byId.get(m.id)?.courseIds || []), e.courseId] });
  const messages = [...byId.values()].sort((a, b) => b.at.localeCompare(a.at));
  // What was unread keeps its « Nouveau » mark while the inbox stays open
  const [fresh, setFresh] = useState<string[]>([]);
  const pending = list.filter((e) => unreadMessages(e).length);
  const pendingIds = pending.flatMap((e) => unreadMessages(e).map((m) => m.id)).join(',');
  useEffect(() => {
    if (!pendingIds) return;
    const ids = pending.map((e) => e.courseId);
    setFresh((f) => [...new Set([...f, ...pendingIds.split(',')])]);
    api.markMessagesRead(ids).then((at) => onRead(ids, at)).catch((e) => console.warn('Messages non marqués comme lus :', e?.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingIds]);

  return (
    <section className="max-w-3xl">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white"><Mail className="w-6 h-6 text-brand-blue dark:text-sky-300" />Messagerie</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">Les messages que le CICEXF vous envoie sur vos formations.</p>
      {!messages.length ? <p className={`${card} mt-5 p-6 text-center text-slate-600 dark:text-slate-400`}>Vous n'avez aucun message.</p> : (
        <ul className="mt-5 grid gap-4">
          {messages.map((m) => (
            <li key={m.id} className={`${card} p-5 ${fresh.includes(m.id) ? 'border-l-4 border-l-red-600' : ''}`}>
              <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <strong className="text-sm text-slate-900 dark:text-white">CICEXF</strong>
                <span>{new Date(m.at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                {fresh.includes(m.id) && <span className="rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-800 dark:bg-red-950/60 dark:text-red-300">Nouveau</span>}
              </p>
              <ul className="mt-1 text-sm font-bold text-brand-blue dark:text-sky-300">{m.courseIds.map((id) => <li key={id}>{m.courseIds.length > 1 ? '• ' : ''}{metaOf(id)?.title || 'Formation'}</li>)}</ul>
              <p className="mt-2 whitespace-pre-line break-words text-slate-800 dark:text-slate-200">{m.text}</p>
            </li>
          ))}
        </ul>
      )}
      <button onClick={() => go('espace')} className={`${ghost} mt-5`}><GraduationCap className="w-4 h-4" />Mon espace e-learning</button>
    </section>
  );
}

const draftWhere = (meta: CourseMeta | undefined, d: Draft) => {
  const step = meta?.steps.find((s) => s.id === d.stepId);
  if (!step) return '';
  const answered = (Object.values(d.answers) as number[][][]).reduce<number>((n, m) => n + m.reduce<number>((a, arr) => a + (arr ? arr.filter((v) => v !== undefined && v !== null).length : 0), 0), 0);
  const mod = step.kind !== 'chapitre' ? '' : ` · module ${d.mi + 1}/${step.modules}`;
  return `${step.title.split(' : ')[0]}${mod} · ${answered} question${answered > 1 ? 's' : ''} répondue${answered > 1 ? 's' : ''}`;
};
const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

// ---------------------------------------------------------------------------
// Certifications open for registration
// ---------------------------------------------------------------------------
function CertificationsView({ metas, noteOf, isEnrolled, isBlocked, blockedTag, go }: { metas: CourseMeta[]; noteOf?: (id: string) => string | undefined; isEnrolled: (id: string) => boolean; isBlocked: (id: string) => boolean; blockedTag: (id: string) => ReactNode; go: (h: string) => void }) {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">S'inscrire à une certification</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">Choisissez la certification que vous voulez suivre. L'inscription est gratuite et se fait en une confirmation.</p>
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {!metas.length && <NoOpenCourse />}
        {metas.map((c) => (
          <CourseCard key={c.id} meta={c} note={noteOf?.(c.id)}>
            {isBlocked(c.id) ? <div className="mt-4">{blockedTag(c.id)}</div> : isEnrolled(c.id)
              ? <button onClick={() => go(`parcours/${c.id}`)} className={`${ghost} mt-4`}><CheckCircle2 className="w-4 h-4" />Déjà inscrit : continuer</button>
              : <button onClick={() => go(`inscrire/${c.id}`)} className={`${primary} mt-4`}><ClipboardCheck className="w-4 h-4" />S'inscrire</button>}
          </CourseCard>
        ))}
        {COMING_SOON.map((t) => <SoonCard key={t} title={t} />)}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Registration form: a summary of the certification and a simple confirmation
// ---------------------------------------------------------------------------
function EnrollView({ api, meta, profile, go, onEnrolled }: {
  api: ElearningApi; meta: CourseMeta; profile: LearnerProfile; go: (h: string) => void; onEnrolled: (e: Enrollment) => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const st = meta.stats;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmed) return setError('Cochez la case pour confirmer votre inscription.');
    setBusy(true); setError('');
    try {
      onEnrolled(await api.enroll(meta.id));
    } catch (err) {
      setError(learnerErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${card} max-w-3xl mx-auto p-6 sm:p-8 overflow-hidden`}>
      <Illustration id={meta.id} bleed="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-6" ratio="aspect-[16/6]" />
      <p className="text-xs font-extrabold tracking-widest uppercase text-brand-emerald">Inscription à une certification</p>
      <h1 className="mt-1 text-2xl font-extrabold text-brand-blue dark:text-sky-300">{meta.title}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{meta.summary}</p>

      <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
        <li className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2.5"><BookOpen className="w-4 h-4 text-brand-blue shrink-0" />{st.parts > 1 ? `${st.parts} parties · ` : ''}{st.chapters} chapitres · {st.modules} modules</li>
        <li className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2.5"><ClipboardCheck className="w-4 h-4 text-brand-blue shrink-0" />{st.tests
          ? `${st.modules} quiz de module, ${st.tests} tests de chapitre, ${st.exams - 1} examens de partie et l'examen final`
          : `${st.quizzes} quiz et ${st.exams > 1 ? `${st.exams} examens` : 'un examen final'}`}</li>
        <li className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2.5"><Clock className="w-4 h-4 text-brand-blue shrink-0" />{meta.hours} heures environ, à votre rythme</li>
        <li className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2.5"><Award className="w-4 h-4 text-brand-blue shrink-0" />{st.tests ? `Certificat de réussite : ${PASS} % exigés à chaque module, chapitre et partie` : `Certificat de réussite dès ${PASS} % à chaque étape`}</li>
      </ul>

      <div className="mt-5 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
        <p className="text-xs font-extrabold tracking-wide uppercase text-slate-500">Apprenant</p>
        <p className="mt-1 font-extrabold text-slate-900 dark:text-white">{profile.prenom} {profile.nom.toLocaleUpperCase('fr-FR')}</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">{profile.email} · {profile.telephone}</p>
        <p className="mt-1 text-xs text-slate-500">Ces informations figureront sur votre certificat. <button type="button" onClick={() => go('profil')} className="underline font-bold">Les modifier</button></p>
      </div>

      <label className="mt-5 flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
        <span>Je confirme mon inscription gratuite à la certification « {meta.certTitle} ».</span>
      </label>
      <p className="mt-3 min-h-[1.25rem] text-sm font-bold text-brand-emerald" role="alert">{error}</p>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className={primary}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}Confirmer mon inscription</button>
        <button type="button" onClick={() => go('certifications')} className="text-sm font-bold text-slate-600 dark:text-slate-300 underline">Choisir une autre certification</button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Personal training space: only the certifications the learner registered for
// ---------------------------------------------------------------------------
function EspaceView({ unread, api, metas, statusOf, isBlocked, blockedTag, enrollments, progressOf, draftOf, profile, go, onCertificate }: {
  unread: number; api: ElearningApi; metas: CourseMeta[]; statusOf: (id: string) => CourseStatus; isBlocked: (id: string) => boolean; blockedTag: (id: string) => ReactNode; enrollments: Record<string, Enrollment>; progressOf: (id: string) => Progress; draftOf: (id: string) => Draft | null;
  profile: LearnerProfile; go: (h: string) => void; onCertificate: (courseId: string, number: string) => void;
}) {
  const [certs, setCerts] = useState<Record<string, Certificate | null>>({});
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const rows = metas.map((c) => {
    const p = progressOf(c.id), d = draftOf(c.id);
    const done = c.steps.filter((s) => stepCleared(p, s.id, passOf(c))).length;
    const finished = stepCleared(p, 'FINAL', passOf(c));
    const current = c.steps.find((s) => !stepCleared(p, s.id, passOf(c)));
    return { c, p, d, done, finished, current, pct: Math.round((done / c.steps.length) * 100) };
  });
  const inProgress = rows.filter((r) => !r.finished);
  const finished = rows.filter((r) => r.finished);
  const certCount = finished.filter((r) => r.p.certificate).length;

  const numbers = finished.map((r) => r.p.certificate).filter(Boolean).join(',');
  useEffect(() => {
    finished.forEach((r) => {
      if (r.p.certificate && certs[r.c.id] === undefined) {
        api.verifyCertificate(r.p.certificate).then((c) => setCerts((m) => ({ ...m, [r.c.id]: c }))).catch(() => {});
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numbers]);

  const download = async (courseId: string) => {
    setBusy(courseId); setError('');
    try {
      const cert = certs[courseId] || await api.issueCertificate(courseId);
      setCerts((m) => ({ ...m, [courseId]: cert }));
      onCertificate(courseId, cert.number);
      const { downloadCertificate } = await import('../../lib/certificatePdf');
      await downloadCertificate(cert);
    } catch (e) {
      setError(learnerErrorMessage(e));
    } finally {
      setBusy('');
    }
  };
  const heading = 'flex items-center gap-2 mt-7 mb-3 text-lg font-extrabold text-slate-900 dark:text-white';

  return (
    <>
      <section className="rounded-3xl p-5 sm:p-7 text-white bg-gradient-to-r from-[#001B38] via-brand-blue to-brand-blue-light">
        <p className="text-xs font-extrabold tracking-[.18em] uppercase text-amber-300">Mon espace e-learning</p>
        <h1 className="mt-1 text-2xl font-extrabold text-white">Bonjour {profile.prenom} !</h1>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-white/15 px-3 py-1 font-bold">{inProgress.length} formation{inProgress.length > 1 ? 's' : ''} en cours</span>
          <span className="rounded-full bg-white/15 px-3 py-1 font-bold">{finished.length} terminée{finished.length > 1 ? 's' : ''}</span>
          <span className="rounded-full bg-white/15 px-3 py-1 font-bold">{certCount} certificat{certCount > 1 ? 's' : ''}</span>
        </div>
      </section>

      {unread > 0 && (
        <button onClick={() => go('messages')} className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-left font-bold text-red-900 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200 cursor-pointer">
          <Mail className="w-6 h-6 shrink-0" />{unread > 1 ? `Vous avez ${unread} nouveaux messages du CICEXF.` : 'Vous avez un nouveau message du CICEXF.'}<span className="ml-auto shrink-0 underline">Lire</span>
        </button>
      )}

      {!rows.length && (
        <div className={`${card} mt-5 p-6 text-center`}>
          <ClipboardCheck className="w-10 h-10 mx-auto text-brand-blue dark:text-sky-300" />
          <p className="mt-2 font-extrabold text-slate-900 dark:text-white">Vous n'êtes inscrit à aucune certification pour le moment.</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Choisissez une certification et confirmez votre inscription pour commencer.</p>
          <button onClick={() => go('certifications')} className={`${primary} mt-4`}><ClipboardCheck className="w-4 h-4" />S'inscrire à une certification</button>
        </div>
      )}

      {inProgress.length > 0 && <h2 className={heading}><Play className="w-5 h-5 text-brand-emerald" />Mes formations en cours</h2>}
      <div className="grid gap-4">
        {inProgress.map(({ c, d, done, pct, current }) => (
          <div key={c.id} className={`${card} p-5 overflow-hidden`}>
            <Illustration id={c.id} bleed="-mx-5 -mt-5 mb-4" ratio="aspect-[16/5]" />
            <span className="text-[11px] font-extrabold tracking-wider uppercase text-brand-blue dark:text-sky-300">{c.domain}</span>
            <h3 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">{c.title}</h3>
            {isBlocked(c.id) ? <div className="mt-2">{blockedTag(c.id)}</div> : statusOf(c.id) !== 'open' && <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-900 px-2.5 py-1 text-xs font-bold"><PauseCircle className="w-3.5 h-3.5" />Momentanément fermée : votre progression est conservée</p>}
            {enrollments[c.id]?.enrolledAt && <p className="text-xs text-slate-500">Inscrit le {fmtDate(enrollments[c.id].enrolledAt)}</p>}
            <div className="mt-3 flex items-center gap-3">
              <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><i className="block h-full bg-amber-400" style={{ width: `${pct}%` }} /></div>
              <strong className="text-sm text-brand-blue dark:text-sky-300">{pct} %</strong>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{done} étape{done > 1 ? 's' : ''} validée{done > 1 ? 's' : ''} sur {c.steps.length}{current ? ` · prochaine étape : ${current.title}` : ''}</p>
            {d && !isBlocked(c.id) && <p className="mt-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 px-3 py-2 text-sm text-slate-800 dark:text-slate-200"><strong>Reprise enregistrée :</strong> {draftWhere(c, d)}</p>}
            <div className="mt-4 flex flex-wrap gap-3">
              {isBlocked(c.id) ? <button onClick={() => go(`parcours/${c.id}`)} className={ghost}>En savoir plus</button> : <><button disabled={statusOf(c.id) !== 'open'} onClick={() => go(d ? `etape/${c.id}/${d.stepId}` : current ? `etape/${c.id}/${current.id}` : `parcours/${c.id}`)} className={primary}><Play className="w-4 h-4" />{d ? 'Reprendre là où je me suis arrêté' : done ? 'Continuer' : 'Commencer'}</button>
              <button onClick={() => go(`parcours/${c.id}`)} className={ghost}>Voir le parcours</button></>}
            </div>
          </div>
        ))}
      </div>

      {finished.length > 0 && <h2 className={heading}><Award className="w-5 h-5 text-amber-500" />Mes formations terminées et mes certificats</h2>}
      {error && <p className="mb-3 font-bold text-brand-emerald">{error}</p>}
      <div className="grid gap-4">
        {finished.map(({ c, p }) => {
          const cert = certs[c.id];
          return (
            <div key={c.id} className={`${card} p-5 border-l-4 border-l-emerald-600`}>
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold tracking-wider uppercase text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="w-3.5 h-3.5" />Terminée{p.finishedAt ? ` le ${fmtDate(p.finishedAt)}` : ''}</span>
              <h3 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">{c.certTitle}</h3>
              <dl className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3"><dt className="text-slate-500">N° du certificat</dt><dd className="font-extrabold text-slate-900 dark:text-white">{p.certificate || 'À obtenir'}</dd></div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3"><dt className="text-slate-500">Résultat moyen</dt><dd className="font-extrabold text-slate-900 dark:text-white">{cert ? noteText(cert.average) : p.certificate ? '…' : '—'}</dd></div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3"><dt className="text-slate-500">Délivré le</dt><dd className="font-extrabold text-slate-900 dark:text-white">{cert ? fmtDate(cert.issuedAt) : p.certificate ? '…' : '—'}</dd></div>
              </dl>
              {isBlocked(c.id) && <div className="mt-4">{blockedTag(c.id)}</div>}
              <div className="mt-4 flex flex-wrap gap-3">
                {(p.certificate || !isBlocked(c.id)) && <button onClick={() => download(c.id)} disabled={busy === c.id} className={primary}>
                  {busy === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}{p.certificate ? 'Télécharger mon certificat (PDF)' : 'Obtenir mon certificat'}
                </button>}
                {p.certificate && <button onClick={() => go(`verifier/${p.certificate}`)} className={ghost}><ShieldCheck className="w-4 h-4" />Vérifier</button>}
                {!isBlocked(c.id) && <button onClick={() => go(`parcours/${c.id}`)} className={ghost}>Revoir le parcours</button>}
              </div>
            </div>
          );
        })}
      </div>

      {rows.length > 0 && (
        <div className={`${card} mt-7 p-5 flex flex-wrap items-center gap-4`}>
          <ClipboardCheck className="w-7 h-7 text-brand-blue dark:text-sky-300 shrink-0" />
          <p className="flex-1 min-w-[200px] text-sm text-slate-600 dark:text-slate-400"><strong className="text-slate-900 dark:text-white">Une autre certification vous intéresse ?</strong> Inscrivez-vous en une confirmation : elle apparaîtra ici.</p>
          <button onClick={() => go('certifications')} className={ghost}>S'inscrire à une certification</button>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Learner path (full width, compact)
// ---------------------------------------------------------------------------
function PathView({ course, meta, progress, draft, go, notice, locked, reviewer }: {
  course: Course; meta: CourseMeta; progress: Progress; draft: Draft | null; go: (h: string) => void; notice?: string; locked?: boolean; reviewer?: boolean;
}) {
  const pass = passOf(course);
  const passed = (id: string) => stepCleared(progress, id, pass);
  const isOpen = (i: number) => !locked && (reviewer || course.steps.slice(0, i).every((s) => passed(s.id)));
  const done = course.steps.filter((s) => passed(s.id)).length;
  const pct = Math.round((done / course.steps.length) * 100);

  const subtitle = (s: CourseStep) => {
    const n = stepQuestionCount(course, s);
    if (s.kind === 'module') return `Texte de cours et quiz de ${n} questions · ${PASS} % requis`;
    if (s.kind === 'test') return `Test de chapitre · ${n} questions · ${PASS} % requis`;
    if (isExam(s)) return pass === 0 ? `Quiz de ${n} questions · sans seuil · bonnes réponses affichées après l'envoi` : `${n} questions · ${PASS} % requis`;
    return `${s.modules.length} modules · ${s.modules.reduce((k, m) => k + course.modules[m.id].quizzes.length, 0)} quiz · ${PASS} % requis`;
  };

  const block = (s: CourseStep, i: number, inset = false) => {
    const open = isOpen(i), ok = passed(s.id), sc = progress.scores[s.id];
    const resuming = open && draft?.stepId === s.id;
    const target = `etape/${course.id}/${s.id}`;
    const exam = s.kind === 'examen' || s.kind === 'final';
    const tint = exam ? 'bg-amber-50/60 dark:bg-amber-950/20' : s.kind === 'test' ? 'bg-sky-50/60 dark:bg-sky-950/20' : '';
    return (
      <div key={s.id} className={`px-4 sm:px-5 ${inset ? 'py-3' : 'py-4'} border-t border-slate-200 dark:border-slate-800 ${tint}`}>
        <div className={`flex flex-wrap items-center gap-3 ${inset ? 'sm:pl-6' : ''} ${open ? 'cursor-pointer' : ''}`} onClick={open ? () => go(target) : undefined}>
          <span className={`shrink-0 ${inset ? 'w-8 h-8' : 'w-9 h-9'} rounded-full flex items-center justify-center ${ok ? 'bg-emerald-100 text-emerald-700' : open ? 'bg-brand-emerald text-white' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
            {ok ? <CheckCircle2 className="w-5 h-5" /> : open ? <Play className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          </span>
          <div className="flex-1 min-w-[190px]">
            <strong className={`block ${inset ? 'text-[15px] sm:text-base' : 'text-base sm:text-lg'} leading-snug ${open ? 'text-brand-blue dark:text-sky-300' : 'text-slate-400'}`}>{s.title}</strong>
            <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{subtitle(s)}</span>
            {resuming && <span className="block mt-0.5 text-xs sm:text-sm font-bold text-brand-emerald">En cours : {draftWhere(meta, draft!)}</span>}
          </div>
          {sc !== undefined && <span className={`text-sm font-extrabold ${sc >= pass ? 'text-emerald-700 dark:text-emerald-400' : 'text-brand-emerald'}`}>{sc} %</span>}
          {open && (
            <button onClick={(e) => { e.stopPropagation(); go(target); }}
              className={`ml-12 sm:ml-0 inline-flex items-center justify-center rounded-xl px-4 py-2 font-extrabold text-sm transition-colors ${ok && !resuming ? 'border-2 border-brand-blue text-brand-blue dark:border-sky-300 dark:text-sky-300 hover:bg-brand-blue hover:text-white' : 'bg-brand-emerald hover:bg-brand-emerald-dark text-white'}`}>
              {resuming ? 'Reprendre' : ok ? 'Revoir' : sc !== undefined ? 'Recommencer' : 'Commencer'}
            </button>
          )}
        </div>
        {s.kind === 'chapitre' && (
          <ul className={`mt-2 ml-12 space-y-0.5 text-sm ${open ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400'}`}>
            {s.modules.map((m) => <li key={m.id}><span className="text-amber-500">▸ </span>{m.title} · {m.minutes} min</li>)}
          </ul>
        )}
      </div>
    );
  };

  // Courses structured module by module: each chapter is a group of modules followed by its test
  const chapterGroup = (c: { id: string; title: string }) => {
    const items = course.steps.map((s, i) => ({ s, i })).filter(({ s }) => s.chapter === c.id);
    const cleared = items.filter(({ s }) => passed(s.id)).length;
    return (
      <div key={c.id}>
        <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <BookOpen className="w-4 h-4 text-brand-blue dark:text-sky-300" />
          <strong className="flex-1 text-sm sm:text-base text-slate-900 dark:text-white">{c.title}</strong>
          <span className="text-xs font-bold text-slate-500">{cleared}/{items.length} validés</span>
        </div>
        {items.map(({ s, i }) => block(s, i, true))}
      </div>
    );
  };

  const finalStep = course.steps[course.steps.length - 1];

  return (
    <>
      <div className={`${card} p-5 mb-5 flex flex-wrap items-center gap-4`}>
        <img src={illustrationOf(course.id)} alt="" className="w-full sm:w-44 aspect-[16/7] rounded-2xl object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        <div className="flex-1 min-w-[220px]">
          <span className="text-[11px] font-extrabold tracking-wider uppercase text-brand-blue dark:text-sky-300">{course.domain}</span>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">{course.title}</h1>
          <div className="mt-2 flex items-center gap-3 max-w-md">
            <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><i className="block h-full bg-amber-400" style={{ width: `${pct}%` }} /></div>
            <span className="text-sm text-slate-500 whitespace-nowrap">{done}/{course.steps.length} étapes</span>
          </div>
        </div>
        {passed('FINAL') && <button onClick={() => go(`certificat/${course.id}`)} className={primary}><Award className="w-4 h-4" />Mon certificat</button>}
      </div>

      {pass === 0 && (
        <p className="mb-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border-l-4 border-brand-blue px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
          <strong>Comment se compose votre note :</strong> trois quiz de questions générales sur ce qui est vu au cours, sans seuil à atteindre ; les bonnes réponses s'affichent après l'envoi de chaque quiz.
          {hasPractice(course.id) && ` Les quiz comptent pour ${Math.round((1 - (PRACTICE_WEIGHTS[course.id] ?? 0)) * 100)} % de la note finale et les travaux pratiques pour ${Math.round((PRACTICE_WEIGHTS[course.id] ?? 0) * 100)} % ; la note des travaux pratiques doit atteindre ${PRACTICE_PASS} % pour obtenir le certificat.`}
        </p>
      )}
      {course.chapters && (
        <p className="mb-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border-l-4 border-brand-blue px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
          <strong>Progression contrôlée :</strong> chaque module se valide avec {PASS} % au moins pour ouvrir le suivant ; chaque chapitre se termine par un test et chaque partie par un examen, à réussir avec {PASS} % au moins. L'examen final de certification compte {stepQuestionCount(course, finalStep)} questions.
        </p>
      )}
      {progress.simulation && !reviewer && (
        <p className="mb-4 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border-l-4 border-violet-500 px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
          <strong>Mode simulation :</strong> chaque étape se débloque dès qu'elle a été passée, même sous {PASS} %. Le certificat délivré est un spécimen de démonstration, sans valeur officielle.
        </p>
      )}
      {notice && <p className="mb-4 rounded-2xl bg-amber-50 border-l-4 border-amber-400 px-4 py-3 text-sm font-bold text-slate-800">{notice}</p>}
      {course.parts.map((p) => (
        <div key={p.id} className={`${card} mb-4 overflow-hidden`}>
          <h2 className="px-4 sm:px-5 py-3 text-base sm:text-lg text-white font-extrabold bg-gradient-to-r from-brand-blue to-brand-blue-light">{p.title}</h2>
          {course.chapters ? (
            <>
              {course.chapters.filter((c) => c.part === p.id).map(chapterGroup)}
              {course.steps.map((s, i) => (s.part === p.id && s.kind === 'examen' ? block(s, i) : null))}
            </>
          ) : course.steps.map((s, i) => (s.part === p.id ? block(s, i) : null))}
          {p.sources && p.sources.length > 0 && (
            <details className="group border-t border-slate-200 dark:border-slate-800">
              <summary className="flex items-center gap-2 px-4 sm:px-5 py-3 cursor-pointer text-sm font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <Library className="w-4 h-4 text-brand-blue dark:text-sky-300" />Sources consultées pour cette partie ({p.sources.length})
                <ChevronDown className="ml-auto w-4 h-4 transition-transform group-open:rotate-180" />
              </summary>
              <ol className="list-decimal pl-10 pr-5 pb-4 space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {p.sources.map((src) => <li key={src}>{src}</li>)}
              </ol>
            </details>
          )}
        </div>
      ))}
      {hasPractice(course.id) && !locked && (
        <div className={`${card} mb-4 p-5 flex flex-wrap items-center gap-4 border-l-4 border-l-[#C9933F]`}>
          <ClipboardList className="w-8 h-8 text-[#C9933F] shrink-0" />
          <div className="flex-1 min-w-[220px]">
            <strong className="block text-base sm:text-lg text-brand-blue dark:text-sky-300">Travaux pratiques sur le projet PGC-Vie</strong>
            <span className="text-sm text-slate-600 dark:text-slate-400">Dossier du projet (TDR et offre financière), tableaux à remplir et rédactions corrigés directement sur le site. Accessibles à tout moment, ils comptent pour {Math.round((PRACTICE_WEIGHTS[course.id] ?? 0) * 100)} % de la note du certificat : tous les exercices doivent être validés, avec une note d'au moins {PRACTICE_PASS} %.</span>
          </div>
          <button onClick={() => go(`pratique/${course.id}`)} className={primary}>Ouvrir les travaux pratiques</button>
        </div>
      )}
      {course.glossary && course.glossary.length > 0 && (
        <details className={`${card} group overflow-hidden`}>
          <summary className="flex items-center gap-2 px-4 sm:px-5 py-3 cursor-pointer text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60">
            <BookOpen className="w-4 h-4 text-brand-blue dark:text-sky-300" />Sigles et abréviations de la formation ({course.glossary.length})
            <ChevronDown className="ml-auto w-4 h-4 transition-transform group-open:rotate-180" />
          </summary>
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 px-4 sm:px-5 pb-4 text-xs sm:text-sm">
            {course.glossary.map((g) => (
              <div key={g.s} className="flex gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                <dt className="font-extrabold text-brand-blue dark:text-sky-300 shrink-0 min-w-[3.5rem]">{g.s}</dt>
                <dd className="text-slate-600 dark:text-slate-400">{g.d}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <div className={`${card} overflow-hidden`}>
        <h2 className="px-4 sm:px-5 py-3 text-base sm:text-lg text-white font-extrabold bg-gradient-to-r from-brand-emerald to-brand-emerald-light">Certification</h2>
        {block(finalStep, course.steps.length - 1)}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Certificate
// ---------------------------------------------------------------------------
function CertificateView({ api, course, profile, progress, onProgress, go }: {
  api: ElearningApi; course: Course; profile: LearnerProfile; progress: Progress; onProgress: (p: Progress) => void; go: (h: string) => void;
}) {
  const [cert, setCert] = useState<Certificate | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.issueCertificate(course.id)
      .then((c) => {
        if (cancelled) return;
        setCert(c);
        if (progress.certificate !== c.number) onProgress({ ...progress, certificate: c.number });
      })
      .catch((e) => !cancelled && setError(learnerErrorMessage(e)));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, course.id]);

  const download = async () => {
    if (!cert) return;
    setBusy(true);
    try {
      const { downloadCertificate } = await import('../../lib/certificatePdf');
      await downloadCertificate(cert);
    } catch {
      setError('Le PDF n\'a pas pu être créé. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className={`${card} p-7 text-center`}>
        <Award className="w-12 h-12 mx-auto text-amber-500" />
        <h2 className="mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">{error && /travaux pratiques/.test(error) ? `Encore une étape, ${profile.prenom} !` : `Félicitations, ${profile.prenom} !`}</h2>
        {!cert && !error && <p className="mt-4 inline-flex items-center gap-2 text-slate-500"><Loader2 className="w-4 h-4 animate-spin" />Préparation de votre certificat…</p>}
        {error && <p className="mt-4 font-bold text-brand-emerald">{error}</p>}
        {error && /travaux pratiques/.test(error) && hasPractice(course.id) && (
          <button onClick={() => go(`pratique/${course.id}`)} className={`${primary} mt-4`}><ClipboardList className="w-4 h-4" />Ouvrir les travaux pratiques</button>
        )}
        {cert && (
          <>
            {cert.simulation
              ? <p className="mt-2 rounded-xl bg-violet-50 dark:bg-violet-950/40 px-3 py-2 text-violet-800 dark:text-violet-300 font-bold">Mode simulation : voici un certificat spécimen (moyenne {cert.average} %), sans valeur officielle, pour voir comment il est délivré.</p>
              : <p className="mt-2 text-slate-600 dark:text-slate-300">Vous avez validé toutes les étapes avec une note finale de {cert.average} %. Votre certificat est prêt.</p>}
            {cert.practiceAverage !== undefined && cert.quizAverage !== undefined && cert.practiceWeight !== undefined && (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Note finale {cert.average} % = quiz et examens {cert.quizAverage} % (pour {Math.round((1 - cert.practiceWeight) * 100)} %) + travaux pratiques {cert.practiceAverage} % (pour {Math.round(cert.practiceWeight * 100)} %).
              </p>
            )}
            <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left text-sm">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800 p-4"><dt className="text-slate-500">Titulaire</dt><dd className="font-extrabold text-slate-900 dark:text-white">{`${cert.lastName} ${cert.firstName}`.toLocaleUpperCase('fr-FR')}</dd></div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800 p-4"><dt className="text-slate-500">Numéro</dt><dd className="font-extrabold text-slate-900 dark:text-white">{cert.number}</dd></div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800 p-4 sm:col-span-2"><dt className="text-slate-500">Certification</dt><dd className="font-extrabold text-slate-900 dark:text-white">{cert.courseTitle}</dd></div>
            </dl>
            <button onClick={download} disabled={busy} className={`${primary} mt-6`}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Télécharger mon certificat (PDF)
            </button>
            <p className="mt-4 text-xs text-slate-500">
              Toute personne peut vérifier ce certificat sur www.cicexf.com/e-learning, rubrique « Vérifier un certificat », avec le numéro {cert.number}.
            </p>
          </>
        )}
      </div>
      <p className="mt-4 text-center"><button onClick={() => go(`parcours/${course.id}`)} className="text-sm font-bold underline text-slate-600 dark:text-slate-300">Retour au parcours</button></p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Public verification
// ---------------------------------------------------------------------------
function VerifyView({ api, initial, onBack }: { api: ElearningApi; initial: string; onBack: () => void }) {
  const [number, setNumber] = useState(initial);
  const [state, setState] = useState<{ status: 'idle' | 'busy' | 'found' | 'missing' | 'error'; cert?: Certificate }>({ status: 'idle' });

  const check = useCallback(async (n: string) => {
    const clean = n.trim().toUpperCase();
    if (!CERTIFICATE_RE.test(clean)) return setState({ status: 'missing' });
    setState({ status: 'busy' });
    try {
      const cert = await api.verifyCertificate(clean);
      setState(cert ? { status: 'found', cert } : { status: 'missing' });
    } catch {
      setState({ status: 'error' });
    }
  }, [api]);
  useEffect(() => { if (initial) check(initial); }, [initial, check]);

  const submit = (e: FormEvent) => { e.preventDefault(); check(number); };
  const date = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Abidjan' }).replace(/^1 /, '1er ');

  return (
    <div className={`${card} max-w-2xl mx-auto p-6 sm:p-8`}>
      <div className="flex items-center gap-3">
        <BadgeCheck className="w-8 h-8 text-brand-blue dark:text-sky-300" />
        <h2 className="text-2xl font-extrabold text-brand-blue dark:text-sky-300">Vérifier un certificat</h2>
      </div>
      <p className="mt-2 text-slate-600 dark:text-slate-400">Saisissez le numéro inscrit en bas à gauche du certificat, par exemple {CERTIFICATE_EXAMPLE}.</p>
      <form onSubmit={submit} className="mt-5 flex flex-col sm:flex-row gap-3">
        <input value={number} onChange={(e) => setNumber(e.target.value)} placeholder={CERTIFICATE_EXAMPLE} aria-label="Numéro du certificat"
          className="flex-1 rounded-xl border-[1.5px] border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 uppercase tracking-wide text-slate-900 dark:text-white" />
        <button type="submit" disabled={state.status === 'busy'} className={primary}>{state.status === 'busy' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}Vérifier</button>
      </form>
      {state.status === 'found' && state.cert && (
        <div className="mt-6 rounded-2xl bg-brand-blue/[0.05] dark:bg-sky-950/40 border border-brand-blue/15 dark:border-sky-900 border-l-4 border-l-brand-blue dark:border-l-sky-400 p-5">
          {/* Colours of CICEXF: navy blue, burgundy and the gold of the certificate (no green) */}
          <p className="inline-flex items-center gap-2 text-lg font-extrabold text-brand-blue dark:text-sky-300"><CheckCircle2 className="w-6 h-6 text-[#C9933F]" />{state.cert.simulation ? 'Spécimen de démonstration (simulation), sans valeur officielle' : 'Certificat authentique'}</p>
          <p className="mt-3 leading-relaxed text-slate-800 dark:text-slate-200">
            Délivré à <strong>{`${state.cert.lastName} ${state.cert.firstName}`.toLocaleUpperCase('fr-FR')}</strong> pour la formation
            « <strong>{state.cert.courseTitle}</strong> », le {date(state.cert.issuedAt)}.
          </p>
          {Number.isFinite(state.cert.average) && (
            <p className="mt-2 text-slate-800 dark:text-slate-200">Résultat obtenu : <strong>{Math.round(state.cert.average)} %</strong></p>
          )}
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Formation suivie du {date(state.cert.startedAt)} au {date(state.cert.finishedAt)}</p>
          <p className="mt-1 text-sm font-bold text-brand-emerald dark:text-[#E9A091]">N° {state.cert.number}</p>
        </div>
      )}
      {state.status === 'missing' && <p className="mt-6 rounded-2xl bg-brand-emerald/[0.06] dark:bg-[#8A2E1C]/20 border-l-4 border-brand-emerald p-4 font-bold text-brand-emerald">Aucun certificat ne correspond à ce numéro. Vérifiez la saisie.</p>}
      {state.status === 'error' && <p className="mt-6 font-bold text-brand-emerald">Vérification impossible pour le moment. Réessayez.</p>}
      <p className="mt-6"><button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-bold underline text-slate-600 dark:text-slate-300"><BookOpen className="w-4 h-4" />Découvrir l'e-learning CICEXF</button></p>
    </div>
  );
}
