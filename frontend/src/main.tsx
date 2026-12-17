import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

type Bag = Record<string, any>;
const pages = [
  "Overview",
  "Students",
  "Learning analytics",
  "Model lab",
  "Prediction playground",
  "Check-ins",
  "Methodology",
];
const courseLabels: Record<string, string> = {
  AAA: "Course A",
  BBB: "Course B",
  CCC: "Course C",
  DDD: "Course D",
  EEE: "Course E",
  FFF: "Course F",
  GGG: "Course G",
};
const featureNames: Record<string, string> = {
  clicks: "Total course resource clicks (days 0–28)",
  recent_clicks: "Resource clicks in days 22–28",
  prior_clicks: "Resource clicks in days 15–21",
  active_days: "Days with course activity",
  submissions: "Assessments submitted",
  missed: "Due assessments missed",
  late: "Late submissions",
  date_registration: "Registration day relative to course start",
  num_of_prev_attempts: "Previous course attempts",
  studied_credits: "Registered study credits",
};
const statuses = ["Pending review", "Reviewed", "Support offered", "Dismissed"];
function BookMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
      <path
        d="M4 7c4-1 8 0 12 3 4-3 8-4 12-3v17c-4-1-8 0-12 3-4-3-8-4-12-3z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M16 10v17M8 11l5 2m6 0 5-2"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}
const number = (x: number) => x.toLocaleString("en-US");
const pct = (x: number) => (100 * x).toFixed(1) + "%";
async function api(path: string, options?: RequestInit) {
  const r = await fetch("/api/" + path, options);
  if (!r.ok) {
    const e = await r.json();
    throw Error(
      typeof e.detail === "string" ? e.detail : JSON.stringify(e.detail),
    );
  }
  return r.json();
}
function Panel({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2>{title}</h2>
      <small>{sub}</small>
      {children}
    </section>
  );
}
function Line({ points, x, y }: { points: number[][]; x: string; y: string }) {
  const max = Math.max(1, ...points.map((p) => p[1])),
    minX = Math.min(...points.map((p) => p[0])),
    maxX = Math.max(...points.map((p) => p[0]));
  const px = (v: number) => 45 + (500 * (v - minX)) / (maxX - minX || 1),
    py = (v: number) => 158 - (130 * v) / max;
  return (
    <figure>
      <svg viewBox="0 0 570 185" role="img" aria-label={y + " by " + x}>
        {[0, 0.5, 1].map((n) => (
          <g key={n}>
            <path
              d={"M45 " + py(max * n) + "h500"}
              stroke="#d6dceb"
              strokeDasharray="3 5"
            />
            <text x="1" y={py(max * n) + 4}>
              {Intl.NumberFormat("en", { notation: "compact" }).format(max * n)}
            </text>
          </g>
        ))}
        <polygon
          fill="#235df018"
          points={
            points.map((p) => px(p[0]) + "," + py(p[1])).join(" ") +
            " " +
            px(points.at(-1)![0]) +
            ",158 " +
            px(points[0][0]) +
            ",158"
          }
        />
        <polyline
          fill="none"
          stroke="#2157de"
          strokeWidth="3"
          points={points.map((p) => px(p[0]) + "," + py(p[1])).join(" ")}
        />
        {points.map(([a, b], i) => (
          <circle key={i} cx={px(a)} cy={py(b)} r="4" fill="transparent">
            <title>
              {x} {a.toFixed(2)} · {y} {number(b)}
            </title>
          </circle>
        ))}
        <text x="45" y="180">
          {minX}
        </text>
        <text x="530" y="180">
          {maxX}
        </text>
      </svg>
      <figcaption>
        {x} · {y}
      </figcaption>
    </figure>
  );
}
function Bars({ data, percent = false }: { data: Bag; percent?: boolean }) {
  const max = percent ? 1 : Math.max(...Object.values(data));
  return (
    <div className="bars">
      {Object.entries(data).map(([k, v], i) => (
        <div key={k}>
          <label>
            {k}
            <b>{percent ? pct(v) : number(v)}</b>
          </label>
          <div className="track">
            <i
              style={{
                width: (100 * v) / max + "%",
                background: ["#285ae1", "#6481d4", "#386c8a", "#737aab"][i % 4],
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
function App() {
  const [windows, W] = useState<Bag[]>([]);
  const [page, P] = useState(0),
    [overview, O] = useState<Bag>(),
    [model, M] = useState<Bag>(),
    [rows, R] = useState<Bag>(),
    [error, E] = useState(""),
    [q, Q] = useState(""),
    [course, C] = useState(""),
    [risk, B] = useState(""),
    [status, setStatus] = useState(""),
    [queue, setQueue] = useState<Bag>(),
    [offset, N] = useState(1),
    [detail, D] = useState<Bag>(),
    [form, F] = useState<Bag>({}),
    [result, V] = useState<Bag>(),
    [choice, H] = useState(""),
    [rev, U] = useState(0);
  useEffect(() => {
    Promise.all([api("overview"), api("models"), api("models/windows")])
      .then(([o, m, w]) => {
        W(w);
        O(o);
        M(m);
        H(m.selected);
      })
      .catch((e) => E(e.message));
  }, []);
  useEffect(() => {
    let alive = true;
    api(
      "students?" +
        new URLSearchParams({
          q,
          course,
          risk,
          ...(status ? { status } : {}),
          page: String(offset),
        }),
    )
      .then((r) => {
        if (alive) {
          R(r);
          if (r.items[0])
            F((old) => (Object.keys(old).length ? old : r.items[0].features));
        }
      })
      .catch((e) => alive && E(e.message));
    return () => {
      alive = false;
    };
  }, [q, course, risk, status, offset, rev]);
  useEffect(() => {
    let active = true;
    api("students?risk=High&status=Pending+review&limit=4")
      .then((data) => {
        if (active) setQueue(data);
      })
      .catch((e) => {
        if (active) E(e.message);
      });
    return () => {
      active = false;
    };
  }, [rev]);
  const nav = (i: number) => {
    P(i);
    D(undefined);
    V(undefined);
    E("");
    window.scrollTo(0, 0);
  };
  const submit = async (f: Bag) => {
    try {
      V(
        await api("predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(f),
        }),
      );
      E("");
    } catch (e) {
      V(undefined);
      E(String(e));
    }
  };
  function directory(checkIns: boolean, selectedCourse = "") {
    B(checkIns ? "High" : "");
    setStatus(checkIns ? "Pending review" : "");
    C(selectedCourse);
    Q("");
    N(1);
    nav(checkIns ? 5 : 1);
  }
  function profile(row: Bag) {
    D(row);
    V(undefined);
    submit(row.features);
    window.scrollTo(0, 0);
  }
  const [saving, setSaving] = useState(false);
  function reviewControl(row: Bag) {
    return (
      <select
        aria-label={"Review " + row.label}
        value={row.status}
        disabled={saving}
        onChange={async (e) => {
          const next = e.target.value;
          setSaving(true);
          try {
            await api("interventions/" + row.id, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: next }),
            });
            D((current) =>
              current?.id === row.id ? { ...current, status: next } : current,
            );
            if (
              rows?.items.length === 1 &&
              offset > 1 &&
              status &&
              status !== next
            )
              N(offset - 1);
            U((n) => n + 1);
          } catch (e) {
            E(String(e));
          } finally {
            setSaving(false);
          }
        }}
      >
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    );
  }
  const table = (
    <>
      <div className="tools">
        <input
          aria-label="Search enrollment"
          placeholder="Search enrollment number"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            N(1);
          }}
        />
        <select
          aria-label="Course"
          value={course}
          onChange={(e) => {
            C(e.target.value);
            N(1);
          }}
        >
          <option value="">All courses</option>
          {Object.keys(overview?.courses || {}).map((k) => (
            <option key={k} value={k}>
              {courseLabels[k] ?? k}
            </option>
          ))}
        </select>
        <select
          aria-label="Risk band"
          value={risk}
          onChange={(e) => {
            B(e.target.value);
            N(1);
          }}
        >
          <option value="">All priorities</option>
          {["High", "Moderate", "Low"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Review status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            N(1);
          }}
        >
          <option value="">All review statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Enrollment",
                "Course",
                "Priority",
                "Support action",
                "Review",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows?.items.map((r: Bag) => (
              <tr key={r.id}>
                <td>
                  <button className="link" onClick={() => profile(r)}>
                    {r.label}
                  </button>
                </td>
                <td>{courseLabels[r.course] ?? r.course}</td>
                <td>
                  <em className={r.band}>{r.band}</em>
                </td>
                <td>{r.action}</td>
                <td>{reviewControl(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows?.total === 0 && <p>No matching enrollments.</p>}
      <div className="pager">
        <small>
          {number(rows?.total || 0)} enrollments · Page {offset}
        </small>
        <button disabled={offset === 1} onClick={() => N(offset - 1)}>
          Previous
        </button>
        <button
          disabled={offset * 12 >= (rows?.total || 0)}
          onClick={() => N(offset + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
  const estimate = result && (
    <Panel title={result.band + " review priority"} sub={result.version}>
      <h3>{pct(result.risk)} estimated withdrawal risk</h3>
      <p>{result.action}. Human review required.</p>
      <h4>
        {result.contributions
          ? "Log-odds contributions"
          : "Individual feature sensitivity"}
      </h4>
      <small>
        {result.contributions
          ? "Signed contributions relative to the intercept. Positive values increase estimated risk. These associations do not establish cause."
          : "One-at-a-time score changes relative to training medians. Effects are non-additive."}
      </small>
      {Object.entries(
        (result.contributions ?? result.effects) as Record<string, number>,
      )
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
        .slice(0, 5)
        .map(([k, v]) => (
          <p key={k}>
            {featureNames[k] ?? k.replaceAll("_", " ")}{" "}
            <b>
              {v > 0 ? "+" : ""}
              {result.contributions
                ? v.toFixed(3)
                : (100 * v).toFixed(1) + " pp"}
            </b>
          </p>
        ))}
    </Panel>
  );
  return (
    <div className="shell">
      <header>
        <div className="topbar">
          <button
            className="brand"
            onClick={() => nav(0)}
            aria-label="EduPulse overview"
          >
            <span>
              <BookMark />
            </span>
            EduPulse
          </button>
          <nav aria-label="Teaching workspace">
            {[
              [0, "Overview"],
              [1, "Students"],
              [5, "Check-ins"],
            ].map(([i, label]) => (
              <button
                key={i}
                aria-current={page === i ? "page" : undefined}
                onClick={() => (i === 0 ? nav(0) : directory(i === 5))}
              >
                {label}
              </button>
            ))}
          </nav>
          <button className="research-link" onClick={() => nav(3)}>
            Project research <span>↗</span>
          </button>
        </div>
      </header>
      <main>
        <div className="wrap">
          <div className="crumb">
            EduPulse <span>/</span>{" "}
            {detail
              ? "Enrollment profile"
              : [2, 3, 4, 6].includes(page)
                ? "Project research"
                : "Teaching workspace"}
          </div>
          <div className="heading">
            <h1>
              {detail
                ? detail.label
                : page === 0
                  ? "Teaching overview"
                  : pages[page]}
            </h1>
            <p>
              {detail
                ? courseLabels[detail.course] + " · October 2014 intake"
                : [
                    "Plan student check-ins and find your course enrollments.",
                    "Find an enrollment and review its course activity.",
                    "Historical course activity and outcomes.",
                    "Compare the models on an unseen academic intake.",
                    "Explore how course activity changes the estimate.",
                    "Review students who may benefit from a conversation.",
                    "How the dataset, estimates and evaluation fit together.",
                  ][page]}
            </p>
          </div>
          {[2, 3, 4, 6].includes(page) && (
            <nav className="research-tabs" aria-label="Research sections">
              {[3, 2, 4, 6].map((i) => (
                <button
                  key={i}
                  aria-current={page === i ? "page" : undefined}
                  onClick={() => nav(i)}
                >
                  {pages[i]}
                </button>
              ))}
            </nav>
          )}
          {error && <p role="alert">{error}</p>}
          {overview && model ? (
            <>
              {detail ? (
                <>
                  <button
                    onClick={() => {
                      D(undefined);
                      V(undefined);
                    }}
                  >
                    ← Back to {pages[page].toLowerCase()}
                  </button>
                  <Panel
                    title="Course activity"
                    sub={
                      (courseLabels[detail.course] ?? detail.course) +
                      " · October 2014 intake"
                    }
                  >
                    <h3>{detail.action}</h3>
                    <p>
                      {detail.features.missed} missed assessments ·{" "}
                      {detail.features.submissions} submissions ·{" "}
                      {detail.features.active_days} active days
                    </p>
                    <label className="review-control">
                      Review status {reviewControl(detail)}
                    </label>
                    <details>
                      <summary>View activity details</summary>
                      <div className="fields">
                        {Object.entries(detail.features).map(([k, v]) => (
                          <label key={k}>
                            {featureNames[k] ?? k.replaceAll("_", " ")}
                            <b>{String(v)}</b>
                          </label>
                        ))}
                      </div>
                      <Line
                        points={detail.weekly.map((v: number, i: number) => [
                          i,
                          v,
                        ])}
                        x="Course week"
                        y="Clicks through cutoff"
                      />
                      <h4>Submission history</h4>
                      {detail.history.length ? (
                        detail.history.map(
                          ([d, t, id]: [number, string, number]) => (
                            <p key={id}>
                              {t} {id} · Submitted on day {d}
                            </p>
                          ),
                        )
                      ) : (
                        <small>No recorded submissions through cutoff.</small>
                      )}
                    </details>
                    <details>
                      <summary>Model estimate</summary>
                      {estimate}
                    </details>
                  </Panel>
                </>
              ) : (
                <>
                  {page === 0 && (
                    <>
                      <div className="hero">
                        <div className="hero-copy">
                          <div className="kicker">
                            <i />
                            Student support
                          </div>
                          <h2>
                            {queue ? number(queue.total) : "…"}{" "}
                            <span>check-ins to review</span>
                          </h2>
                          <p>
                            High-priority enrollments still awaiting a teacher’s
                            review.
                          </p>
                          <button onClick={() => directory(true)}>
                            Open check-in list <span>→</span>
                          </button>
                        </div>
                        <div className="notebook" aria-hidden="true">
                          <div className="paper">
                            <div className="rings">
                              <i />
                              <i />
                              <i />
                              <i />
                            </div>
                            <small>COURSE REGISTER</small>
                            <b>Day {model.day}</b>
                            <div className="rules" />
                            <div className="ribbon" />
                          </div>
                        </div>
                      </div>
                      <div className="home-grid">
                        <section className="queue">
                          <div className="cardhead">
                            <h2>Next check-ins</h2>
                            <button
                              className="link"
                              onClick={() => directory(true)}
                            >
                              View all →
                            </button>
                          </div>
                          <small>Pending reviews, highest priority first</small>
                          {queue?.items.map((r: Bag) => (
                            <button
                              className="queue-row"
                              key={r.id}
                              onClick={() => profile(r)}
                            >
                              <span className="avatar">{r.course[0]}</span>
                              <span className="person">
                                <b>{r.label}</b>
                                <small>
                                  {courseLabels[r.course]} · {r.action}
                                </small>
                              </span>
                              <span className="arrow">›</span>
                            </button>
                          ))}
                          {queue?.total === 0 && (
                            <p>
                              All high-priority check-ins have been reviewed.
                            </p>
                          )}
                        </section>
                        <section className="courses">
                          <h2>Course directory</h2>
                          <small>Browse enrollments by course</small>
                          <div className="course-list">
                            {Object.keys(overview.courses)
                              .sort()
                              .map((k) => (
                                <button
                                  key={k}
                                  onClick={() => directory(false, k)}
                                >
                                  <span>{courseLabels[k] ?? k}</span>
                                  <span aria-hidden="true">↗</span>
                                </button>
                              ))}
                          </div>
                        </section>
                      </div>
                    </>
                  )}
                  {(page === 1 || page === 5) && (
                    <Panel
                      title={page === 5 ? "Review list" : "Student register"}
                      sub="October 2014 intake · anonymous enrollment numbers · highest estimated risk first"
                    >
                      {table}
                    </Panel>
                  )}
                  {page === 2 && (
                    <div className="grid">
                      <Panel
                        title="Withdrawal by course"
                        sub="OULAD anonymizes course titles. Course A corresponds to AAA, Course B to BBB, and so on."
                      >
                        <Bars
                          data={Object.fromEntries(
                            Object.entries(overview.courses).map(([k, v]) => [
                              courseLabels[k] ?? k,
                              v,
                            ]),
                          )}
                          percent
                        />
                      </Panel>
                      <Panel
                        title="Assessment scores"
                        sub="Scores for submissions through the cutoff · retrospective"
                      >
                        <Bars data={overview.assessments} />
                      </Panel>
                      <Panel title="Early engagement">
                        <h3>{overview.clicks} clicks</h3>
                        <p>Mean clicks per eligible enrollment.</p>
                        <h3>{overview.score} / 100</h3>
                        <p>
                          Mean of enrollment-level mean scores where observed.
                        </p>
                      </Panel>
                    </div>
                  )}
                  {page === 3 && (
                    <>
                      <Panel
                        title="Model comparison"
                        sub={
                          "Selected by validation average precision · " +
                          model.selected
                        }
                      >
                        <div className="scroll">
                          <table>
                            <thead>
                              <tr>
                                {[
                                  "Estimator",
                                  "Test AP",
                                  "ROC-AUC",
                                  "Recall",
                                  "Precision",
                                  "Brier",
                                ].map((k) => (
                                  <th key={k}>{k}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(model.models).map(([k, a]) => (
                                <tr key={k}>
                                  <td>{k}</td>
                                  {[
                                    "average_precision",
                                    "roc_auc",
                                    "recall",
                                    "precision",
                                    "brier",
                                  ].map((m) => (
                                    <td key={m}>
                                      {(a as Bag).test[m].toFixed(3)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <a href="/api/reports/export">Export comparison ↓</a>
                      </Panel>
                      <select
                        value={choice}
                        aria-label="Compare estimator"
                        onChange={(e) => H(e.target.value)}
                      >
                        {Object.keys(model.models).map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      <div className="grid">
                        {[
                          ["roc", "False-positive rate", "Recall"],
                          ["pr", "Recall", "Precision"],
                          [
                            "calibration",
                            "Mean estimate",
                            "Observed frequency",
                          ],
                        ].map(([k, x, y]) => (
                          <Panel
                            key={k}
                            title={
                              k === "roc"
                                ? "ROC curve"
                                : k === "pr"
                                  ? "Precision–recall"
                                  : "Calibration"
                            }
                          >
                            <Line
                              points={model.models[choice][k]}
                              x={x}
                              y={y}
                            />
                          </Panel>
                        ))}
                        <Panel title="Validation threshold sensitivity">
                          <Line
                            points={model.models[choice].thresholds.map(
                              (v: Bag) => [v.threshold, v.workload],
                            )}
                            x="Threshold"
                            y="Fraction flagged"
                          />
                        </Panel>
                      </div>
                      <Panel
                        title="Operating point"
                        sub={choice + " · held-out test"}
                      >
                        <p>
                          Threshold{" "}
                          {pct(model.models[choice].validation.threshold)} ·{" "}
                          {pct(model.models[choice].test.workload)} flagged for
                          review
                        </p>
                        <table>
                          <thead>
                            <tr>
                              <th>Actual outcome</th>
                              <th>Below threshold</th>
                              <th>Flagged</th>
                            </tr>
                          </thead>
                          <tbody>
                            {model.models[choice].test.confusion.map(
                              (r: number[], i: number) => (
                                <tr key={i}>
                                  <td>{i ? "Withdrew" : "Continued"}</td>
                                  {r.map((n, j) => (
                                    <td key={j}>{number(n)}</td>
                                  ))}
                                </tr>
                              ),
                            )}
                          </tbody>
                        </table>
                      </Panel>
                      <Panel
                        title="Intervention dates"
                        sub="Each cutoff changes the eligible population and remaining withdrawal prevalence."
                      >
                        <table>
                          <thead>
                            <tr>
                              {[
                                "Cutoff",
                                "Eligible test cohort",
                                "Average precision",
                                "Recall",
                                "Review workload",
                              ].map((k) => (
                                <th key={k}>{k}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {windows.map((r) => (
                              <tr key={r.day}>
                                <td>Day {r.day}</td>
                                <td>{number(r.test)}</td>
                                <td>{r.average_precision.toFixed(3)}</td>
                                <td>{pct(r.recall)}</td>
                                <td>{pct(r.workload)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </Panel>
                      <Panel
                        title="Global permutation importance"
                        sub="Validation average precision lost after shuffling each feature"
                      >
                        <Bars
                          data={Object.fromEntries(
                            Object.entries(model.importance)
                              .filter(([, v]) => Number(v) > 0)
                              .sort((a, b) => Number(b[1]) - Number(a[1])),
                          )}
                        />
                      </Panel>
                    </>
                  )}
                  {page === 4 && (
                    <>
                      <Panel
                        title="Day 28 feature profile"
                        sub="Start with a real anonymous enrollment, then edit the numbers to explore the model."
                      >
                        <p>
                          A resource click is a recorded interaction with an
                          online course resource, such as a course page or
                          forum. The total covers day 0 (course start) through
                          day 28. Both seven-day counts are included in that
                          total.
                        </p>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            submit(form);
                          }}
                        >
                          <div className="fields">
                            {Object.entries(form).map(([k, v]) => (
                              <label key={k}>
                                {featureNames[k] ?? k.replaceAll("_", " ")}
                                <input
                                  type="number"
                                  required
                                  value={v}
                                  onChange={(e) => {
                                    V(undefined);
                                    F({
                                      ...form,
                                      [k]:
                                        e.target.value === ""
                                          ? ""
                                          : Number(e.target.value),
                                    });
                                  }}
                                />
                              </label>
                            ))}
                          </div>
                          <button className="primary">Estimate risk →</button>
                        </form>
                      </Panel>
                      {estimate}
                    </>
                  )}
                  {page === 6 && (
                    <>
                      <Panel title="Open University Learning Analytics Dataset">
                        <p>
                          Kuzilek, Hlosta and Zdrahal · CC BY 4.0. Each
                          enrollment links a student, module and presentation.
                          Activity is aggregated before joining.
                        </p>
                        <a href="https://archive.ics.uci.edu/dataset/349/open+university+learning+analytics+dataset">
                          Dataset and attribution ↗
                        </a>
                        <Bars
                          data={Object.fromEntries(
                            Object.entries(overview.quality).map(([k, v]) => [
                              k,
                              (v as Bag).rows,
                            ]),
                          )}
                        />
                      </Panel>
                      <Panel title="Temporal evaluation">
                        <p>
                          Train on 2013B, select on 2013J and test on 2014J.
                          Repeated learners are removed from earlier partitions.
                          Validation F1 determines the outreach threshold.
                          Assessment scores are retrospective only.
                        </p>
                        <p>
                          Protected attributes are reserved for aggregate
                          audits. Learning behavior may still encode
                          inequalities. Historical Open University performance
                          may differ at another institution.
                        </p>
                      </Panel>
                      <Panel
                        title="Group performance audit"
                        sub="Held-out performance at the operating threshold. Groups require at least 50 enrollments and 10 of each outcome."
                      >
                        <div className="scroll">
                          <table>
                            <thead>
                              <tr>
                                {[
                                  "Group",
                                  "Count",
                                  "Precision",
                                  "Recall",
                                  "False-positive rate",
                                  "False-negative rate",
                                  "Brier",
                                ].map((k) => (
                                  <th key={k}>{k}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {model.fairness.map((r: Bag) => (
                                <tr key={r.field + r.group}>
                                  <td>
                                    {r.field} · {r.group}
                                  </td>
                                  <td>{r.n}</td>
                                  {[
                                    "precision",
                                    "recall",
                                    "fpr",
                                    "fnr",
                                    "brier",
                                  ].map((k) => (
                                    <td key={k}>{r[k].toFixed(3)}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </Panel>
                    </>
                  )}
                </>
              )}
            </>
          ) : (
            !error && <p>Loading cohort analytics…</p>
          )}
          <div className="notice">
            Demo cohort · Open University, October 2014. Educators review each
            suggestion before offering support.
          </div>
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
