// Single source of truth for the three portals. Route paths are kept identical
// to the original app so existing links and bookmarks keep working.
export const ROLES = {
  student: {
    key: "student",
    label: "Student",
    portalName: "Student portal",
    home: "/student",
    signIn: "/slogin",
    register: "/sregister",
    reset: "/sreset",
    signInTitle: "Sign in to book office hours",
    signInIntro: "Find a teacher, pick a free slot and keep track of your requests.",
    registerTitle: "Create a student account",
    registerIntro: "You'll use this account to request consultations and see their status.",
    emailPlaceholder: "you@university.edu",
    namePlaceholder: "Your full name",
  },
  teacher: {
    key: "teacher",
    label: "Teacher",
    portalName: "Teacher portal",
    home: "/teacher",
    signIn: "/tlogin",
    register: "/tregister",
    reset: "/treset",
    signInTitle: "Sign in to your office hours",
    signInIntro: "Review incoming requests and publish the hours you're available.",
    registerTitle: "Create a teacher account",
    registerIntro:
      "A faculty admin approves teacher accounts and links them to your directory entry. Until then you'll see a waiting page.",
    emailPlaceholder: "name@university.edu",
    namePlaceholder: "Name as listed in the directory",
  },
  admin: {
    key: "admin",
    label: "Admin",
    portalName: "Faculty admin",
    home: "/page",
    signIn: "/login",
    register: null, // admin accounts are provisioned by the project owner
    reset: "/reset",
    signInTitle: "Faculty admin sign in",
    signInIntro: "Maintain the faculty directory students book from.",
    emailPlaceholder: "admin@university.edu",
    namePlaceholder: "Your full name",
  },
};

export const ROLE_ORDER = ["student", "teacher", "admin"];

export function homeForRole(role) {
  return ROLES[role]?.home || "/";
}
