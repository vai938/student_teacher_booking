import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { auth, db } from "./firebase";

/*
 * Roles are never read from anything the signed-in user can write:
 *   admin   – a document exists at admins/{uid} (created by the project owner)
 *   teacher – a document exists at teacherAccounts/{uid} (created by an admin)
 *   student – every other signed-in account
 * users/{uid} only holds profile details and the role the person asked for at
 * sign-up (`requestedRole`), which grants nothing by itself.
 */

/** Reads a doc, treating "not allowed to read it" the same as "doesn't exist". */
async function readOptional(ref) {
  try {
    const snap = await getDoc(ref);
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    if (err.code === "permission-denied") return null;
    throw err;
  }
}

async function readProfile(user) {
  const own = await readOptional(doc(db, "users", user.uid));
  if (own) return own;
  // Accounts created before profiles were keyed by uid.
  try {
    const snap = await getDocs(query(collection(db, "users"), where("uid", "==", user.uid), limit(1)));
    return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
  } catch (err) {
    if (err.code === "permission-denied") return null;
    throw err;
  }
}

/** Builds the session for a signed-in Firebase user. */
export async function resolveSession(user) {
  const [adminDoc, teacherAccount, profile] = await Promise.all([
    readOptional(doc(db, "admins", user.uid)),
    readOptional(doc(db, "teacherAccounts", user.uid)),
    readProfile(user),
  ]);

  const role = adminDoc ? "admin" : teacherAccount ? "teacher" : "student";
  // Legacy profiles stored the self-chosen role in `role`; treat it as a request only.
  const requestedRole = profile?.requestedRole || (profile?.role === "teacher" ? "teacher" : "student");

  return {
    user: { uid: user.uid, email: user.email || "", displayName: user.displayName || "" },
    role,
    teacherAccount,
    profile: {
      name: profile?.name || user.displayName || user.email?.split("@")[0] || "",
      requestedRole,
      hasProfile: Boolean(profile),
    },
  };
}

async function createProfile(user, { name, requestedRole, authProvider }) {
  await setDoc(doc(db, "users", user.uid), {
    uid: user.uid,
    name: (name || user.displayName || user.email?.split("@")[0] || "").trim().slice(0, 80),
    email: user.email || "",
    authProvider,
    requestedRole,
    createdAt: serverTimestamp(),
  });
}

/** Students can sign up from anywhere; the admin page never requests a role. */
function requestedRoleFor(portal) {
  return portal === "teacher" ? "teacher" : "student";
}

export async function signInWithEmail(email, password) {
  const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
  return resolveSession(user);
}

export async function signInWithGoogle(portal) {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } = await signInWithPopup(auth, provider);
  const existing = await readProfile(user);
  if (!existing && portal !== "admin") {
    await createProfile(user, { requestedRole: requestedRoleFor(portal), authProvider: "google" });
  }
  return resolveSession(user);
}

export async function registerWithEmail({ name, email, password, portal }) {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try {
    await updateProfile(user, { displayName: name.trim() });
  } catch (err) {
    console.warn("Could not set display name", err.code || err);
  }
  await createProfile(user, { name, requestedRole: requestedRoleFor(portal), authProvider: "local" });
  return resolveSession(user);
}

export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    // Don't reveal whether an account exists for this address.
    if (err.code === "auth/user-not-found") return;
    throw err;
  }
}

export function signOutUser() {
  return signOut(auth);
}

const MESSAGES = {
  "auth/invalid-credential": "That email and password don't match an account.",
  "auth/wrong-password": "That email and password don't match an account.",
  "auth/user-not-found": "That email and password don't match an account.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/missing-password": "Enter your password.",
  "auth/email-already-in-use": "An account already exists for this email. Sign in instead.",
  "auth/weak-password": "Use a password with at least 8 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes, then try again.",
  "auth/network-request-failed": "Couldn't reach the server. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.",
  "auth/unauthorized-domain": "Google sign-in isn't enabled for this domain yet.",
  "auth/operation-not-allowed": "This sign-in method isn't enabled for the project.",
  "auth/user-disabled": "This account has been disabled. Contact your faculty admin.",
  "permission-denied": "You don't have permission to do that.",
  unavailable: "The database is unreachable right now. Check your connection and try again.",
  "slot-taken": "Someone booked that slot a moment ago. Pick another time.",
};

/** Turns an error into a sentence that tells the user what to do next. */
export function describeError(err, fallback = "Something went wrong. Try again.") {
  if (!err) return fallback;
  if (err.name === "ValidationError") return err.message;
  return MESSAGES[err.code] || fallback;
}

/** Popup dismissals aren't errors worth showing. */
export function isPopupDismissal(err) {
  return err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request";
}
