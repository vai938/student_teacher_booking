import { useId, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Monogram from "../../components/Monogram";
import { EmptyState, ErrorState, ListSkeleton } from "../../components/States";

function subjectsOf(teacher) {
  const list = (teacher.subject || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length ? [...new Set(list)] : ["General consultation"];
}

export function departmentsOf(list) {
  return [...new Set(list.map((t) => (t.department || "").trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
}

export function matchesTerm(teacher, term) {
  const t = term.trim().toLowerCase();
  if (!t) return true;
  return [teacher.name, teacher.department, teacher.subject].some((v) => (v || "").toLowerCase().includes(t));
}

export default function FacultyDirectory({ faculty }) {
  const location = useLocation();
  const [term, setTerm] = useState("");
  const [dept, setDept] = useState("all");
  const ids = { search: useId(), dept: useId() };

  const departments = useMemo(() => departmentsOf(faculty.data), [faculty.data]);
  const visible = useMemo(
    () =>
      faculty.data
        .filter((t) => (dept === "all" || t.department === dept) && matchesTerm(t, term))
        .sort((a, b) => (a.name || "").localeCompare(b.name || "")),
    [faculty.data, dept, term]
  );

  if (faculty.loading) return <ListSkeleton rows={5} label="Loading the faculty directory" />;
  if (faculty.error) return <ErrorState title="The faculty directory didn't load" error={faculty.error} onRetry={faculty.retry} />;
  if (!faculty.data.length) {
    return (
      <EmptyState title="No teachers in the directory yet">
        The faculty admin adds teachers here. Check back once your department's staff are listed.
      </EmptyState>
    );
  }

  return (
    <section aria-labelledby="directory-heading">
      <div className="section-head">
        <h2 id="directory-heading" className="section-title">
          Faculty directory
        </h2>
        <p className="section-sub">
          {faculty.data.length} {faculty.data.length === 1 ? "teacher" : "teachers"} across {departments.length}{" "}
          {departments.length === 1 ? "department" : "departments"}
        </p>
      </div>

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
        <EmptyState
          title="No teachers match"
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setTerm("");
                setDept("all");
              }}
            >
              Clear search
            </button>
          }
        >
          Try a shorter search or a different department.
        </EmptyState>
      ) : (
        <ul className="faculty-list">
          {visible.map((t) => (
            <li key={t.id} className="faculty-row">
              <div className="faculty-main person">
                <Monogram name={t.name} />
                <div className="person-text">
                  <h3 className="faculty-name">{t.name || "Unnamed teacher"}</h3>
                  <p className="faculty-dept">{t.department || "Department not set"}</p>
                </div>
              </div>
              <ul className="faculty-subjects tag-list" aria-label="Subjects">
                {subjectsOf(t).map((s) => (
                  <li key={s} className="tag">
                    {s}
                  </li>
                ))}
              </ul>
              <Link
                className="btn btn-secondary btn-sm faculty-cta"
                to={`${location.pathname}?view=book&teacher=${encodeURIComponent(t.id)}`}
                aria-label={`See ${t.name}'s timetable`}
              >
                See timetable
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
