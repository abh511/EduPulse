# Day-indexed feature dictionary

Day zero is presentation start, and the end of day D is inclusive. Each numeric input is integer-valued. Structural absence of matching activity or submissions produces zero. Unknown registration timing excludes the enrollment. The fitted pipeline also includes a training-mean imputer for numeric missing values. Protected attributes and the enrollment key stay outside the model matrix.

| Input | Source | Value available at the end of D |
|---|---|---|
| clicks | studentVle | Sum of clicks on days 0 through D |
| recent_clicks | studentVle | Sum on days D−6 through D |
| prior_clicks | studentVle | Sum on days D−13 through D−7 |
| active_days | studentVle | Distinct days with positive daily clicks during 0 through D |
| submissions | studentAssessment + assessments | Distinct non-banked assessments submitted through D |
| late | same | Observed submissions after the scheduled due day |
| missed | same | Dated assessments due by D less due assessments with observed non-banked submissions |
| date_registration | studentRegistration | Signed days from course start to registration |
| num_of_prev_attempts | studentInfo | Previous attempts recorded for this enrollment |
| studied_credits | studentInfo | Recorded credit load, assumed known at registration |

A banked assessment is excluded from submission behavior. A credit carried forward may therefore appear missed under this operational definition. Missing due dates contribute neither due nor late counts. Missing scores remain unavailable in the UI. Score summaries describe eventual marks attached to already submitted work. OULAD cannot establish the day that each mark became visible.

Aggregation uses module, presentation and student ID. Assessment IDs map submissions to their presentation. Resource metadata is inspected in the data quality report. Weekly profile totals end at the cutoff, so the last week may be partial. The overview engagement chart spans the full historical course and includes pre-course clicks.
