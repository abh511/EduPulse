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
  "Intervention center",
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
const navigation = ["◈", "◎", "▥", "⌘", "◇", "☷", "▤"];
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
              stroke="#373e3f"
              strokeDasharray="3 5"
            />
            <text x="1" y={py(max * n) + 4}>
              {Intl.NumberFormat("en", { notation: "compact" }).format(max * n)}
            </text>
          </g>
        ))}
        <polygon
          fill="#38cedf24"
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
          stroke="#57d9e4"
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
                background: ["#69d8df", "#789ca7", "#5796b5", "#b9c6c9"][i % 4],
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
        new URLSearchParams({ q, course, risk, page: String(offset) }),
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
  }, [q, course, risk, offset, rev]);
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
          <option value="">All risk bands</option>
          {["High", "Moderate", "Low"].map((k) => (
            <option key={k}>{k}</option>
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
                "Resource clicks",
                "Mean score",
                "Risk estimate",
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
                  <button
                    className="link"
                    onClick={() => {
                      D(r);
                      V(undefined);
                      submit(r.features);
                    }}
                  >
                    {r.label}
                  </button>
                </td>
                <td>{courseLabels[r.course] ?? r.course}</td>
                <td>{number(r.features.clicks)}</td>
                <td>{r.score?.toFixed(1) ?? "—"}</td>
                <td>
                  <em className={r.band}>
                    {r.band} · {pct(r.risk)}
                  </em>
                </td>
                <td>{r.action}</td>
                <td>
                  <select
                    aria-label={"Review " + r.label}
                    value={r.status}
                    onChange={async (e) => {
                      try {
                        await api("interventions/" + r.id, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        U(rev + 1);
                      } catch (e) {
                        E(String(e));
                      }
                    }}
                  >
                    {[
                      "Pending review",
                      "Reviewed",
                      "Support offered",
                      "Dismissed",
                    ].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows?.total && <p>No matching enrollments.</p>}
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
      <aside>
        <div className="brand">
          <span aria-hidden="true">▥</span> EduPulse
        </div>
        <small>Student success research</small>
        <nav>
          {pages.map((n, i) => (
            <button
              key={n}
              className={page === i ? "sel" : ""}
              onClick={() => nav(i)}
            >
              <strong aria-hidden="true">{navigation[i]}</strong>
              {n}
            </button>
          ))}
        </nav>
        <footer>
          <small>Research dataset</small>
          <b>Open University Learning Analytics Dataset</b>
          <a href="https://doi.org/10.24432/C5KK69">Explore OULAD ↗</a>
        </footer>
      </aside>
      <main>
        <div className="wrap">
          <div
            className={"intro " + (page === 0 && !detail ? "intro-home" : "")}
          >
            <div className="intro-copy">
              <div className="eyebrow">
                Open University · Research demonstration
              </div>
              <h1>
                {detail
                  ? "Enrollment profile"
                  : page === 0
                    ? "Student support briefing"
                    : pages[page]}
              </h1>
              <p className="desc">
                {
                  [
                    "Who might benefit from a check-in? EduPulse uses the first four weeks of course activity to estimate which enrollments may end in withdrawal.",
                    "Explore anonymous enrollments in the held-out presentation.",
                    "Explore historical activity and academic outcomes.",
                    "Compare validation decisions with held-out model performance.",
                    "Explore how observable behavior changes the model estimate.",
                    "Prioritize supportive check-ins and record educator reviews.",
                    "Inspect the source data and evaluation protocol.",
                  ][page]
                }
              </p>
            </div>
            {page === 0 && !detail && overview && model && (
              <div className="priority">
                <small>Day {model.day} · October 2014 cohort</small>
                <div>
                  <b>{number(overview.high)}</b> enrollments flagged
                </div>
                <button
                  onClick={() => {
                    B("High");
                    C("");
                    Q("");
                    N(1);
                    nav(5);
                  }}
                >
                  Review support queue <span>→</span>
                </button>
              </div>
            )}
          </div>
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
                    ← Back to enrollments
                  </button>
                  <Panel
                    title={detail.label}
                    sub={
                      (courseLabels[detail.course] ?? detail.course) +
                      " · October 2014 intake"
                    }
                  >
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
                  </Panel>
                  {estimate}
                </>
              ) : (
                <>
                  {page === 0 && (
                    <>
                      <div className="kpis">
                        {[
                          [
                            "Total enrollments",
                            number(overview.enrollments),
                            "Historical dataset",
                          ],
                          [
                            "Eligible enrollments",
                            number(overview.active),
                            "At day " + model.day,
                          ],
                          [
                            "Withdrawal rate",
                            pct(
                              overview.outcomes.Withdrawn /
                                overview.enrollments,
                            ),
                            "Historical outcomes",
                          ],
                          [
                            "Average engagement",
                            number(overview.clicks),
                            "Resource clicks per eligible enrollment",
                          ],
                        ].map(([k, v, s], i) => (
                          <article key={k}>
                            <label>
                              <strong>{navigation[i]}</strong>
                              {k}
                            </label>
                            <h3>{v}</h3>
                            <small>{s}</small>
                          </article>
                        ))}
                      </div>
                      <div className="grid">
                        <Panel
                          title="Weekly learning activity"
                          sub="Total learning-platform clicks by course week"
                        >
                          <Line
                            points={Object.entries(overview.weekly)
                              .map(([k, v]) => [+k, Number(v)])
                              .sort((a, b) => a[0] - b[0])}
                            x="Course week"
                            y="Total clicks"
                          />
                        </Panel>
                        <Panel
                          title="Student outcomes"
                          sub="Final results across all enrollments"
                        >
                          <Bars data={overview.outcomes} />
                        </Panel>
                      </div>
                      <Panel
                        title="Support priorities"
                        sub="One enrollment is one learner taking one course in a particular intake. Numbers are anonymous demo references."
                      >
                        {table}
                      </Panel>
                    </>
                  )}
                  {(page === 1 || page === 5) && (
                    <Panel
                      title="Enrollment queue"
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
            Research demonstration · Risk estimates have limited calibration and
            require educator review. Use only for supportive outreach.
          </div>
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
