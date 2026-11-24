# Synthesis

Ids in brackets are entries of [`source-ledger.yaml`](./source-ledger.yaml). Codes: `K` is a kind of issue, `F` is a finding.

## The kinds, and what each must carry

### K1. Bug report

**What it is.** The product does not do what its documentation, its own description or its earlier behaviour says.

- Herzig et al.: "Issue reports documenting corrective maintenance tasks that require semantic changes to source code" [herzig-2013, Table II].
- SWEBOK: corrective maintenance is "Reactive modification (or repairs) of a software product performed after delivery to correct discovered problems" [swebok-v4].
- GitHub's label `bug`: "Indicates an unexpected problem or unintended behavior" [github-labels]. Its issue type Bug on this repository: "An unexpected problem or behavior" [local-repo-measure].
- Mozilla's type defect: "regression, crash, hang, security vulnerability and any other reported issue" [mozilla-bug-types].

**What it must carry.**

| element | why | source |
|---|---|---|
| Steps to reproduce, minimal and exact | Developers rated it the most important item (83%), and errors in it the most harmful problem (79%) | [bettenburg-2008, Table 2] |
| Observed behaviour | Present in 93.5% of reports, so reporters give it without being asked | [chaparro-2017] |
| Expected behaviour, with where the expectation is written | Only 35.2% of reports state it explicitly | [chaparro-2017] |
| Evidence: the exact error text, a stack trace, a failing test | Stack traces (57%) and test cases (51%) come next in importance | [bettenburg-2008] |
| Version, environment | Asked for by Mozilla's outline and required by Kubernetes's form | [mozilla-bug-writing], [k8s-bug-report-template] |
| Facts kept apart from guesses | "Clearly separate facts (observations) from speculations." | [mozilla-bug-writing] |
| The symptoms, even when the reporter has a diagnosis | "you should still report the symptoms as well" | [tatham-1999] |

Subkinds the sources name: a regression (a defect with a last good version) [mozilla-bug-types], a failing test and a flaking test (which jobs, which tests, since when) [k8s-failing-test-template].

### K2. Improvement suggestion

**What it is.** The capability exists and works as described. The suggestion makes it better on a quality, and adds no new capability.

- Herzig et al.: "Issue reports documenting a perfective maintenance task whose resolution improved the overall handling or performance of existing functionality." Their rules give the cases: time or memory cost of an algorithm, the text of log and error messages, new input or output formats for what already exists, bringing a feature in line with its specification. Their example is classified as an improvement "since no new functionality was implemented and since the program did not contain any defect" [herzig-2013, Tables II and III].
- SWEBOK: perfective maintenance is "Modification of a software product after delivery to provide enhancements for users, improvement of program documentation, and recoding to improve software performance, maintainability, or other software attributes" [swebok-v4].
- Rust lets such changes skip its proposal process: "Additions that strictly improve objective, numerical quality criteria (warning removal, speedup, better platform coverage, more parallelism, trap more errors, etc.)" [rust-rfcs-readme].

**What it must carry.** No source read gives a template for this kind (F2). The elements below follow from the definitions above:

| element | follows from |
|---|---|
| The capability as it is today, and where it lives | "existing functionality" [herzig-2013] |
| Evidence that it works as described | "the program did not contain any defect" [herzig-2013]. Without this the issue is a bug report |
| The quality to improve, and how the difference will be observed | "performance, maintainability, or other software attributes" [swebok-v4], "objective, numerical quality criteria" [rust-rfcs-readme] |
| Who meets the present quality, and how often | the rationale every request needs [heck-zaidman-2017, QC1.2] |
| The suggested change, and what stays the same | "no new functionality was implemented" [herzig-2013] |

### K3. Feature request

**What it is.** A capability that does not exist for the person or agent who asks.

- Herzig et al.: issue reports "whose resolving patch(es) implemented new functionality (request for enhancement; feature request)" [herzig-2013, Table II].
- SWEBOK: additive maintenance is "Modification of a software product performed after delivery to add functionality or features to enhance the usage of the product" [swebok-v4].
- GitHub's label `enhancement`: "Indicates new feature requests" [github-labels]. Its issue type Feature on this repository: "A request, idea, or new functionality" [local-repo-measure].

**What it must carry.** Heck and Zaidman's framework for open source feature requests has three criteria: completeness, uniformity, and consistency with correctness [heck-zaidman-2017, Figure 1].

| element | when | source |
|---|---|---|
| Summary and description | at creation | QC1.1 |
| Product and version | at creation | QC1.1 |
| The problem to be solved, even when a solution is proposed | at creation | QC3.4 |
| One request per issue (atomic), and no duplicate | at creation | QC3.7, QC3.9 |
| Relative importance | later | QC1.1 |
| Rationale: why it is needed | later in the framework, required at creation by Kubernetes ("Why is this needed?") | QC1.2, [k8s-enhancement-template] |
| A use case or scenario, screens, a possible solution | optional | QC1.3 |
| A statement someone can verify | later | QC3.5 |

In public templates for feature requests, the common sections are Description, Additional Context, Alternative Solutions and Motivation [sulun-2024, Table 2]. A size test from agile practice: a request is Independent, Negotiable, Valuable, Estimable, Small and Testable [wake-2003].

### K4. Task

**What it is.** Engineering work with no change a user would notice.

- Mozilla's type task: "refactoring, removal, replacement, enabling or disabling of functionality and any other engineering task" [mozilla-bug-types].
- Herzig et al. keep refactoring as its own category and put backports, code cleanups, changes to a specification, general development tasks and test cases under "other" [herzig-2013, Table II].
- GitHub's issue type Task on this repository: "A specific piece of work" [local-repo-measure]. Sülün et al.: "a specific action or piece of work that needs to be completed within the project, often related to maintenance or development" [sulun-2024].

**What it must carry.** The piece of work, why it is done now, the check that proves it done, and what must not change in behaviour. The sources give no template beyond Kubernetes's failing-test form.

### K5. Documentation

**What it is.** The report "was filed due to missing, ambiguous, or outdated documentation" [herzig-2013, Table III]. GitHub's label: "Indicates a need for improvements or additions to documentation" [github-labels].

**What it must carry.** Which document and section, what a reader could not do or understood wrongly, and the correct statement with its source. No source read gives a template.

### K6. Question

**What it is.** "An issue type for seeking clarification, assistance, or information related to the project or its usage" [sulun-2024]. GitHub's label `question`: "Indicates that an issue, pull request, or discussion needs more information" [github-labels].

**Where it goes.** Large projects send it out of the tracker. Kubernetes labels it `kind/support`, answers "Please re-post your question to our Discussion Forums" and closes it [k8s-issue-triage]. Of 164 links in the template choosers of 100 projects, 71 lead to a place for questions and discussion [sulun-2024, Table 1].

### K7. Change proposal

**What it is.** A request too large for one issue, which gets a design document.

- Kubernetes: "KEPs are required for most non-trivial changes", among them "Most new features (except the very smallest)" and "Major changes to existing features" [k8s-keps-readme]. Its feature template says "Feature requests are unlikely to make progress as issues" and sends the author to a proposal [k8s-enhancement-template].
- Rust: a "substantial" change needs an RFC, and a feature pull request without one "may be closed with a polite request to submit an RFC first". Bug fixes and documentation go through ordinary pull requests [rust-rfcs-readme].

**What it must carry.** The document, the motivation, and the issue that tracks it. Kubernetes's tracking issue asks two things: what is added, and why it is needed [k8s-enhancement-template].

### K8. Security vulnerability

**What it is.** Mozilla counts it as a defect [mozilla-bug-types]. What sets it apart is where it is written.

**Where it goes.** GitHub offers private reporting, so that "anyone can report security vulnerabilities directly and privately to the maintainers", for public repositories [github-private-vulnerability-reporting]. 9 of the 164 chooser links in Sülün et al. lead to a security channel [sulun-2024, Table 1]. This repository's own rule keeps exploit details out of public issue bodies and puts the analysis in a private artifact [local-agents-security].

## Findings

### F1. The three kinds Guillaume names are three kinds of maintenance work

A bug is corrective, a feature adds functionality, an improvement is perfective. Herzig et al. built their categories on exactly that: "a fixed set of issue report categories clearly distinguishing the kind of maintenance work required to resolve the task" [herzig-2013]. SWEBOK says the five categories "have been standardized to classify a maintenance request" and that ISO/IEC/IEEE 14764 groups them as corrections or enhancements [swebok-v4].

One difference of vocabulary: Herzig et al. (2013) call a feature request an "adaptive maintenance task". SWEBOK v4.0a keeps adaptive for changes that follow the environment ("an upgrade to the operating system") and names additive maintenance for added functionality. This packet uses SWEBOK's words.

### F2. Trackers fold improvement into feature

GitHub's `enhancement` label and Feature type, Mozilla's enhancement ("new feature, improvement in UI, performance, etc.") and the Feature Request category of Sülün et al. ("new functionality or improvements to existing features") all hold both [github-labels], [mozilla-bug-types], [sulun-2024]. Only the Jira projects in Herzig's sample offered an improvement type. No template for an improvement suggestion was found in any source.

### F3. The kind a reporter chooses is often wrong, and nobody corrects it

- 42.6% of the 7,401 reports were wrongly typed [herzig-2013, Table IV].
- "33.8% of all bug reports do not refer to corrective code maintenance" [herzig-2013]. Of reports filed as bugs, 13.0% were other work, 9.0% improvements, 5.1% documentation, 3.9% feature requests and 2.8% refactoring [herzig-2013, Table V(a)].
- Of reports filed as improvements, 61.2% were another kind, the highest rate of the three [herzig-2013, Table V(c)].
- The cause they give: "Users tend to consider every problem as a bug", "It is the reporter who assigns an issue category", "The developer would be the right person to categorize issue reports", and the category is rarely changed after resolution. Many trackers also "set the report type to BUG by default" [herzig-2013, Section VI].

### F4. A bug report most often lacks what its reader most needs

Developers need the steps to reproduce first, and reporters find them hardest to give [bettenburg-2008]. Expected behaviour is explicit in 35.2% of reports and steps to reproduce in 51.4% [chaparro-2017].

### F5. A feature request is completed in two moments

Heck and Zaidman mark each criterion as due at creation or later, "just-in-time for a certain step in the development process" [heck-zaidman-2017]. A template that asks for everything at filing asks too early.

### F6. Templates are near universal, and the usual pair is bug and feature

99 of 100 large projects use templates. "The most frequent template combination uses two templates (one for reporting bugs and one for suggesting new features)." 57% of templates are Markdown, and the authors report "a growing preference for YAML-based templates" [sulun-2024].

### F7. Templates lower discussion. Their effect on resolution time is disputed

- Li et al.: after adoption, "issues have fewer monthly discussion comments and longer resolution duration" [li-2023].
- Sülün et al.: projects with a template show "markedly reduced resolution time (381.02 days to 103.18 days) and reduced issue comment count (4.95 to 4.32)" [sulun-2024].

The two agree on fewer comments and disagree on time. The first compares a project before and after adoption. The second compares projects with and without. Neither is contradicted on what it measured.

### F8. The main complaint about templates is that they ask too much

Contributors "reported challenges in using templates (e.g., excessive and irrelevant information request)" [li-2023].

### F9. What GitHub offers this repository

- Templates live "on the repository's default branch, in a hidden `.github/ISSUE_TEMPLATE` directory" [github-about-templates].
- A Markdown template takes `name`, `about`, `title`, `labels`, `type` and `assignees` in its front matter. An issue form needs `name`, `description` and `body`, and takes `title`, `labels`, `type`, `assignees` and `projects` [github-configuring-templates], [github-issue-forms-syntax].
- "Issue forms are currently in public preview and subject to change" [github-issue-forms-syntax].
- A required field in a form "Prevents form submission until element is completed. Only for public repositories" [github-form-schema]. miadisabelle/mightyeagle is private [local-repo-measure], so a form there cannot enforce anything.
- Issue types work "across your organization and user-owned repositories", and "The default types are task, bug, and feature" [github-issue-types]. Measured on this repository: Task, Bug and Feature, all enabled [local-repo-measure].
- `config.yml` can turn off blank issues for people without write access and can add `contact_links` to outside places [github-configuring-templates].

### F10. Questions and vulnerabilities leave the tracker in large projects

See K6 and K8.

### F11. A large request leaves the issue for a document

See K7. The threshold in both projects is the size and reach of the change, not its kind: Rust exempts bug fixes and changes that strictly improve a measured quality, and Kubernetes exempts "the very smallest" features.

### F12. Text alone classifies three classes well, and none of the three is improvement

Antoniol et al. separate bugs from other issues from the text, "with between 77% and 82% of correct decisions" [antoniol-2008]. The shared benchmark has three classes, "bugs, enhancements, or questions", over 800k reports [nlbse-2022]. An agent can propose bug, enhancement or question from the words. Telling an improvement from a feature needs a test the benchmarks do not have.

## Engineering implications

1. Keep improvement apart from feature, as Guillaume asks, and give the boundary an explicit test, because it is the boundary reporters miss most (F2, F3).
2. Let the author propose the kind and a reader confirm it. Correct it when the issue closes, from the work actually done (F3).
3. Make the bug template ask for the expectation and where it is written, and for the steps (F4).
4. Mark in the feature template what is due at filing and what is due before work starts (F5).
5. Keep every template short, and ask only what that kind's reader uses (F8).
6. Use Markdown templates in this repository. A form's required fields do not apply to a private repository, and forms are in preview (F9).
7. Set GitHub's issue type where it fits (Bug, Feature, Task) and state the kind in the body, because three types cannot carry eight kinds (F9).
8. Give questions and vulnerabilities a named destination (F10).
9. Send a request that needs several issues or a held decision to a specification, with one issue that tracks it (F11).

## Cautions

- The studies observe people reporting to large public projects: Apache, Eclipse and Mozilla for Bettenburg and Herzig, popular GitHub projects for Li and Sülün. This repository is a private fork with few human reporters and many issues written by agents. No source read studies issues filed by agents.
- Herzig et al. classified closed, fixed issues from the work that resolved them. A kind chosen at filing is a prediction of that work.
- Their sample is five Java projects, and their rules name Java cases (a NullPointerException is a bug by rule 1).
- Bettenburg's percentages are shares of 130 consistent developer responses.

## Not grounded

- **An improvement template.** No source gives one. The elements under K2 are derived from definitions.
- **Records as issues.** The fork holds session reports, a daily chronicle and a review as issues. No source read treats a report of what happened as a kind of issue.
- **The inquiry.** The fork and jgwill/Miadi keep open questions as issues labelled `inquiry`. The sources send questions out of the tracker (K6). Keeping them is a choice of this house, not a finding.
- **The standards.** ISO/IEC/IEEE 14764, IEEE 1044 and ISO/IEC 25010 were not read. Nothing above rests on them alone.
- **Whether a template applies to an issue created through the API.** The pages read describe templates as pre-filling the web page. They do not state what happens through the API.
