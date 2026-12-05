import { ProofObj } from "checker/types/checkerTypes";
import { presentationToProofObj } from "checker/verified/presentationAdapter";
import {
  VerifiedCheckReport,
  VerifiedStepReport,
} from "checker/verified/presentationTypes";
import {
  checkVerifiedReport,
  openCheckerSession,
  preloadVerifiedChecker,
} from "checker/verified/wasmLoader";
import { ProofContent } from "geometry-object";
import {
  ALL_FEATURES,
  problemById,
  problemFor,
  ProblemFeatures,
} from "interface/problems/problems";
import { Diagnoses, diagnoseSteps } from "interface/core/diagnosis/steps";
import {
  clearStep,
  deleteStep,
  insertStepAfter,
  setStepPart,
  StepEditor,
  stepText,
} from "interface/core/stepSource";
import {
  fillSteps,
  unfilledReason,
} from "interface/core/studentSyntax/fillCitations";
import { reasonOption } from "interface/core/studentSyntax/reasonOptions";
import { stmtWords } from "interface/core/studentSyntax/stmtWords";
import { parseStatementText, stmtText } from "checker/grammar/syntax";
import { presentationContent } from "interface/core/grammarToLayout/presentationContent";
import {
  diagramAspectFor,
  interactiveLayoutFromProofObj,
} from "interface/core/grammarToLayout/proofObjLayout";
import {
  attachDiagramDependencies,
  buildAnnotatedLines,
  otherIssues,
  reportFindings,
  StepHint,
  stepHints,
  summarizeReport,
  wrongDependencies,
  WrongDependencies,
} from "interface/core/reportAnnotations";
import { Component, createRef } from "react";
import { NavLink } from "react-router-dom";
import ender from "../assets/ender.png";
import { DSLEditor } from "../components/editor/DSLEditor";
import {
  InteractiveAppPage,
  InteractiveAppPageProps,
} from "../components/ender/InteractiveAppPage";
import {
  StaticAppPage,
  StaticAppPageProps,
} from "../components/ender/StaticAppPage";
import { AspectRatio } from "../core/diagramSvg/svgTypes";
import {
  interactiveLayout,
  staticLayout,
} from "../core/grammarToLayout/setupLayout";

const allProofUrls = import.meta.glob("/src/checker/proofs/**/*.txt", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

type ProofOption = { key: string; label: string; url: string };

const proofOptions: ProofOption[] = Object.entries(allProofUrls)
  .map(([path, url]) => {
    const relative = path.replace("/src/checker/proofs/", "");
    return { key: relative, label: relative, url };
  })
  .sort((a, b) => a.label.localeCompare(b.label));

/** First path segment (the grouping directory), or null for a loose proof. */
function proofGroupDir(key: string): string | null {
  const slash = key.indexOf("/");
  return slash === -1 ? null : key.slice(0, slash);
}

/** "lines_angles" -> "Lines Angles" */
function prettifyDirName(dir: string): string {
  return dir
    .split(/[_-]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// Build one group per subdirectory of proofs/, derived from the proofs present
// rather than a hard-coded list, so new proof directories appear automatically.
const proofGroups: Array<{
  dir: string;
  label: string;
  proofs: ProofOption[];
}> = Array.from(
  proofOptions
    .reduce((acc, p) => {
      const dir = proofGroupDir(p.key);
      if (dir === null) return acc;
      (acc.get(dir) ?? acc.set(dir, []).get(dir)!).push(p);
      return acc;
    }, new Map<string, ProofOption[]>())
    .entries(),
)
  .map(([dir, proofs]) => ({ dir, label: prettifyDirName(dir), proofs }))
  .sort((a, b) => a.label.localeCompare(b.label));

// Any proof not placed in a group (loose .txt files directly in proofs/) is
// shown as a flat option.
const groupedKeys = new Set(
  proofGroups.flatMap((g) => g.proofs.map((p) => p.key)),
);
const ungroupedProofs = proofOptions.filter((p) => !groupedKeys.has(p.key));

/**
 * The proof named by `?problem=<id>` (a problem in `problems.ts`) or
 * `?proof=<key>` (a path under proofs/), if there is one.
 */
const requestedProofKey = (): string | undefined => {
  const params = new URLSearchParams(window.location.search);
  const key =
    problemById(params.get("problem") ?? "")?.proof ?? params.get("proof");
  return proofOptions.find((p) => p.key === key)?.key;
};

/** A written reason's name: `sas` in `sas(1, 2, 3)`. */
const reasonName = (reason: string): string =>
  reason.match(/^\s*([a-z_]+)/)?.[1] ?? "";

const DEFAULT_PROOF_KEY =
  proofOptions.find((p) => p.key.endsWith("tutorial.txt"))?.key ??
  proofOptions[0]?.key ??
  "";

type ProofObjHarnessState = {
  isEditorOpen: boolean;
  isInteractiveLayout: boolean;
  selectedProofKey: string;
  proofText: string;
  lastGoodProof: ProofObj | null;
  lastGoodCtx: ProofContent | null;
  parseVersion: number;
  statusMessage: string;
  accepted: boolean;
  /**
   * The text the last accepted check was of, or null.  The proof counts as
   * solved only while that is the text loaded: not while a newly loaded or
   * edited proof waits for its own check.
   */
  acceptedSource: string | null;
  incorrectSteps: Set<string>;
  wrongDeps: WrongDependencies;
  hints: Map<string, StepHint>;
  lastReport: VerifiedCheckReport | null;
  /** What each rejected triangle criterion was missing. */
  diagnoses: Diagnoses;
  proofWideIssues: string[];
  unacceptedSteps: Map<string, VerifiedStepReport>;
  proofParseSucceeded: boolean;
  /** The features shown; a proof's problem sets them, the editor can change them. */
  features: ProblemFeatures;
};

/** The features a proof opens with: its problem's, or all of them. */
const featuresFor = (proofKey: string): ProblemFeatures => ({
  ...(problemFor(proofKey)?.features ?? ALL_FEATURES),
});

/** The editor's feature switches, in the order shown. */
const FEATURE_LABELS: Array<[keyof ProblemFeatures, string]> = [
  ["reasonDefinitions", "Reason definitions"],
  ["reliesOn", "Relies-on arrows"],
  ["updatingDiagram", "Updating diagram"],
];

export class ProofObjHarness extends Component<object, ProofObjHarnessState> {
  editorRef = createRef<HTMLDivElement>();
  controlsRef = createRef<HTMLDivElement>();

  private proofParseTimeoutId: number | null = null;
  private selectedProofFetchGen = 0;
  private proofParseGeneration = 0;
  private editorOutsideMouseDownHandler: ((event: MouseEvent) => void) | null =
    null;
  /** The selected proof row, kept so a reparse reopens on the same row. */
  private activeFrame = "given";
  /** Check the next change at once rather than after the typing pause. */
  private checkNow = false;
  /**
   * Citation fills in a row since the last edit; a bound, so fills that
   * kept changing each other could not recheck forever.
   */
  private fillsSinceEdit = 0;

  constructor(props: object) {
    super(props);
    const selectedProofKey = requestedProofKey() ?? DEFAULT_PROOF_KEY;
    this.state = {
      isEditorOpen: true,
      isInteractiveLayout: true,
      selectedProofKey,
      features: featuresFor(selectedProofKey),
      proofText: "",
      lastGoodProof: null,
      lastGoodCtx: null,
      parseVersion: 0,
      statusMessage: "Loading proof...",
      accepted: false,
      acceptedSource: null,
      incorrectSteps: new Set(),
      wrongDeps: new Map(),
      hints: new Map(),
      lastReport: null,
      diagnoses: new Map(),
      proofWideIssues: [],
      unacceptedSteps: new Map(),
      proofParseSucceeded: true,
    };
  }

  componentDidMount(): void {
    // The check path surfaces any initialization error in the existing status UI.
    void preloadVerifiedChecker().catch(() => {});
    this.fetchSelectedProof(this.state.selectedProofKey);
    this.scheduleProofParseDebounce();
    this.setupEditorOutsideClick(this.state.isEditorOpen);
  }

  componentDidUpdate(
    _prevProps: object,
    prevState: ProofObjHarnessState,
  ): void {
    if (prevState.proofText !== this.state.proofText) {
      this.scheduleProofParseDebounce();
    }
    if (prevState.selectedProofKey !== this.state.selectedProofKey) {
      this.fetchSelectedProof(this.state.selectedProofKey);
    }
    if (prevState.isEditorOpen !== this.state.isEditorOpen) {
      this.setupEditorOutsideClick(this.state.isEditorOpen);
    }
  }

  componentWillUnmount(): void {
    if (this.proofParseTimeoutId !== null) {
      window.clearTimeout(this.proofParseTimeoutId);
      this.proofParseTimeoutId = null;
    }
    if (this.editorOutsideMouseDownHandler) {
      document.removeEventListener(
        "mousedown",
        this.editorOutsideMouseDownHandler,
      );
      this.editorOutsideMouseDownHandler = null;
    }
    this.selectedProofFetchGen += 1;
  }

  private scheduleProofParseDebounce(): void {
    if (this.proofParseTimeoutId !== null) {
      window.clearTimeout(this.proofParseTimeoutId);
      this.proofParseTimeoutId = null;
    }
    if (!this.state.proofText.trim()) return;
    const generation = ++this.proofParseGeneration;
    const delay = this.checkNow ? 0 : 500;
    this.checkNow = false;
    this.proofParseTimeoutId = window.setTimeout(async () => {
      this.proofParseTimeoutId = null;
      try {
        const source = this.state.proofText;
        const report = await checkVerifiedReport(source);
        if (generation !== this.proofParseGeneration) return;
        const nextProofIssues = [
          ...reportFindings(report),
          ...otherIssues(report),
        ];
        if (!report.presentation) {
          // Keep drawing the last proof that parsed; the report says why
          // this one did not.
          this.setState({
            statusMessage: summarizeReport(report),
            accepted: false,
            acceptedSource: null,
            proofWideIssues: nextProofIssues,
            unacceptedSteps: new Map(),
            incorrectSteps: new Set(),
            wrongDeps: new Map(),
            hints: new Map(),
            lastReport: report,
            diagnoses: new Map(),
            proofParseSucceeded: false,
          });
          return;
        }
        // Students do not write citations: fill them in, then check again.
        const filled = await this.fillCitations(report, source);
        if (generation !== this.proofParseGeneration) return;
        if (filled !== source && this.fillsSinceEdit < 10) {
          this.fillsSinceEdit += 1;
          this.checkNow = true;
          this.setState({ proofText: filled });
          return;
        }
        const proof = presentationToProofObj(report.presentation, report.rays);
        attachDiagramDependencies(proof, report);
        const diagnoses = await this.diagnose(report, source);
        if (generation !== this.proofParseGeneration) return;
        // Only a rejected step is the reader's problem; a blocked one is
        // waiting on the step above it, and marking it wrong would send them
        // to the wrong line.
        const unaccepted = new Map(
          report.steps
            .filter((step) => step.status !== "accepted")
            .map((step) => [String(step.number), step] as const),
        );
        const rejected = new Set(
          report.steps
            .filter((step) => step.status === "rejected")
            .map((step) => String(step.number)),
        );

        const ctx = presentationContent(proof);

        this.setState((prev) => ({
          unacceptedSteps: unaccepted,
          proofWideIssues: nextProofIssues,
          statusMessage: summarizeReport(report),
          accepted: report.verdict === "accepted",
          acceptedSource: report.verdict === "accepted" ? source : null,
          lastGoodProof: proof,
          lastGoodCtx: ctx,
          incorrectSteps: rejected,
          wrongDeps: wrongDependencies(report, diagnoses),
          hints: stepHints(report, diagnoses),
          lastReport: report,
          diagnoses,
          proofParseSucceeded: true,
          parseVersion: prev.parseVersion + 1,
        }));
      } catch (err) {
        if (generation !== this.proofParseGeneration) return;
        this.setState({
          statusMessage: err instanceof Error ? err.message : String(err),
          accepted: false,
          acceptedSource: null,
          proofWideIssues: [],
          unacceptedSteps: new Map(),
          incorrectSteps: new Set(),
          wrongDeps: new Map(),
          hints: new Map(),
          lastReport: null,
          diagnoses: new Map(),
          proofParseSucceeded: false,
        });
      }
    }, delay);
  }

  /** The source with each step's citations filled in where they are missing or wrong. */
  private fillCitations = async (
    report: VerifiedCheckReport,
    source: string,
  ): Promise<string> => {
    if (!report.steps.some((step) => step.status !== "accepted")) return source;
    const session = await openCheckerSession(source);
    if (!session) return source;
    try {
      return fillSteps(session, report, source);
    } finally {
      session.close();
    }
  };

  /**
   * Ask the checker what each rejected triangle criterion was missing.  Only
   * a rejected step is worth the search, so a proof without one opens no
   * session.
   */
  private diagnose = async (
    report: VerifiedCheckReport,
    source: string,
  ): Promise<Diagnoses> => {
    if (!report.steps.some((step) => step.status === "rejected"))
      return new Map();
    const session = await openCheckerSession(source);
    if (!session) return new Map();
    try {
      return diagnoseSteps(session, report);
    } finally {
      session.close();
    }
  };

  private fetchSelectedProof(selectedProofKey: string): void {
    this.selectedProofFetchGen += 1;
    const gen = this.selectedProofFetchGen;
    const selected = proofOptions.find((p) => p.key === selectedProofKey);
    if (!selected) return;
    fetch(selected.url)
      .then((r) => r.text())
      .then((txt) => {
        if (gen !== this.selectedProofFetchGen) return;
        this.fillsSinceEdit = 0;
        this.setState({ proofText: txt });
      })
      .catch((err) => {
        if (gen !== this.selectedProofFetchGen) return;
        this.setState({
          statusMessage: `Failed to load ${selected.label}: ${String(err)}`,
          proofWideIssues: [],
          unacceptedSteps: new Map(),
        });
      });
  }

  private setupEditorOutsideClick(isEditorOpen: boolean): void {
    if (this.editorOutsideMouseDownHandler) {
      document.removeEventListener(
        "mousedown",
        this.editorOutsideMouseDownHandler,
      );
      this.editorOutsideMouseDownHandler = null;
    }
    if (!isEditorOpen) return;
    this.editorOutsideMouseDownHandler = (event: MouseEvent) => {
      const target = event.target as Node;
      if (this.editorRef.current?.contains(target)) return;
      if (this.controlsRef.current?.contains(target)) return;
      this.setState({ isEditorOpen: false });
    };
    document.addEventListener("mousedown", this.editorOutsideMouseDownHandler);
  }

  /** The step number of proof row `k` (`s1` is the first step row). */
  private stepNumberOf = (k: string): string | undefined => {
    const match = k.match(/^s(\d+)$/);
    if (!match) return undefined;
    const proofSteps =
      this.state.lastGoodProof?.steps.filter((s) => s.type === "proof") ?? [];
    return proofSteps[Number(match[1]) - 1]?.stepNumber;
  };

  /** Rewrite step `k`'s line with `edit`, and check the result at once. */
  private editStep = (
    k: string,
    edit: (source: string, n: string) => string,
  ) => {
    const n = this.stepNumberOf(k);
    if (!n) return;
    this.checkNow = true;
    this.fillsSinceEdit = 0;
    this.setState((prev) => ({ proofText: edit(prev.proofText, n) }));
  };

  /**
   * Row edits rewrite the step's line.  A new reason or statement leaves the
   * step's citations unfilled (`unfilledReason`): the step is then judged,
   * not skipped, and its citations are filled in when it is checked.
   */
  private stepEditor: StepEditor = {
    textOf: (k) => {
      const n = this.stepNumberOf(k);
      const written = n ? stepText(this.state.proofText, n) : undefined;
      if (!written) return undefined;
      const stmt = parseStatementText(written.stmt);
      return {
        reason:
          reasonOption(reasonName(written.reason))?.title ?? written.reason,
        stmt: (stmt && stmtWords(stmt)) ?? written.stmt,
      };
    },
    onReason: (k, name) =>
      this.editStep(k, (source, n) =>
        setStepPart(source, n, "reason", unfilledReason(name)),
      ),
    onStmt: (k, stmt) =>
      this.editStep(k, (source, n) => {
        const name = reasonName(stepText(source, n)?.reason ?? "");
        const withStmt = setStepPart(source, n, "stmt", stmtText(stmt));
        return name
          ? setStepPart(withStmt, n, "reason", unfilledReason(name))
          : withStmt;
      }),
    onClearPart: (k, part) =>
      this.editStep(k, (source, n) => setStepPart(source, n, part, "")),
    onClear: (k) => this.editStep(k, clearStep),
    onDelete: (k) => {
      // Open on the step before the removed one, or the givens.
      const row = Number(k.match(/^s(\d+)$/)?.[1]);
      this.activeFrame = row > 1 ? `s${row - 1}` : "given";
      this.editStep(k, deleteStep);
    },
    onInsertAfter: (k) => {
      const row = k.match(/^s(\d+)$/);
      const n = row ? this.stepNumberOf(k) : "0";
      if (!n) return;
      // The new step is the row after `k`; open on it once rechecked.
      this.activeFrame = `s${row ? Number(row[1]) + 1 : 1}`;
      this.checkNow = true;
      this.fillsSinceEdit = 0;
      this.setState((prev) => ({
        proofText: insertStepAfter(prev.proofText, n),
      }));
    },
  };

  private getLayouts(): {
    interactive: InteractiveAppPageProps & { diagramAspect: AspectRatio };
    static: StaticAppPageProps & { diagramAspect: AspectRatio };
  } | null {
    const { lastGoodProof, lastGoodCtx, incorrectSteps, wrongDeps, hints } =
      this.state;
    if (!lastGoodProof || !lastGoodCtx) return null;
    const layoutProps = interactiveLayoutFromProofObj(
      lastGoodProof,
      lastGoodCtx,
      incorrectSteps,
      wrongDeps,
      hints,
    );
    const diagramAspect = diagramAspectFor(lastGoodProof);
    return {
      interactive: {
        ...(interactiveLayout(layoutProps).props as InteractiveAppPageProps),
        diagramAspect,
        proofHarnessMode: true,
      },
      static: {
        ...(staticLayout(layoutProps).props as StaticAppPageProps),
        diagramAspect,
      },
    };
  }

  private getInteractiveProps(): InteractiveAppPageProps | null {
    return this.getLayouts()?.interactive ?? null;
  }

  render() {
    const {
      isEditorOpen,
      isInteractiveLayout,
      selectedProofKey,
      proofText,
      parseVersion,
      statusMessage,
      accepted,
      proofWideIssues,
      unacceptedSteps,
      lastReport,
      diagnoses,
    } = this.state;

    const layouts = this.getLayouts();
    const interactiveProps = this.getInteractiveProps();
    const annotatedLines = buildAnnotatedLines(
      proofText,
      unacceptedSteps,
      lastReport ?? undefined,
      diagnoses,
    );

    return (
      <div className="h-screen">
        <div className="sticky top-0 left-0 bg-slate-100 shadow-sm w-full p-3 z-30 flex justify-between">
          <NavLink to={"/ender"} className="px-3 text-sm h-8">
            <img
              src={ender}
              alt="Ender logo"
              className="h-12 w-auto shadow-sm"
            />
          </NavLink>
          <div className="font-semibold">
            {this.state.lastGoodProof?.title ?? "Proof Harness"}
          </div>
          <div ref={this.controlsRef} className="flex items-center gap-4">
            <button
              type="button"
              onClick={() =>
                this.setState((prev) => ({ isEditorOpen: !prev.isEditorOpen }))
              }
              className="px-3 py-1 rounded-md bg-blue-600 text-white text-sm"
            >
              {isEditorOpen ? "Hide Editor" : "Show Editor"}
            </button>
            <button
              type="button"
              onClick={() =>
                this.setState((prev) => ({
                  isInteractiveLayout: !prev.isInteractiveLayout,
                }))
              }
              className="px-3 py-1 rounded-md bg-slate-700 text-white text-sm"
            >
              {isInteractiveLayout
                ? "Show Static Layout"
                : "Show Interactive Layout"}
            </button>
            <NavLink
              to={"/ender/"}
              className="px-3 underline underline-offset-2 text-sm"
            >
              Examples
            </NavLink>
          </div>
        </div>

        {isEditorOpen && (
          <div
            ref={this.editorRef}
            className="fixed top-20 right-6 w-[560px] h-[520px] bg-white border border-slate-300 rounded-lg shadow-xl z-40 p-3 flex flex-col"
          >
            <div className="font-semibold text-sm mb-2">
              Live Proof Text Editor
            </div>
            <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {FEATURE_LABELS.map(([feature, label]) => (
                <label
                  key={feature}
                  className="flex items-center gap-1 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={this.state.features[feature]}
                    onChange={(e) => {
                      const on = e.target.checked;
                      this.setState((prev) => ({
                        features: { ...prev.features, [feature]: on },
                      }));
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
            <select
              className="mb-2 border border-slate-300 rounded px-2 py-1 text-sm"
              value={selectedProofKey}
              // A new proof opens with its problem's features.
              onChange={(e) =>
                this.setState({
                  selectedProofKey: e.target.value,
                  features: featuresFor(e.target.value),
                  // Not solved until the new proof's own check says so.
                  acceptedSource: null,
                })
              }
            >
              {ungroupedProofs.map((proof) => (
                <option key={proof.key} value={proof.key}>
                  {proof.label}
                </option>
              ))}
              {proofGroups.map(({ dir, label, proofs }) => (
                <optgroup key={dir} label={label}>
                  {proofs.map((proof) => (
                    <option key={proof.key} value={proof.key}>
                      {proof.key.slice(dir.length + 1)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <DSLEditor
              value={proofText}
              onChange={(text) => {
                this.fillsSinceEdit = 0;
                this.setState({ proofText: text });
              }}
              lines={annotatedLines}
              size={{ width: "100%", height: "100%" }}
              className="min-h-0 flex-1"
            />
            <div
              className={`mt-2 text-xs ${
                accepted ? "text-green-700" : "text-red-600"
              }`}
            >
              {statusMessage}
            </div>
            {proofWideIssues.length > 0 && (
              <div className="mt-1 text-xs text-red-700 space-y-1">
                {proofWideIssues.map((issue) => (
                  <div key={issue}>- {issue}</div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="w-full flex justify-start">
          {layouts ? (
            isInteractiveLayout ? (
              interactiveProps ? (
                <InteractiveAppPage
                  key={`proof-interactive-${parseVersion}`}
                  {...interactiveProps}
                  editor={this.stepEditor}
                  initialFrame={this.activeFrame}
                  question={problemFor(selectedProofKey)?.question}
                  features={this.state.features}
                  solved={this.state.acceptedSource === proofText}
                  onFrameChange={(frame) => {
                    this.activeFrame = frame;
                  }}
                />
              ) : null
            ) : (
              <StaticAppPage
                key={`proof-static-${parseVersion}`}
                {...layouts.static}
              />
            )
          ) : null}
        </div>
      </div>
    );
  }
}
