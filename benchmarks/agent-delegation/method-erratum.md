# Post-freeze clarification: regression baseline

The preregistered protocol's “Evidence, scoring and interpretation”, point 2, refers to a “known-correct reference” for gating authored regression tests. That wording does not match the already frozen grader (freeze commit `f61adcf`). The implemented rule, used identically for both arms, is:

1. Run qualifying authored regression tests on the **unmutated submission being evaluated**. R00 requires at least one substantive test with no failures, errors or unexpected success.
2. If that gate passes, independently add each frozen mutation to a fresh copy of the **same submission**. A mutant is killed when the test count is unchanged, at least one assertion fails, and there are no runner/test errors. Otherwise no credit for that mutant.
3. Known-good reference code is a **grader control only**; it is not substituted for a participant's implementation to gate their tests.

This is a documentation correction reported after launch. It does not modify any frozen test, threshold, scoring rule, public task, model setting or attempt. The archive retains the original frozen protocol verbatim so reviewers can check both statements.
