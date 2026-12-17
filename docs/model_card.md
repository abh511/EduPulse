# Day 28 withdrawal model

**Version** `oulad-d28-v1`. The intended users are educators exploring a historical research demonstration. A flag prompts human review for a supportive conversation. Grading, admissions, discipline, diagnosis and exclusion are inappropriate uses.

## Population and inputs

UCI OULAD includes 32,593 enrollments across seven modules. The day-28 cohort has 27,421 enrollments with a known registration by the cutoff and consistent subsequent outcomes. Withdrawn enrollments require a withdrawal date strictly after the cutoff. Other outcomes require an absent withdrawal date. Unknown registration timing excludes an enrollment. Registration metadata, assessments submitted by the cutoff and clicks from day zero through the cutoff form ten numeric inputs. Grades have no release timestamps and are excluded. See the [feature dictionary](features.md).

## Selection and evaluation

A training-only imputer and scaler feed L2 logistic regression. The experiment fixes modest model configurations and compares six families. We use February 2013 for training, October 2013 for validation and October 2014 for testing. February 2014 is omitted to preserve a later evaluation period with time for validation outcomes to mature. Repeated students are kept only in the latest selected partition. This leaves 3,931 training, 6,992 validation and 9,123 test enrollments. Calendar time and course mix both change across these splits.

Logistic regression won on validation average precision (0.2443). A validation grid maximized F1 at 0.225. The moderate band begins at half that threshold as a display convention. No institution supplied an outreach capacity or cost function. On test, average precision was 0.3044, ROC-AUC 0.6463, Brier score 0.1443 and F1 0.3760. The prior baseline achieved AP 0.1856 and Brier 0.1514. Reliability curves show observed frequencies by score bin. The model has no post-hoc calibration.

| Decision at 0.225 | Continued | Subsequently withdrew |
|---|---:|---:|
| Flagged | 1,693 | 784 |
| Below threshold | 5,737 | 909 |

The review queue covers 27.2% of the test population versus 14.2% on validation. Local explanations multiply each standardized feature by its coefficient to express a signed contribution to log-odds. Permutation importance measures the loss of validation AP when a feature is shuffled. Both depend on correlated inputs.

## Fairness and transportability

The dashboard and metrics JSON report sample counts, precision, recall, false-positive and false-negative rates and Brier score. Groups require at least 50 examples and ten observations per outcome. Among recorded female and male groups, recall was 35.6% and 53.2% respectively, while false-positive rates were 16.3% and 27.6%. Recall was 40.2% among students with a recorded disability and 47.2% among those without. These are descriptive, unadjusted comparisons. Neither threshold selection nor feature selection optimized parity. Group sizes differ, especially for older learners.

Engagement can reflect access, disability accommodations and course design. Demographic exclusion offers no guarantee against proxy effects. An absence of clicks may reflect offline study. OULAD represents a historical UK distance-learning context. Prospective calibration, external validation and evidence on intervention outcomes would be necessary for institutional use.
