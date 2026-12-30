import {
  Button,
  Callout,
  Checkbox,
  Code,
  DiffStats,
  Divider,
  Grid,
  H1,
  H2,
  H3,
  Link,
  Pill,
  Row,
  Spacer,
  Stack,
  Table,
  Text,
  computeDAGLayout,
  useCanvasAction,
  useCanvasState,
  useHostTheme,
  useMemo,
} from 'cursor/canvas';

type Severity = 'issue' | 'question' | 'nit';
type FileRef = { path: string; add: number; del: number; line?: number };
type Flag = { sev: Severity; text: string };
type MapNode = {
  id: string;
  label: string;
  sub: string;
  level: number;
  summary: string;
  checks: string[];
  files: FileRef[];
  flags: Flag[];
};

// ===== DATA: replace everything in this section for each review =====

const REVIEW_META: {
  label: string;
  title: string;
  ticket?: string;
  url?: string;
  source: string;
} = {
  label: 'Local branch',
  title: 'Short review title',
  source: '<diff source>, <checks and outcomes>, <date>',
};

const LEVELS = ['Goal', 'Concern', 'Caller', 'Implementation'];
const SRC = 'src';

const NODES: MapNode[] = [
  {
    id: 'goal',
    label: REVIEW_META.label,
    sub: REVIEW_META.ticket ?? 'Goal',
    level: 0,
    summary: 'What the change does, in two or three plain sentences.',
    checks: ['Open questions to confirm before reading the code.'],
    files: [],
    flags: [],
  },
  {
    id: 'c-feature',
    label: 'Feature concern',
    sub: 'short detail',
    level: 1,
    summary: 'One behavior or theme of the change.',
    checks: ['What the reviewer must verify for this concern.'],
    files: [],
    flags: [{ sev: 'question', text: 'Behavior change that needs confirmation.' }],
  },
  {
    id: 'entry',
    label: 'Caller',
    sub: 'uses the changed API',
    level: 2,
    summary: 'Where the user or caller reaches the change.',
    checks: ['Wiring is correct.'],
    files: [{ path: `${SRC}/caller.example`, add: 3, del: 1, line: 10 }],
    flags: [],
  },
  {
    id: 'logic',
    label: 'Implementation',
    sub: 'input validation',
    level: 3,
    summary: 'Reusable logic added or changed.',
    checks: ['Edge cases are handled.'],
    files: [{ path: `${SRC}/validation.example`, add: 20, del: 0, line: 1 }],
    flags: [{ sev: 'nit', text: 'Naming or consistency remark.' }],
  },
];

const EDGES: Array<{ from: string; to: string }> = [
  { from: 'goal', to: 'c-feature' },
  { from: 'c-feature', to: 'entry' },
  { from: 'entry', to: 'logic' },
];

const REVIEW_PATH = ['goal', 'c-feature', 'entry', 'logic'];

// ===== END DATA =====

const NODE_W = 176;
const NODE_H = 46;
const SEV_LABEL: Record<Severity, string> = { issue: 'Issue', question: 'Question', nit: 'Nit' };
const SEV_TONE: Record<Severity, 'danger' | 'warning' | 'neutral'> = {
  issue: 'danger',
  question: 'warning',
  nit: 'neutral',
};

const byId = (id: string) => NODES.find((n) => n.id === id)!;
const fileName = (path: string) => path.split('/').pop() ?? path;

function related(id: string): Set<string> {
  const result = new Set([id]);
  const walk = (cur: string, dir: 'up' | 'down') => {
    for (const e of EDGES) {
      const next = dir === 'down' ? (e.from === cur ? e.to : null) : e.to === cur ? e.from : null;
      if (next && !result.has(next)) {
        result.add(next);
        walk(next, dir);
      }
    }
  };
  walk(id, 'up');
  walk(id, 'down');
  return result;
}

function nodeFlagSeverity(node: MapNode): Severity | null {
  if (node.flags.some((f) => f.sev === 'issue')) return 'issue';
  if (node.flags.some((f) => f.sev === 'question')) return 'question';
  return node.flags.length ? 'nit' : null;
}

function Graph({
  maxLevel,
  selected,
  reviewed,
  onSelect,
}: {
  maxLevel: number;
  selected: string;
  reviewed: Record<string, boolean>;
  onSelect: (id: string) => void;
}) {
  const theme = useHostTheme();
  const visible = NODES.filter((n) => n.level <= maxLevel);
  const visibleIds = new Set(visible.map((n) => n.id));
  const edges = EDGES.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to));
  const layout = useMemo(
    () =>
      computeDAGLayout({
        nodes: visible.map((n) => ({ id: n.id })),
        edges,
        direction: 'vertical',
        nodeWidth: NODE_W,
        nodeHeight: NODE_H,
        rankGap: 52,
        nodeGap: 14,
        padding: 16,
      }),
    [maxLevel],
  );
  const focus = related(selected);
  const sevColor: Record<Severity, string> = {
    issue: theme.diff.stripRemoved,
    question: theme.accent.primary,
    nit: theme.text.quaternary,
  };

  return (
    <div style={{ overflowX: 'auto', border: `1px solid ${theme.stroke.tertiary}`, borderRadius: 8 }}>
      <svg
        width="100%"
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        style={{ minWidth: layout.width, display: 'block' }}>
        {layout.edges.map((e) => {
          const active = focus.has(e.from) && focus.has(e.to);
          const midY = (e.sourceY + e.targetY) / 2;
          return (
            <path
              key={`${e.from}-${e.to}`}
              d={`M ${e.sourceX} ${e.sourceY} C ${e.sourceX} ${midY}, ${e.targetX} ${midY}, ${e.targetX} ${e.targetY}`}
              fill="none"
              stroke={active ? theme.accent.primary : theme.stroke.secondary}
              strokeWidth={active ? 1.6 : 1}
              opacity={active ? 1 : 0.55}
            />
          );
        })}
        {layout.nodes.map((p) => {
          const node = byId(p.id);
          const isSelected = p.id === selected;
          const dim = !focus.has(p.id);
          const sev = nodeFlagSeverity(node);
          return (
            <g
              key={p.id}
              transform={`translate(${p.x}, ${p.y})`}
              onClick={() => onSelect(p.id)}
              style={{ cursor: 'pointer' }}
              opacity={dim ? 0.45 : 1}>
              <rect
                width={NODE_W}
                height={NODE_H}
                rx={6}
                fill={isSelected ? theme.fill.secondary : theme.bg.elevated}
                stroke={isSelected ? theme.accent.primary : theme.stroke.secondary}
                strokeWidth={isSelected ? 1.6 : 1}
              />
              <text x={10} y={19} fontSize={12} fontWeight={600} fill={theme.text.primary}>
                {node.label}
              </text>
              <text x={10} y={35} fontSize={10.5} fill={theme.text.tertiary}>
                {reviewed[p.id] ? `Reviewed · ${node.sub}` : node.sub}
              </text>
              {sev && <circle cx={NODE_W - 11} cy={11} r={4} fill={sevColor[sev]} />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function FileList({ files }: { files: FileRef[] }) {
  const dispatch = useCanvasAction();
  const theme = useHostTheme();

  return (
    <Stack gap={2}>
      {files.map((f) => (
        <div
          key={f.path}
          onClick={() =>
            dispatch({
              type: 'openFile',
              path: f.path,
              ...(f.line
                ? { selection: { startLineNumber: f.line, startColumn: 1, endLineNumber: f.line, endColumn: 1 } }
                : {}),
            })
          }
          title={f.path}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 8px',
            borderRadius: 4,
            cursor: 'pointer',
            background: theme.fill.quaternary,
          }}>
          <span style={{ color: theme.text.link, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}>
            {fileName(f.path)}
          </span>
          <span
            style={{
              color: theme.text.quaternary,
              fontSize: 11,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              direction: 'rtl',
              flex: 1,
              minWidth: 0,
            }}>
            {f.path}
          </span>
          <DiffStats additions={f.add} deletions={f.del} />
        </div>
      ))}
    </Stack>
  );
}

function Details({
  node,
  reviewed,
  onToggleReviewed,
  onSelect,
}: {
  node: MapNode;
  reviewed: boolean;
  onToggleReviewed: (v: boolean) => void;
  onSelect: (id: string) => void;
}) {
  const children = EDGES.filter((e) => e.from === node.id).map((e) => byId(e.to));
  const parents = EDGES.filter((e) => e.to === node.id).map((e) => byId(e.from));

  return (
    <Stack gap={12}>
      <Row gap={8} align="center">
        <H2 style={{ margin: 0 }}>{node.label}</H2>
        <Pill size="sm">{LEVELS[node.level]}</Pill>
        <Spacer />
        <Checkbox checked={reviewed} onChange={onToggleReviewed} label="Reviewed" />
      </Row>
      <Text tone="secondary">{node.summary}</Text>

      {node.flags.map((f, i) => (
        <Callout key={i} tone={SEV_TONE[f.sev]} title={SEV_LABEL[f.sev]}>
          {f.text}
        </Callout>
      ))}

      <Stack gap={4}>
        <H3>What to check</H3>
        {node.checks.map((c, i) => (
          <Text key={i} size="small">
            {`${i + 1}. ${c}`}
          </Text>
        ))}
      </Stack>

      {node.files.length > 0 && (
        <Stack gap={6}>
          <H3>{`Files (${node.files.length}) · click to open`}</H3>
          <FileList files={node.files} />
        </Stack>
      )}

      {(parents.length > 0 || children.length > 0) && (
        <Row gap={6} wrap align="center">
          {parents.map((p) => (
            <Pill key={p.id} size="sm" onClick={() => onSelect(p.id)}>
              {`Up: ${p.label}`}
            </Pill>
          ))}
          {children.map((c) => (
            <Pill key={c.id} size="sm" onClick={() => onSelect(c.id)}>
              {`Down: ${c.label}`}
            </Pill>
          ))}
        </Row>
      )}
    </Stack>
  );
}

export default function ReviewMap() {
  const [savedId, setSelected] = useCanvasState('selected', 'goal');
  const selected = NODES.some((n) => n.id === savedId) ? savedId : 'goal';
  const [maxLevel, setMaxLevel] = useCanvasState('maxLevel', LEVELS.length - 1);
  const [reviewed, setReviewed] = useCanvasState<Record<string, boolean>>('reviewed', {});

  const node = byId(selected);
  const step = REVIEW_PATH.indexOf(selected);
  const reviewedCount = REVIEW_PATH.filter((id) => reviewed[id]).length;
  const allFiles = NODES.flatMap((n) => n.files);
  const totalAdd = allFiles.reduce((s, f) => s + f.add, 0);
  const totalDel = allFiles.reduce((s, f) => s + f.del, 0);
  const allFlags = NODES.flatMap((n) => n.flags.map((f) => ({ ...f, node: n })));
  const sevOrder: Severity[] = ['issue', 'question', 'nit'];
  allFlags.sort((a, b) => sevOrder.indexOf(a.sev) - sevOrder.indexOf(b.sev));

  const select = (id: string) => {
    setSelected(id);
    if (byId(id).level > maxLevel) setMaxLevel(byId(id).level);
  };
  const go = (delta: number) => {
    const next = REVIEW_PATH[Math.min(REVIEW_PATH.length - 1, Math.max(0, (step < 0 ? 0 : step) + delta))];
    select(next);
  };

  return (
    <Stack gap={16} style={{ padding: 4 }}>
      <Stack gap={4}>
        <H1>{`Review map: ${REVIEW_META.label}`}</H1>
        <Row gap={10} align="center" wrap>
          <Text tone="secondary">
            {[REVIEW_META.ticket, REVIEW_META.title, `${allFiles.length} files`].filter(Boolean).join(' · ')}
          </Text>
          <DiffStats additions={totalAdd} deletions={totalDel} />
          {REVIEW_META.url && <Link href={REVIEW_META.url}>Open review</Link>}
        </Row>
      </Stack>

      <Row gap={8} align="center" wrap>
        <Text size="small" tone="tertiary">
          Depth
        </Text>
        {LEVELS.slice(1).map((label, i) => (
          <Pill key={label} size="sm" active={maxLevel === i + 1} onClick={() => setMaxLevel(i + 1)}>
            {label}
          </Pill>
        ))}
        <Spacer />
        <Text size="small" tone="tertiary">
          {`Review path ${step >= 0 ? step + 1 : '-'} / ${REVIEW_PATH.length} · ${reviewedCount} reviewed`}
        </Text>
        <Button variant="secondary" disabled={step <= 0} onClick={() => go(-1)}>
          Previous
        </Button>
        <Button variant="primary" disabled={step === REVIEW_PATH.length - 1} onClick={() => go(1)}>
          Next
        </Button>
      </Row>

      <Graph maxLevel={maxLevel} selected={selected} reviewed={reviewed} onSelect={select} />
      <Text size="small" tone="quaternary">
        Click a node to see details. The selected path is highlighted. The dot in a node corner marks review findings (red: issue, accent: question, grey: nit). Use Depth to reveal more detail below the goal.
      </Text>

      <Divider />

      <Grid columns="minmax(0, 3fr) minmax(0, 2fr)" gap={24} align="start">
        <Details
          node={node}
          reviewed={!!reviewed[node.id]}
          onToggleReviewed={(v) => setReviewed((prev) => ({ ...prev, [node.id]: v }))}
          onSelect={select}
        />
        {allFlags.length > 0 && (
          <Stack gap={8}>
            <H3>{`All findings (${allFlags.length})`}</H3>
            <Table
              headers={['Type', 'Where', 'Finding']}
              rowTone={allFlags.map((f) =>
                f.sev === 'issue' ? 'danger' : f.sev === 'question' ? 'warning' : 'neutral',
              )}
              rows={allFlags.map((f) => [
                SEV_LABEL[f.sev],
                <Pill size="sm" onClick={() => select(f.node.id)}>
                  {f.node.label}
                </Pill>,
                <Text size="small">{f.text}</Text>,
              ])}
            />
          </Stack>
        )}
      </Grid>
      <Text size="small" tone="quaternary">
        {'Source: '}
        <Code>{REVIEW_META.source}</Code>
      </Text>
    </Stack>
  );
}
