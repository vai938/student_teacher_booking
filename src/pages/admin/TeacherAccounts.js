import { useState } from "react";
import { ConfirmDialog } from "../../components/Dialog";
import Monogram from "../../components/Monogram";
import { EmptyState, ErrorState, ListSkeleton } from "../../components/States";
import { useSession } from "../../context/SessionContext";
import { useData } from "../../data/DataContext";
import { useAction } from "../../hooks/useAction";

const norm = (s) => (s || "").trim().toLowerCase();

/** Suggests the directory entry for an applicant: same email first, then same name. */
function suggestEntry(applicant, entries) {
  return (
    entries.find((e) => e.email && norm(e.email) === norm(applicant.email)) ||
    entries.find((e) => norm(e.name) === norm(applicant.name)) ||
    null
  );
}

export default function TeacherAccounts({ faculty, accounts, applicants, waiting }) {
  const session = useSession();
  const adapter = useData();
  const approve = useAction();
  const revoke = useAction();
  const [choice, setChoice] = useState({}); // uid -> directory id
  const [revoking, setRevoking] = useState(null);

  const loading = faculty.loading || accounts.loading || applicants.loading;
  const error = faculty.error || accounts.error || applicants.error;
  if (loading) return <ListSkeleton rows={3} label="Loading teacher accounts" />;
  if (error) {
    return (
      <ErrorState
        title="Teacher accounts didn't load"
        error={error}
        onRetry={() => [faculty, accounts, applicants].forEach((x) => x.error && x.retry())}
      />
    );
  }

  const linkedIds = new Set(accounts.data.map((a) => a.directoryId));
  const unlinked = faculty.data
    .filter((f) => !linkedIds.has(f.id))
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const entryById = Object.fromEntries(faculty.data.map((f) => [f.id, f]));

  return (
    <div className="queue">
      <section className="queue-section" aria-labelledby="ta-waiting">
        <div className="section-head">
          <h2 id="ta-waiting" className="section-title">
            Waiting for approval
          </h2>
          <p className="section-sub">
            People who signed up as teachers. Approving links their account to a directory entry, which is what lets
            them see that teacher's requests.
          </p>
        </div>
        {waiting.length === 0 ? (
          <EmptyState title="No one is waiting">New teacher sign-ups appear here.</EmptyState>
        ) : unlinked.length === 0 ? (
          <EmptyState title="Add a directory entry first">
            Every directory entry is already linked to an account. Add the teacher to the faculty directory, then
            approve them here.
          </EmptyState>
        ) : (
          <ul className="account-list">
            {waiting.map((u) => {
              const selected = choice[u.uid] ?? suggestEntry(u, unlinked)?.id ?? "";
              const selectId = `link-${u.uid}`;
              return (
                <li key={u.uid} className="account-row">
                  <div className="account-who person">
                    <Monogram name={u.name || u.email} />
                    <div className="person-text">
                      <h3 className="account-row-name">{u.name || "No name given"}</h3>
                      <p className="muted">{u.email}</p>
                    </div>
                  </div>
                  <div className="field account-link">
                    <label htmlFor={selectId}>Directory entry</label>
                    <select
                      id={selectId}
                      className="select"
                      value={selected}
                      onChange={(e) => setChoice((c) => ({ ...c, [u.uid]: e.target.value }))}
                    >
                      <option value="">Choose an entry</option>
                      {unlinked.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.department})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!selected || approve.busy === u.uid}
                    onClick={() =>
                      approve.run(
                        u.uid,
                        () => adapter.approveTeacher({ applicant: u, entry: entryById[selected], adminUid: session.user.uid }),
                        { success: `${u.name || u.email} can now use the teacher portal` }
                      )
                    }
                  >
                    {approve.busy === u.uid ? "Approving" : "Approve"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="queue-section" aria-labelledby="ta-approved">
        <div className="section-head">
          <h2 id="ta-approved" className="section-title">
            Approved teachers
          </h2>
        </div>
        {accounts.data.length === 0 ? (
          <EmptyState title="No approved teacher accounts">Approved accounts and their directory entries are listed here.</EmptyState>
        ) : (
          <ul className="account-list">
            {accounts.data.map((a) => (
              <li key={a.id} className="account-row">
                <div className="account-who person">
                  <Monogram name={a.name || a.email} />
                  <div className="person-text">
                    <h3 className="account-row-name">{a.name}</h3>
                    <p className="muted">{a.email}</p>
                  </div>
                </div>
                <p className="account-entry">
                  {entryById[a.directoryId]
                    ? `${entryById[a.directoryId].name}, ${entryById[a.directoryId].department}`
                    : "Directory entry was removed"}
                </p>
                <button
                  type="button"
                  className="btn btn-danger-quiet btn-sm"
                  onClick={() => {
                    revoke.clearError();
                    setRevoking(a);
                  }}
                >
                  Revoke access
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(revoking)}
        title={`Revoke teacher access for ${revoking?.name || "this account"}?`}
        description="They keep their sign-in but can no longer open the teacher portal or act on requests. Their directory entry stays."
        confirmLabel="Revoke access"
        busy={revoke.busy === "revoke"}
        error={revoke.error}
        onCancel={() => setRevoking(null)}
        onConfirm={async () => {
          const ok = await revoke.run("revoke", () => adapter.revokeTeacher(revoking, entryById[revoking.directoryId]), {
            success: "Teacher access revoked",
          });
          if (ok) setRevoking(null);
        }}
      />
    </div>
  );
}
