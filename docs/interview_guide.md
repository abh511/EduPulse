# Interview guide

**Why this problem and dataset?** Withdrawal is actionable only while a student remains enrolled. OULAD supplies dated interactions, submissions and registration events that let us reconstruct an early decision point.

**How did you join and clean the data?** Each enrollment uses the student, module and presentation together. Submission records acquire course metadata through a many-to-one assessment lookup. Daily click counts are aggregated before the enrollment join. Question-mark missing values are parsed explicitly. A student with no matched click event has zero observed clicks. Missing assessment scores remain missing.

**Why day 28? How did you prevent leakage?** Four weeks balances early outreach with observed activity. Days 14 and 56 test alternative decision dates. The target is subsequent withdrawal after the cutoff. Anyone already withdrawn is ineligible. Raw clicks and submission dates are censored before aggregation. Grades have no release timestamps, so the model excludes them. Preprocessing fits only on the training presentation.

**Why these models?** A constant prior establishes the ranking floor. Regularized logistic regression gives an interpretable additive log-odds model. Random forest and three boosting implementations probe nonlinear interactions under bounded configurations.

**Why average precision?** In the day-28 test cohort, predicting continuation for everyone would yield about 81% accuracy while missing every withdrawal. Average precision evaluates how well the ranking concentrates subsequent withdrawals. Precision describes how many flags correspond to withdrawals. Recall describes how many eventual withdrawals the flags capture.

**How were imbalance, model and threshold handled?** We preserved prevalence, compared validation AP and tuned each decision threshold for validation F1. We used neither resampling nor class weights. Logistic regression won and its 0.225 threshold flagged 27.2% of the test cohort. Limited outreach capacity would call for a separate validation objective.

**How did you explain the results?** SHAP generally attributes a model output relative to a background expectation. This implementation uses exact coefficient contributions for logistic regression and validation permutation importance. Neither establishes which intervention would change a student's outcome.

**How did you measure generalization?** We held out October 2014 and removed repeated student identities from earlier partitions. A time shift also changes the mix of courses. Independent institutional validation remains necessary. The historical fairness audit found a recall gap across recorded gender groups.

**How is it deployed?** A multi-stage Dockerfile builds React and packages the UI with FastAPI and a trained pipeline. Only review statuses need writes. The service starts from precomputed artifacts. The repository includes a Render Blueprint.

**What changes at one million students?** Partition event storage by date and presentation, materialize incremental enrollment features, version each scoring batch and move indexed queue queries and review writes into a managed relational database. Measure latency, memory, drift and calibration before scaling.

**What would you improve?** Validate externally, model marking delays when timestamps exist, examine access-related proxies, and evaluate whether students find the suggested outreach helpful.
