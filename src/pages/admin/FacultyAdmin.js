import { useId, useMemo, useState } from "react";
import { ConfirmDialog, Dialog } from "../../components/Dialog";
import Monogram from "../../components/Monogram";
import { EmptyState, ErrorState, ListSkeleton } from "../../components/States";
import { useData } from "../../data/DataContext";
import { useAction } from "../../hooks/useAction";
import { departmentsOf, matchesTerm } from "../student/FacultyDirectory";

const BLANK = { name: "", department: "", subject: "", email: "" };

export default function FacultyAdmin({ faculty, accounts }) {
  const adapter = useData();
  const [term, setTerm] = useState("");
  const [dept, setDept] = useState("all");
  const [editing, setEditing] = useState(null); // entry | "new" | null
  const [deleting, setDeleting] = useState(null);
  const del = useAction();
  const ids = { search: useId(), dept: useId() };

  const accountFor = (entry) => accounts.data.find((a) => a.directoryId === entry.id);
  const departments = useMemo(() => departmentsOf(faculty.data), [faculty.data]);
  const visible = useMemo(
    () =>
      faculty.data
        .filter((t) => (dept === "all" || t.department === dept) && matchesTerm(t, term))
        .sort((a, b) => (a.name || "").localeCompare(b.name || "")),
    [faculty.data, dept, term]
  );

  if (faculty.loading) return <ListSkeleton rows={5} label="Loading the faculty directory" />;
  if (faculty.error) return <ErrorState title="The directory didn't load" error={faculty.error} onRetry={faculty.retry} />;

  const linked = deleting && accountFor(deleting);

  return (
    <section aria-labelledby="fa-heading">
      <div className="section-head section-head-row">
        <div>
          <h2 id="fa-heading" className="section-title">
            Faculty directory
          </h2>
          <p className="section-sub">Students book from this list. Changes appear for them immediately.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          Add teacher
        </button>
      </div>

      {faculty.data.length === 0 ? (
        <EmptyState
          title="The directory is empty"
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing("new")}>
              Add the first teacher
            </button>
          }
        >
          Add teachers with their department and subjects so students can find and book them.
        </EmptyState>
      ) : (
        <>
          <div className="filters">
            <div className="field filters-search">
              <label htmlFor={ids.search}>Search</label>
              <input
                id={ids.search}
                type="search"
                className="input"
                placeholder="Name, department or subject"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </div>
            <div className="field filters-select">
              <label htmlFor={ids.dept}>Department</label>
              <select id={ids.dept} className="select" value={dept} onChange={(e) => setDept(e.target.value)}>
                <option value="all">All departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visible.length === 0 ? (
            <EmptyState title="No teachers match">Try a shorter search or another department.</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Teacher</th>
                    <th scope="col">Department</th>
                    <th scope="col">Subjects</th>
                    <th scope="col">Teacher account</th>
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((t) => {
                    const account = accountFor(t);
                    return (
                      <tr key={t.id}>
                        <th scope="row" data-label="Teacher">
                          <span className="person">
                            <Monogram name={t.name} />
                            <span className="person-text">
                              <span className="person-name">{t.name}</span>
                              {t.email && <span className="person-sub">{t.email}</span>}
                            </span>
                          </span>
                        </th>
                        <td data-label="Department">{t.department}</td>
                        <td data-label="Subjects">{t.subject}</td>
                        <td data-label="Teacher account">
                          {account ? (
                            <span className="link-state is-linked linked" title={account.email || undefined}>
                              Linked{account.email ? `, ${account.email}` : ""}
                            </span>
                          ) : (
                            <span className="link-state">Not linked</span>
                          )}
                        </td>
                        <td className="row-actions">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-quiet btn-sm"
                            onClick={() => {
                              del.clearError();
                              setDeleting(t);
                            }}
                            aria-label={`Remove ${t.name}`}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <FacultyDialog
        open={Boolean(editing)}
        entry={editing === "new" ? null : editing}
        onClose={() => setEditing(null)}
        onSave={(values) =>
          editing === "new" ? adapter.addFaculty(values) : adapter.updateFaculty(editing.id, values)
        }
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Remove ${deleting?.name || "this teacher"}?`}
        description={
          deleting
            ? `Students will no longer be able to find or book them.${
                linked ? ` Their teacher account (${linked.email}) loses access to the teacher portal.` : ""
              } Existing appointments stay in the records.`
            : ""
        }
        confirmLabel="Remove teacher"
        busy={del.busy === "delete"}
        error={del.error}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          const ok = await del.run("delete", () => adapter.deleteFaculty(deleting, linked), {
            success: `${deleting.name} removed`,
          });
          if (ok) setDeleting(null);
        }}
      />
    </section>
  );
}

function FacultyDialog({ open, entry, onClose, onSave }) {
  return (
    <Dialog open={open} onClose={onClose} title={entry ? `Edit ${entry.name}` : "Add a teacher"}>
      {open && <FacultyForm key={entry?.id || "new"} entry={entry} onClose={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function FacultyForm({ entry, onClose, onSave }) {
  const { run, busy, error } = useAction();
  const [values, setValues] = useState(entry ? { ...BLANK, ...entry } : BLANK);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const ok = await run("save", () => onSave(values), { success: entry ? "Changes saved" : `${values.name.trim()} added` });
    if (ok) onClose();
  };

  return (
    <form className="dialog-form" onSubmit={submit} noValidate>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <div className="field">
        <label htmlFor="fac-name">Name</label>
        <input id="fac-name" className="input" value={values.name} onChange={set("name")} maxLength={120} placeholder="Dr. Asha Rao" />
      </div>
      <div className="field-pair">
        <div className="field">
          <label htmlFor="fac-dept">Department</label>
          <input id="fac-dept" className="input" value={values.department} onChange={set("department")} maxLength={120} placeholder="Physics" />
        </div>
        <div className="field">
          <label htmlFor="fac-subject">Subjects</label>
          <input id="fac-subject" className="input" value={values.subject} onChange={set("subject")} maxLength={160} placeholder="Optics, Electromagnetism" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="fac-email">
          Work email <span className="optional">Optional</span>
        </label>
        <input
          id="fac-email"
          className="input"
          type="email"
          value={values.email}
          onChange={set("email")}
          maxLength={254}
          aria-describedby="fac-email-hint"
        />
        <p id="fac-email-hint" className="field-hint">
          Used to suggest the right entry when this teacher's account is approved.
        </p>
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy === "save"}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy === "save"}>
          {busy === "save" && <span className="spinner" aria-hidden="true" />}
          {entry ? "Save changes" : "Add teacher"}
        </button>
      </div>
    </form>
  );
}
