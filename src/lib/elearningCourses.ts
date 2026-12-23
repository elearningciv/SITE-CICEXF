// Administration: opening status of the e-learning certifications (collection elearning_courses).
// A course with no document keeps its default status (open for a new course). Closing is reversible;
// deleting is final (the Firestore rules refuse any change once a course is deleted).
// Also: access of one learner to one certification, blocked or restored through the `elearning` function.
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { CourseStatus } from '../data/elearning';
import { ELEARNING_API_URL } from './elearningApi';

export function useCourseStatuses() {
  const [statuses, setStatuses] = useState<Record<string, CourseStatus>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => onSnapshot(collection(db, 'elearning_courses'), (snap) => {
    setStatuses(Object.fromEntries(snap.docs.map((d) => [d.id, d.data().status as CourseStatus])));
    setLoading(false);
  }, (e) => {
    console.error('Statut des certifications :', e);
    setError("Impossible de lire l'état des certifications.");
    setLoading(false);
  }), []);
  return { statuses, loading, error };
}

export const setCourseStatus = (courseId: string, status: CourseStatus) =>
  setDoc(doc(db, 'elearning_courses', courseId), { status, updatedAt: serverTimestamp() });

/** Access of a learner to a certification, and the messages the administrator sent about it */
export interface LearnerAccess { blocked: boolean; blockedAt: Date | null; messages: { id: string; text: string; at: Date }[]; readAt: Date | null }
export const MESSAGE_MAX = 2000;

/** Blocks or restores the access of a learner to a certification (the progress is kept) and/or writes to the learner's inbox, or deletes one of its messages */
export async function setLearnerAccess(uid: string, courseId: string, change: { blocked?: boolean; message?: string; deleteMessage?: string }): Promise<LearnerAccess> {
  const { auth } = await import('../firebaseAuth');
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Connexion administrateur requise. Reconnectez-vous, puis réessayez.');
  const res = await fetch(ELEARNING_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'block', uid, courseId, ...change })
  }).catch(() => { throw new Error('Connexion réseau indisponible. Vérifiez votre accès Internet.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Opération impossible pour le moment. Réessayez.');
  return {
    blocked: !!data.blocked,
    blockedAt: data.blockedAt ? new Date(data.blockedAt) : null,
    messages: (data.messages || []).map((m: { id: string; text: string; at: string }) => ({ ...m, at: new Date(m.at) })),
    readAt: data.messagesReadAt ? new Date(data.messagesReadAt) : null
  };
}
