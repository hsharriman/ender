/**
 * The reason catalog as a list.  Like the catalog itself, this is interface
 * metadata, not checking.
 */
import { REASONS_DEFS } from "./defs/reasons.defs";
import { STMTS_DEFS } from "./defs/stmts.defs";

/** One reason's catalog entry. */
export type ReasonDef = {
  name: string;
  title: string;
  body: string;
  /** The diagram premises the reason reads, if any. */
  diagramDependencies?: readonly string[];
  /** The statement each citation should be, in citation order. */
  dependencies: readonly string[];
  /** The statements the reason can conclude. */
  conclusions: readonly string[];
};

export const REASONS: readonly ReasonDef[] = Object.values(REASONS_DEFS);

const BY_NAME = new Map(REASONS.map((r) => [r.name, r]));

/** The catalog entry of a reason, if it has one. */
export const reasonDef = (name: string): ReasonDef | undefined =>
  BY_NAME.get(name);

export type StatementDef = {
  name: string;
  parameters: readonly string[];
  isPremisesOnly?: boolean;
  isDiagramPremise?: boolean;
};

export const STATEMENTS = Object.values(
  STMTS_DEFS.statements,
) as readonly StatementDef[];

const STATEMENT_BY_NAME = new Map(STATEMENTS.map((s) => [s.name, s]));

export const statementDef = (name: string): StatementDef | undefined =>
  STATEMENT_BY_NAME.get(name);

const GROUPS: Record<string, { base: string; extensions: readonly string[] }> =
  STMTS_DEFS.groups;

export const groupMembers = (dependency: string): string[] => {
  const group = GROUPS[dependency];
  return group ? [group.base, ...group.extensions] : [dependency];
};
